// Shared serverless cache backed by Upstash Redis / Vercel KV REST API.
// Uses a bounded in-memory fallback ONLY outside production when Redis env vars are absent.

const { Buffer } = require('buffer');
const { isProductionEnv } = require('./cors');
const { getRedisConfig } = require('./rateLimit');

const DEFAULT_TTL_SEC = 24 * 60 * 60;
const DEFAULT_MAX_BYTES = 256 * 1024;
const MAX_DEV_ENTRIES = 200;

const DEV_CACHE_STORE = globalThis.__SHANTAT_DEV_CACHE__ || new Map();
globalThis.__SHANTAT_DEV_CACHE__ = DEV_CACHE_STORE;

async function redisCacheCmd(cmdParts) {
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

function getDevMemory(key) {
  const entry = DEV_CACHE_STORE.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    DEV_CACHE_STORE.delete(key);
    return null;
  }
  return entry.value;
}

function setDevMemory(key, value, ttlSec) {
  if (DEV_CACHE_STORE.size >= MAX_DEV_ENTRIES) {
    const oldestKey = DEV_CACHE_STORE.keys().next().value;
    if (oldestKey !== undefined) DEV_CACHE_STORE.delete(oldestKey);
  }
  DEV_CACHE_STORE.set(key, {
    value,
    expiresAt: Date.now() + Math.max(1, Math.floor(ttlSec)) * 1000,
  });
}

/**
 * Retrieve a JSON-deserialized value from the shared cache.
 * @param {string} key
 * @returns {Promise<any|null>}
 */
async function cacheGet(key) {
  const safeKey = String(key || '').trim();
  if (!safeKey) return null;

  const cfg = getRedisConfig();
  if (cfg) {
    const raw = await redisCacheCmd(['GET', safeKey]);
    if (typeof raw !== 'string' || !raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (isProductionEnv()) return null;
  return getDevMemory(safeKey);
}

/**
 * Store a JSON-serialized value with TTL in the shared cache.
 * Skips entries larger than `maxBytes` to protect Redis memory and command limits.
 * @param {string} key
 * @param {any} value
 * @param {{ ttlSec?: number, maxBytes?: number }} [options]
 * @returns {Promise<{ stored: boolean, reason?: string, bytes?: number }>}
 */
async function cacheSet(key, value, options = {}) {
  const safeKey = String(key || '').trim();
  if (!safeKey || value === undefined || value === null) {
    return { stored: false, reason: 'invalid_input' };
  }

  const ttlSec = Math.max(1, Math.floor(Number(options.ttlSec) || DEFAULT_TTL_SEC));
  const maxBytes = Math.max(1024, Math.floor(Number(options.maxBytes) || DEFAULT_MAX_BYTES));

  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { stored: false, reason: 'serialize_error' };
  }

  const bytes = Buffer.byteLength(serialized, 'utf8');
  if (bytes > maxBytes) {
    return { stored: false, reason: 'payload_too_large', bytes };
  }

  const cfg = getRedisConfig();
  if (cfg) {
    const result = await redisCacheCmd(['SET', safeKey, serialized, 'EX', String(ttlSec)]);
    return { stored: result === 'OK', reason: result === 'OK' ? 'redis' : 'redis_error', bytes };
  }

  if (isProductionEnv()) {
    return { stored: false, reason: 'redis_missing', bytes };
  }

  setDevMemory(safeKey, value, ttlSec);
  return { stored: true, reason: 'memory_dev', bytes };
}

/**
 * Delete a key from the shared cache.
 * @param {string} key
 * @returns {Promise<boolean>}
 */
async function cacheDel(key) {
  const safeKey = String(key || '').trim();
  if (!safeKey) return false;

  const cfg = getRedisConfig();
  if (cfg) {
    const removed = await redisCacheCmd(['DEL', safeKey]);
    return Number(removed) > 0;
  }

  if (isProductionEnv()) return false;
  return DEV_CACHE_STORE.delete(safeKey);
}

/**
 * Clear the development in-memory cache store (for tests only).
 */
function clearDevCache() {
  DEV_CACHE_STORE.clear();
}

module.exports = {
  DEFAULT_TTL_SEC,
  DEFAULT_MAX_BYTES,
  cacheGet,
  cacheSet,
  cacheDel,
  clearDevCache,
};
