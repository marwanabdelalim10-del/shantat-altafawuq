// Daily AI / TTS usage & cache-hit tracker backed by Upstash Redis / Vercel KV.
// Uses a bounded in-memory store ONLY outside production when Redis env vars are absent.

const { isProductionEnv } = require('./cors');
const { getRedisConfig } = require('./rateLimit');

const METRIC_KEYS = ['ai_calls', 'ai_cache_hits', 'tts_calls', 'tts_cache_hits'];
const METRIC_TTL_SEC = 48 * 60 * 60;
const DEV_USAGE_STORE = globalThis.__SHANTAT_DEV_USAGE__ || new Map();
globalThis.__SHANTAT_DEV_USAGE__ = DEV_USAGE_STORE;

function getUtcDay() {
  return new Date().toISOString().slice(0, 10);
}

async function redisUsageCmd(cmdParts) {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cmdParts),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return data && 'result' in data ? data.result : null;
  } catch {
    return null;
  }
}

/**
 * Increment a daily aggregated usage metric (non-fatal on transient errors).
 * @param {'ai_calls'|'ai_cache_hits'|'tts_calls'|'tts_cache_hits'} metricKey
 * @param {number} [amount]
 */
async function recordUsageMetric(metricKey, amount = 1) {
  if (!METRIC_KEYS.includes(metricKey)) return;
  const inc = Math.max(1, Math.floor(Number(amount) || 1));
  const day = getUtcDay();
  const key = `shantat:usage:${day}:${metricKey}`;

  const cfg = getRedisConfig();
  if (cfg) {
    const next = await redisUsageCmd(['INCRBY', key, String(inc)]);
    if (Number(next) === inc) {
      await redisUsageCmd(['EXPIRE', key, String(METRIC_TTL_SEC)]);
    }
    return;
  }

  if (isProductionEnv()) return;
  DEV_USAGE_STORE.set(key, (DEV_USAGE_STORE.get(key) || 0) + inc);
}

/**
 * Return today's aggregated AI/TTS usage snapshot and cache-hit ratios for the Admin Dashboard.
 * @returns {Promise<object>}
 */
async function getTodayUsageSnapshot() {
  const day = getUtcDay();
  const counts = {};
  const cfg = getRedisConfig();

  for (const metric of METRIC_KEYS) {
    const key = `shantat:usage:${day}:${metric}`;
    if (cfg) {
      counts[metric] = Math.max(0, Number((await redisUsageCmd(['GET', key])) || 0));
    } else if (isProductionEnv()) {
      counts[metric] = 0;
    } else {
      counts[metric] = Math.max(0, Number(DEV_USAGE_STORE.get(key) || 0));
    }
  }

  const aiTotal = counts.ai_calls + counts.ai_cache_hits;
  const ttsTotal = counts.tts_calls + counts.tts_cache_hits;

  return {
    day,
    ...counts,
    aiCacheHitRate: aiTotal > 0 ? Math.round((counts.ai_cache_hits / aiTotal) * 100) : 0,
    ttsCacheHitRate: ttsTotal > 0 ? Math.round((counts.tts_cache_hits / ttsTotal) * 100) : 0,
  };
}

function clearDevUsageMetrics() {
  DEV_USAGE_STORE.clear();
}

module.exports = {
  METRIC_KEYS,
  recordUsageMetric,
  getTodayUsageSnapshot,
  clearDevUsageMetrics,
};
