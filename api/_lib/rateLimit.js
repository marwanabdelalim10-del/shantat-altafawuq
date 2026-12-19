// Distributed rate limiting and daily quota helper backed by Upstash Redis / Vercel KV REST API.
// In-memory Maps are permitted ONLY outside production when Redis env vars are absent.

const { isProductionEnv } = require('./cors');

const DEV_RATE_STORE = globalThis.__SHANTAT_DEV_RL_STORE__ || new Map();
globalThis.__SHANTAT_DEV_RL_STORE__ = DEV_RATE_STORE;

function getRedisConfig() {
  const url = String(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const token = String(process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

async function redisCommand(cmdParts) {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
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

function consumeDevMemory(key, windowSec, max) {
  const now = Date.now();
  const existing = DEV_RATE_STORE.get(key);
  if (!existing || now >= existing.resetAt) {
    if (DEV_RATE_STORE.size > 5000) {
      for (const [k, v] of DEV_RATE_STORE.entries()) {
        if (now >= v.resetAt) DEV_RATE_STORE.delete(k);
      }
    }
    const count = 1;
    DEV_RATE_STORE.set(key, { count, resetAt: now + windowSec * 1000 });
    return { allowed: count <= max, count, limit: max, remaining: Math.max(0, max - count), store: 'memory-dev' };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= max,
    count: existing.count,
    limit: max,
    remaining: Math.max(0, max - existing.count),
    store: 'memory-dev',
  };
}

function peekDevMemory(key, max) {
  const now = Date.now();
  const existing = DEV_RATE_STORE.get(key);
  const count = existing && now < existing.resetAt ? existing.count : 0;
  return {
    allowed: count < max,
    used: count,
    limit: max,
    remaining: Math.max(0, max - count),
    store: 'memory-dev',
  };
}

/**
 * Atomically increment a distributed counter with TTL (INCR + EXPIRE).
 * Fails closed in production if Redis is unconfigured or unreachable.
 * @param {string} key
 * @param {{ windowSec: number, max: number }} opts
 * @returns {Promise<{ allowed: boolean, count: number, limit: number, remaining: number, store: string }>}
 */
async function consumeRateLimit(key, { windowSec, max }) {
  const safeKey = String(key || 'anon').slice(0, 160);
  const cfg = getRedisConfig();
  if (cfg) {
    const countRaw = await redisCommand(['INCR', safeKey]);
    const count = Number(countRaw);
    if (Number.isFinite(count) && count > 0) {
      if (count === 1) {
        await redisCommand(['EXPIRE', safeKey, String(Math.max(1, Math.floor(windowSec)))]);
      }
      return {
        allowed: count <= max,
        count,
        limit: max,
        remaining: Math.max(0, max - count),
        store: 'redis',
      };
    }
    if (isProductionEnv()) {
      return { allowed: false, count: max + 1, limit: max, remaining: 0, store: 'redis-unavailable' };
    }
  } else if (isProductionEnv()) {
    return { allowed: false, count: max + 1, limit: max, remaining: 0, store: 'redis-missing' };
  }

  return consumeDevMemory(safeKey, windowSec, max);
}

/**
 * Check a daily quota without incrementing it.
 * @param {string} key
 * @param {number} max
 */
async function peekQuota(key, max) {
  const safeKey = String(key || 'anon').slice(0, 160);
  const cfg = getRedisConfig();
  if (cfg) {
    const raw = await redisCommand(['GET', safeKey]);
    const used = Number(raw || 0);
    if (Number.isFinite(used) && used >= 0) {
      return { allowed: used < max, used, limit: max, remaining: Math.max(0, max - used), store: 'redis' };
    }
    if (isProductionEnv()) {
      return { allowed: false, used: max, limit: max, remaining: 0, store: 'redis-unavailable' };
    }
  } else if (isProductionEnv()) {
    return { allowed: false, used: max, limit: max, remaining: 0, store: 'redis-missing' };
  }

  return peekDevMemory(safeKey, max);
}

/**
 * Consume 1 unit of a daily quota (UTC day key with 24h TTL).
 * @param {string} actorKey
 * @param {number} limit
 * @param {string} [prefix]
 */
async function consumeDailyQuota(actorKey, limit, prefix = 'shantat:daily_chat') {
  const day = new Date().toISOString().slice(0, 10);
  const redisKey = `${prefix}:${day}:${String(actorKey || 'anon').slice(0, 80)}`;
  const secondsUntilNextDay = 24 * 60 * 60 + 300;
  const result = await consumeRateLimit(redisKey, { windowSec: secondsUntilNextDay, max: limit });
  return {
    allowed: result.allowed,
    used: Math.min(result.count, limit + 1),
    limit,
    remaining: result.remaining,
    store: result.store,
  };
}

function getClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return String(req?.socket?.remoteAddress || 'unknown').slice(0, 64);
}

module.exports = {
  consumeRateLimit,
  peekQuota,
  consumeDailyQuota,
  getClientIp,
  getRedisConfig,
};
