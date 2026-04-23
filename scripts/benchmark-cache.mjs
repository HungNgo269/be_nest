import { performance } from 'node:perf_hooks';
import { readFile } from 'node:fs/promises';
import process from 'node:process';

const baseUrl = process.env.BASE_URL?.trim();
const authToken = process.env.AUTH_TOKEN?.trim();
const concurrency = Number.parseInt(process.env.CONCURRENCY ?? '10', 10);
const requestsPerScenario = Number.parseInt(
  process.env.REQUESTS_PER_SCENARIO ?? '50',
  10,
);
const warmupRequests = Number.parseInt(process.env.WARMUP_REQUESTS ?? '5', 10);
const label = process.env.LABEL?.trim() ?? 'cache-benchmark';
const scenariosFile =
  process.env.SCENARIOS_FILE?.trim() ?? 'scripts/benchmark-cache.scenarios.json';

if (!baseUrl) {
  console.error('BASE_URL is required');
  process.exit(1);
}

const scenarios = JSON.parse(await readFile(scenariosFile, 'utf8'));

if (!Array.isArray(scenarios) || scenarios.length === 0) {
  console.error('Scenario file must contain a non-empty array');
  process.exit(1);
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[index];
}

function average(values) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

async function runRequest(scenario) {
  const headers = {
    'content-type': 'application/json',
    ...(scenario.headers ?? {}),
  };

  if (scenario.auth !== false && authToken) {
    headers.authorization = `Bearer ${authToken}`;
  }

  const startedAt = performance.now();
  const response = await fetch(new URL(scenario.path, baseUrl), {
    method: scenario.method ?? 'GET',
    headers,
    body:
      scenario.body === undefined ? undefined : JSON.stringify(scenario.body),
  });
  const durationMs = performance.now() - startedAt;

  return {
    ok: response.ok,
    status: response.status,
    durationMs,
  };
}

async function runScenario(scenario) {
  const durations = [];
  const statuses = new Map();
  let failed = 0;

  for (let i = 0; i < warmupRequests; i += 1) {
    await runRequest(scenario);
  }

  let remaining = requestsPerScenario;
  while (remaining > 0) {
    const batchSize = Math.min(concurrency, remaining);
    const batch = Array.from({ length: batchSize }, () => runRequest(scenario));
    const results = await Promise.all(batch);

    results.forEach((result) => {
      durations.push(result.durationMs);
      statuses.set(result.status, (statuses.get(result.status) ?? 0) + 1);
      if (!result.ok) {
        failed += 1;
      }
    });

    remaining -= batchSize;
  }

  return {
    name: scenario.name,
    requests: requestsPerScenario,
    failed,
    averageMs: average(durations),
    p50Ms: percentile(durations, 50),
    p95Ms: percentile(durations, 95),
    p99Ms: percentile(durations, 99),
    statuses: Object.fromEntries([...statuses.entries()].sort((a, b) => a[0] - b[0])),
  };
}

const startedAt = performance.now();
const results = [];

for (const scenario of scenarios) {
  results.push(await runScenario(scenario));
}

const totalDurationMs = performance.now() - startedAt;

console.log(
  JSON.stringify(
    {
      label,
      baseUrl,
      cacheDisabled: process.env.CACHE_DISABLED === 'true',
      concurrency,
      requestsPerScenario,
      warmupRequests,
      totalDurationMs,
      results,
    },
    null,
    2,
  ),
);
