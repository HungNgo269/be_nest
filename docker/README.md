# Docker Setup (Elasticsearch 2-node)

## Kien truc

- `es01`, `es02`: cum Elasticsearch 2 node
- `es-init`: tao index `users`, `posts` va ep shard layout
- `kibana` (tuy chon, profile `observability`): `http://localhost:5601`

## Database

- Dung Neon Postgres online tu `backend/.env`.
- Khong chay Postgres local.

## Elasticsearch layout

Sau khi `es-init` chay xong:

- `users`: 4 primary shards (`0..3`) o `es01`, replicas o `es02`
- `posts`: 4 primary shards (`0..3`) o `es02`, replicas o `es01`

## Thu muc chay lenh

Tat ca lenh ben duoi chay tai:

```bash
E:\DUAN\fbClone\backend
```

## Buoc 1: tai image thu cong truoc (khong auto)

```bash
docker pull docker.elastic.co/elasticsearch/elasticsearch:9.3.1
docker pull curlimages/curl:8.12.1
docker pull docker.elastic.co/kibana/kibana:9.3.1
```

## Buoc 2: chay stack Elasticsearch

```bash
docker compose up -d es01 es02 es-init
```

Chay them Kibana (tuy chon):

```bash
docker compose --profile observability up -d kibana
```

## Kiem tra

```bash
curl http://localhost:9200/_cluster/health?pretty
curl "http://localhost:9200/_cat/shards/users,posts?v"
```

Neu index dang co 1 shard cu, chay lai bootstrap de recreate ve 4 shards:

```bash
docker compose up es-init
```

Luu y: recreate index se xoa du lieu da index trong Elasticsearch.

## Stop / reset

```bash
docker compose down
docker compose down -v
```
