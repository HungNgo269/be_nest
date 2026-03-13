#!/bin/sh
set -eu

ES_URL="${ELASTICSEARCH_BOOTSTRAP_URL:-http://es01:9200}"
DESIRED_PRIMARY_SHARDS="${ELASTICSEARCH_PRIMARY_SHARDS:-4}"
DESIRED_REPLICAS="${ELASTICSEARCH_REPLICAS:-1}"
TOTAL_SHARDS_PER_NODE="${ELASTICSEARCH_MAX_SHARDS_PER_NODE:-4}"
RECREATE_ON_SHARD_MISMATCH="${ELASTICSEARCH_RECREATE_ON_SHARD_MISMATCH:-true}"

wait_for_cluster() {
  echo "[es-init] Waiting for Elasticsearch cluster at ${ES_URL}..."
  until curl -fsS "${ES_URL}/_cluster/health?wait_for_status=green&timeout=5s" >/dev/null 2>&1; do
    sleep 2
  done
  echo "[es-init] Cluster is reachable."
}

index_exists() {
  index_name="$1"
  status_code="$(curl -s -o /dev/null -w "%{http_code}" "${ES_URL}/${index_name}")"
  [ "${status_code}" = "200" ]
}

get_primary_shard_count() {
  index_name="$1"
  curl -fsS "${ES_URL}/_cat/indices/${index_name}?h=pri" | tr -d '[:space:]'
}

delete_index() {
  index_name="$1"
  curl -fsS -X DELETE "${ES_URL}/${index_name}" >/dev/null
  echo "[es-init] Deleted index ${index_name}."
}

create_users_index() {
  payload="$(printf '{
      "settings": {
        "number_of_shards": %s,
        "number_of_replicas": %s,
        "routing.allocation.total_shards_per_node": %s
      },
      "mappings": {
        "properties": {
          "id": { "type": "keyword" },
          "name": { "type": "text" },
          "handle": { "type": "text" },
          "username": { "type": "text" },
          "bio": { "type": "text" }
        }
      }
    }' "${DESIRED_PRIMARY_SHARDS}" "${DESIRED_REPLICAS}" "${TOTAL_SHARDS_PER_NODE}")"

  curl -fsS -X PUT "${ES_URL}/users" \
    -H "Content-Type: application/json" \
    -d "${payload}" >/dev/null
  echo "[es-init] Created index users."
}

create_posts_index() {
  payload="$(printf '{
      "settings": {
        "number_of_shards": %s,
        "number_of_replicas": %s,
        "routing.allocation.total_shards_per_node": %s
      },
      "mappings": {
        "properties": {
          "id": { "type": "keyword" },
          "title": { "type": "text" },
          "content": { "type": "text" },
          "authorId": { "type": "keyword" },
          "author_id": { "type": "keyword" },
          "createdAt": { "type": "date" },
          "created_at": { "type": "date" }
        }
      }
    }' "${DESIRED_PRIMARY_SHARDS}" "${DESIRED_REPLICAS}" "${TOTAL_SHARDS_PER_NODE}")"

  curl -fsS -X PUT "${ES_URL}/posts" \
    -H "Content-Type: application/json" \
    -d "${payload}" >/dev/null
  echo "[es-init] Created index posts."
}

apply_runtime_settings() {
  index_name="$1"
  payload="$(printf '{
      "index": {
        "number_of_replicas": %s,
        "routing.allocation.total_shards_per_node": %s
      }
    }' "${DESIRED_REPLICAS}" "${TOTAL_SHARDS_PER_NODE}")"

  curl -fsS -X PUT "${ES_URL}/${index_name}/_settings" \
    -H "Content-Type: application/json" \
    -d "${payload}" >/dev/null
}

ensure_index_layout() {
  index_name="$1"
  create_fn="$2"

  if ! index_exists "${index_name}"; then
    "${create_fn}"
    return 0
  fi

  current_shards="$(get_primary_shard_count "${index_name}")"
  if [ "${current_shards}" = "${DESIRED_PRIMARY_SHARDS}" ]; then
    echo "[es-init] Index ${index_name} already exists with ${current_shards} primary shard(s)."
    return 0
  fi

  recreate_flag="$(printf "%s" "${RECREATE_ON_SHARD_MISMATCH}" | tr '[:upper:]' '[:lower:]')"
  if [ "${recreate_flag}" != "true" ]; then
    echo "[es-init] Warning: Index ${index_name} has ${current_shards} primary shard(s), expected ${DESIRED_PRIMARY_SHARDS}. Skipped recreate."
    return 0
  fi

  echo "[es-init] Index ${index_name} has ${current_shards} primary shard(s), expected ${DESIRED_PRIMARY_SHARDS}. Recreating index."
  delete_index "${index_name}"
  "${create_fn}"
}

wait_for_primary_node() {
  index_name="$1"
  shard_id="$2"
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    primary_node="$(curl -fsS "${ES_URL}/_cat/shards/${index_name}?h=shard,prirep,node,state" | awk -v sid="${shard_id}" '$1==sid && $2=="p" && $4=="STARTED" {print $3; exit}')"
    if [ -n "${primary_node}" ]; then
      echo "${primary_node}"
      return 0
    fi
    sleep 2
  done
  return 1
}

move_primary_if_needed() {
  index_name="$1"
  target_node="$2"
  shard_id="$3"
  current_node="$(wait_for_primary_node "${index_name}" "${shard_id}")"
  if [ "${current_node}" = "${target_node}" ]; then
    echo "[es-init] ${index_name} shard ${shard_id} primary already on ${target_node}."
    return 0
  fi

  payload="$(printf '{"commands":[{"cancel":{"index":"%s","shard":%s,"node":"%s","allow_primary":true}}]}' "${index_name}" "${shard_id}" "${current_node}")"
  curl -fsS -X POST "${ES_URL}/_cluster/reroute?retry_failed=true" \
    -H "Content-Type: application/json" \
    -d "${payload}" >/dev/null
  curl -fsS "${ES_URL}/_cluster/health?wait_for_status=green&wait_for_no_relocating_shards=true&timeout=60s" >/dev/null

  final_node="$(wait_for_primary_node "${index_name}" "${shard_id}")"
  if [ "${final_node}" = "${target_node}" ]; then
    echo "[es-init] Promoted ${index_name} shard ${shard_id} primary from ${current_node} to ${target_node}."
    return 0
  fi

  echo "[es-init] Warning: ${index_name} shard ${shard_id} primary is ${final_node}, expected ${target_node}."
  return 1
}

move_all_primaries() {
  index_name="$1"
  target_node="$2"
  shard_count="$3"

  shard_id=0
  while [ "${shard_id}" -lt "${shard_count}" ]; do
    move_primary_if_needed "${index_name}" "${target_node}" "${shard_id}"
    shard_id=$((shard_id + 1))
  done
}

wait_for_cluster

ensure_index_layout "users" create_users_index
ensure_index_layout "posts" create_posts_index

apply_runtime_settings "users"
apply_runtime_settings "posts"

users_shards="$(get_primary_shard_count "users")"
posts_shards="$(get_primary_shard_count "posts")"

# Target layout:
# - users primaries on es01, users replicas on es02
# - posts primaries on es02, posts replicas on es01
move_all_primaries "users" "es01" "${users_shards}"
move_all_primaries "posts" "es02" "${posts_shards}"

echo "[es-init] Elasticsearch bootstrap completed."
