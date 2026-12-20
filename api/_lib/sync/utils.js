// Shared normalization, password validation, scrypt hashing, and token helpers for api/sync.js.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const { isOwnerEmailTimingSafe, isVerifiedAdmin, verifySessionToken } = require('../authGuard');

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SEC = 15 * 60;
const UNIFORM_LOGIN_ERROR = 'بيانات الدخول غير صحيحة.';
const DUMMY_SCRYPT_SALT = '00112233445566778899aabbccddeeff';

const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '87654321',
  '987654321',
  '00000000',
  '11111111',
  '22222222',
  '33333333',
  '44444444',
  '55555555',
  '66666666',
  '77777777',
  '88888888',
  '99999999',
  '123123123',
  '12341234',
  '11223344',
  'password',
  'password1',
  'password123',
  'passw0rd',
  'qwerty12',
  'qwerty123',
  'qwertyui',
  'asdfghjk',
  'zxcvbnm1',
  'iloveyou',
  'welcome1',
  'admin123',
  'admin1234',
  'abcdef12',
  'abcdefgh',
  'a1b2c3d4',
  '01000000',
  '01111111',
  '01222222',
  '01555555',
  'shantat1',
  'shantat123',
  'shantat2026',
  'altafawuq',
  'egypt123',
  'cairo123',
  'student1',
  'teacher1',
]);

function normalizeDigits(str = '') {
  return String(str)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function normalizeIdentifier(raw = '') {
  let clean = normalizeDigits(raw).trim().toLowerCase();
  if (!clean.includes('@')) {
    clean = clean.replace(/[\s\-()]/g, '');
    if (clean.startsWith('+20')) clean = `0${clean.slice(3)}`;
    else if (clean.startsWith('0020')) clean = `0${clean.slice(4)}`;
    else if (clean.startsWith('20') && clean.length === 12) clean = `0${clean.slice(2)}`;
  }
  return clean.slice(0, 120);
}

function normalizeRoomCode(raw = '') {
  const cleaned = normalizeDigits(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const stripped = cleaned.replace(/^EG(?=\d)/, '');
  const digitsOnly = stripped.replace(/\D/g, '');
  if (digitsOnly.length >= 4) return digitsOnly.slice(0, 8);
  return stripped.slice(0, 12);
}

function isOwnerEmail(identifier) {
  return isOwnerEmailTimingSafe(normalizeIdentifier(identifier));
}

function getSessionSecret() {
  const secret = String(process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) return null;
  return secret;
}

function getKvConfig() {
  return {
    url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || null,
    token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || null,
  };
}

function getSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

function getClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'] || req?.headers?.['X-Forwarded-For'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req?.headers?.['x-real-ip'] || req?.headers?.['X-Real-Ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return String(req?.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function validateNewPassword(password, identifier) {
  const clean = String(password || '');
  if (clean.length < 8) {
    return 'كلمة المرور يجب ألا تقل عن 8 أحرف أو أرقام.';
  }
  const lower = clean.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) {
    return 'كلمة المرور هذه شائعة وسهلة التخمين؛ اختر كلمة مرور أقوى.';
  }
  if (/^(.)\1+$/.test(clean)) {
    return 'لا يمكن أن تتكون كلمة المرور من نفس الحرف أو الرقم مكرراً.';
  }
  if (identifier && lower === normalizeIdentifier(identifier)) {
    return 'لا يمكن استخدام البريد الإلكتروني أو رقم الموبايل ككلمة مرور.';
  }
  return null;
}

function hashPasswordScrypt(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(storedHash, plainPassword, legacyClientHash) {
  if (!storedHash) return false;
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexKey] = parts;
    const candidate = plainPassword || legacyClientHash || '';
    if (!candidate) return false;
    try {
      const derived = crypto.scryptSync(String(candidate), salt, 32);
      const expected = Buffer.from(hexKey, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  // Legacy compatibility for accounts created before scrypt upgrade
  if (legacyClientHash && storedHash === legacyClientHash) return true;
  if (plainPassword) {
    try {
      const b64 = Buffer.from(encodeURIComponent(plainPassword), 'utf8').toString('base64');
      if (storedHash === b64) return true;
    } catch {}
  }
  return false;
}

function issueToken(user, secret) {
  const id = normalizeIdentifier(user.identifier);
  const tv = Number(user.tokenVersion || 1);
  const payload = Buffer.from(
    JSON.stringify({ id, adm: isVerifiedAdmin(user), tv, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token, secret) {
  if (!secret || secret !== getSessionSecret()) return null;
  return verifySessionToken(token);
}

function sanitizeUserForClient(u) {
  if (!u) return null;
  const safe = { ...u };
  delete safe.passwordHash;
  delete safe.password;
  delete safe.deviceIds;
  safe.emailVerified = Boolean(u.emailVerified === true);
  safe.phoneVerified = Boolean(u.phoneVerified === true);
  safe.aiBonusCredits = Math.max(0, Number(u.aiBonusCredits || 0));
  safe.questionsSolvedCount = Math.max(0, Number(u.questionsSolvedCount || 0));
  safe.planTier = String(u.planTier || 'free');
  safe.isAdmin = isVerifiedAdmin(u);
  if (u.role === 'teacher') {
    safe.teacherVerified = Boolean(u.teacherVerified === true);
    safe.verificationLevel = Number(u.verificationLevel || 0);
    safe.canPublishPublic = Boolean(u.canPublishPublic === true && u.teacherVerified === true);
  }
  return safe;
}

module.exports = {
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SEC,
  UNIFORM_LOGIN_ERROR,
  DUMMY_SCRYPT_SALT,
  COMMON_PASSWORDS,
  normalizeDigits,
  normalizeIdentifier,
  normalizeRoomCode,
  isOwnerEmail,
  getSessionSecret,
  getKvConfig,
  getSupabaseConfig,
  getClientIp,
  validateNewPassword,
  hashPasswordScrypt,
  verifyPassword,
  issueToken,
  verifyToken,
  sanitizeUserForClient,
};
