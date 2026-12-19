// Centralized authentication, timing-safe admin authorization, ownership, and XP anti-cheat helpers.

const crypto = require('crypto');
const { Buffer } = require('buffer');

const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
// Accommodates largest legitimate single-event rewards (e.g. 700 XP weekly mission, 600 XP 30-day streak).
const XP_MAX_DELTA = 1000;
const XP_COOLDOWN_MS = 10 * 1000;

function getSessionSecret() {
  const secret = String(process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) return null;
  return secret;
}

function getOwnerEmails() {
  return String(process.env.OWNER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Constant-time string comparison using SHA-256 digests so lengths always match.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function timingSafeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Check if an identifier matches the configured OWNER_EMAILS list in constant time.
 * @param {string} identifier
 * @returns {boolean}
 */
function isOwnerEmailTimingSafe(identifier) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  if (!cleanId) return false;
  const owners = getOwnerEmails();
  let matched = false;
  for (const owner of owners) {
    if (timingSafeStringEqual(cleanId, owner)) {
      matched = true;
    }
  }
  return matched;
}

/**
 * Timing-safe check confirming a user record is a verified platform administrator.
 * @param {object|null} user
 * @returns {boolean}
 */
function isVerifiedAdmin(user) {
  if (!user || !user.identifier) return false;
  return Boolean(user.emailVerified === true && isOwnerEmailTimingSafe(user.identifier));
}

function extractBearerToken(req) {
  const auth = String(req?.headers?.authorization || '');
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

/**
 * Verify an HMAC-SHA256 signed session token using timing-safe signature comparison.
 * @param {string} token
 * @returns {object|null}
 */
function verifySessionToken(token) {
  const secret = getSessionSecret();
  if (!secret || !token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.id) return null;
    if (Date.now() - Number(data.iat || 0) > SESSION_TTL_MS) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Extract and verify the bearer session from an incoming request.
 * @param {object} req
 * @returns {object|null}
 */
function verifySessionRequest(req) {
  return verifySessionToken(extractBearerToken(req));
}

/**
 * Verify that an incoming request carries a valid admin/owner HMAC session.
 * Uses constant-time email matching against OWNER_EMAILS.
 * @param {object} req
 * @returns {object|null}
 */
function verifyOwnerRequest(req) {
  const session = verifySessionRequest(req);
  if (!session || session.adm !== true) return null;
  const owners = getOwnerEmails();
  if (!owners.length) return null;
  if (!isOwnerEmailTimingSafe(session.id)) return null;
  return session;
}

/**
 * Verify that the authenticated actor owns the targeted resource (prevents IDOR).
 * @param {object|null} session
 * @param {string} ownerId
 * @returns {boolean}
 */
function isResourceOwner(session, ownerId) {
  if (!session || !session.id || !ownerId) return false;
  return timingSafeStringEqual(
    String(session.id).trim().toLowerCase(),
    String(ownerId).trim().toLowerCase()
  );
}

/**
 * Validate a client-submitted XP update against server-side anti-cheat rules.
 * @param {{ currentXp: number, requestedXp: any, lastXpUpdateAt?: string|null, nowMs?: number, maxDelta?: number, cooldownMs?: number }} params
 * @returns {{ ok: boolean, status?: number, error?: string, nextXp?: number }}
 */
function validateXpUpdate({
  currentXp = 0,
  requestedXp,
  lastXpUpdateAt = null,
  nowMs = Date.now(),
  maxDelta = XP_MAX_DELTA,
  cooldownMs = XP_COOLDOWN_MS,
}) {
  if (typeof requestedXp !== 'number' || !Number.isFinite(requestedXp) || requestedXp < 0) {
    return { ok: false, status: 400, error: 'قيمة النقاط غير صالحة.' };
  }

  const baseXp = Math.max(0, Math.round(Number(currentXp) || 0));
  const targetXp = Math.round(requestedXp);
  const delta = targetXp - baseXp;

  if (delta < 0) {
    return { ok: false, status: 400, error: 'لا يمكن تقليل رصيد النقاط.' };
  }

  if (delta === 0) {
    return { ok: true, nextXp: baseXp };
  }

  if (delta > maxDelta) {
    return { ok: false, status: 400, error: 'الزيادة المطلوبة في النقاط تتجاوز الحد المسموح به للعملية الواحدة.' };
  }

  if (lastXpUpdateAt) {
    const lastMs = Date.parse(String(lastXpUpdateAt));
    if (Number.isFinite(lastMs) && nowMs - lastMs < cooldownMs) {
      return { ok: false, status: 429, error: 'يرجى الانتظار قليلًا قبل تحديث النقاط مرة أخرى.' };
    }
  }

  return { ok: true, nextXp: targetXp };
}

module.exports = {
  SESSION_TTL_MS,
  XP_MAX_DELTA,
  XP_COOLDOWN_MS,
  getSessionSecret,
  getOwnerEmails,
  timingSafeStringEqual,
  isOwnerEmailTimingSafe,
  isVerifiedAdmin,
  extractBearerToken,
  verifySessionToken,
  verifySessionRequest,
  verifyOwnerRequest,
  isResourceOwner,
  validateXpUpdate,
};
