// Hashed single-use OTP issuance and timing-safe verification service.
// Stores ONLY HMAC-SHA256 digests with a 10-minute TTL and 5-attempt lockout.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const { cacheGet, cacheSet, cacheDel } = require('../cache');

const OTP_TTL_SEC = 10 * 60;
const OTP_TTL_MS = OTP_TTL_SEC * 1000;
const MAX_OTP_ATTEMPTS = 5;

function buildOtpStorageKey({ identifier, channel, purpose }) {
  const cleanId = String(identifier || '').trim().toLowerCase().slice(0, 120);
  const cleanChannel = channel === 'phone' ? 'phone' : 'email';
  const cleanPurpose = String(purpose || 'verify_email').trim().slice(0, 32);
  const idHash = crypto.createHash('sha256').update(cleanId, 'utf8').digest('hex').slice(0, 24);
  return `shantat:otp:${cleanChannel}:${cleanPurpose}:${idHash}`;
}

/**
 * Compute HMAC-SHA256 hash for an OTP code bound to identifier and purpose.
 * @param {string} identifier
 * @param {string} purpose
 * @param {string} code
 * @param {string} secret
 * @returns {string}
 */
function hashOtpCode(identifier, purpose, code, secret) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanPurpose = String(purpose || '').trim();
  const cleanCode = String(code || '').trim();
  return crypto
    .createHmac('sha256', String(secret || ''))
    .update(`${cleanPurpose}|${cleanId}|${cleanCode}`, 'utf8')
    .digest('hex');
}

/**
 * Issue a cryptographically random 6-digit OTP and store only its hash.
 * Never expose `code` in production HTTP responses.
 * @param {{ identifier: string, channel?: string, purpose: string, secret: string }} params
 * @returns {Promise<{ ok: boolean, code?: string, expiresAt?: string, error?: string }>}
 */
async function issueOtp({ identifier, channel = 'email', purpose, secret }) {
  if (!identifier || !purpose || !secret || secret.length < 16) {
    return { ok: false, error: 'تعذر إنشاء رمز التحقق.' };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAtMs = Date.now() + OTP_TTL_MS;
  const record = {
    codeHash: hashOtpCode(identifier, purpose, code, secret),
    attempts: 0,
    expiresAtMs,
    consumed: false,
  };

  const key = buildOtpStorageKey({ identifier, channel, purpose });
  const saved = await cacheSet(key, record, { ttlSec: OTP_TTL_SEC });
  if (!saved.stored) {
    return { ok: false, error: 'خدمة التحقق غير متاحة مؤقتًا.' };
  }

  return {
    ok: true,
    code,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

/**
 * Verify a submitted OTP code in constant time.
 * Enforces expiry, single-use consumption, and max 5 failed attempts lockout.
 * @param {{ identifier: string, channel?: string, purpose: string, code: string, secret: string }} params
 * @returns {Promise<{ ok: boolean, reason?: string, error?: string }>}
 */
async function verifyOtp({ identifier, channel = 'email', purpose, code, secret }) {
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, reason: 'invalid_format', error: 'أدخل رمز تحقق مكوّن من 6 أرقام.' };
  }
  if (!identifier || !purpose || !secret || secret.length < 16) {
    return { ok: false, reason: 'invalid_context', error: 'تعذر التحقق من الرمز.' };
  }

  const key = buildOtpStorageKey({ identifier, channel, purpose });
  const record = await cacheGet(key);
  if (!record || !record.codeHash) {
    return { ok: false, reason: 'missing_or_expired', error: 'رمز التحقق غير صحيح أو منتهي الصلاحية.' };
  }

  if (record.consumed || Date.now() > Number(record.expiresAtMs || 0)) {
    await cacheDel(key);
    return { ok: false, reason: 'expired', error: 'انتهت صلاحية الرمز، اطلب رمزًا جديدًا.' };
  }

  if (Number(record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
    await cacheDel(key);
    return { ok: false, reason: 'locked', error: 'تم تجاوز عدد المحاولات المسموح به للرمز، اطلب رمزًا جديدًا.' };
  }

  const expectedHex = String(record.codeHash);
  const actualHex = hashOtpCode(identifier, purpose, cleanCode, secret);
  const a = Buffer.from(actualHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!matches) {
    const nextAttempts = Number(record.attempts || 0) + 1;
    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      await cacheDel(key);
      return { ok: false, reason: 'locked', error: 'تم تجاوز عدد المحاولات المسموح به للرمز، اطلب رمزًا جديدًا.' };
    }
    const remainingSec = Math.max(10, Math.ceil((Number(record.expiresAtMs) - Date.now()) / 1000));
    await cacheSet(key, { ...record, attempts: nextAttempts }, { ttlSec: remainingSec });
    return { ok: false, reason: 'mismatch', error: 'رمز التحقق غير صحيح.' };
  }

  // Single-use: remove immediately upon successful verification
  await cacheDel(key);
  return { ok: true };
}

module.exports = {
  OTP_TTL_SEC,
  OTP_TTL_MS,
  MAX_OTP_ATTEMPTS,
  hashOtpCode,
  issueOtp,
  verifyOtp,
};
