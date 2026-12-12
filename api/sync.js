// High-scalability & Hardened Vercel Serverless API for Shantat Al-Tafawuq (Phase 1 Security Hardened)
// - Fail-closed if SESSION_SECRET is missing or < 16 chars (zero fallback secret)
// - Admin rights ONLY for accounts matching OWNER_EMAILS env AND verified (emailVerified === true)
// - Rate limiting on login/register/verify_owner (5 attempts / 15 min per identifier AND per IP) via Redis (or memory fallback)
// - Uniform login error ("بيانات الدخول غير صحيحة.") + timing equalization to prevent account enumeration
// - Password policy on register: minimum 8 chars + common-password blocklist (existing users still log in + lazy scrypt upgrade)
// - Teacher role starts unverified (teacherVerified: false, verificationLevel: 0, canPublishPublic: false)

const crypto = require('crypto');
const { Buffer } = require('buffer');

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SEC = 15 * 60; // 15 minutes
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
  return normalizeDigits(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
}

function getOwnerEmails() {
  return String(process.env.OWNER_EMAILS || '')
    .split(',')
    .map((e) => normalizeIdentifier(e))
    .filter(Boolean);
}

function isOwnerEmail(identifier) {
  const cleanId = normalizeIdentifier(identifier);
  if (!cleanId) return false;
  return getOwnerEmails().includes(cleanId);
}

function isVerifiedAdmin(user) {
  if (!user || !user.identifier) return false;
  return Boolean(user.emailVerified === true && isOwnerEmail(user.identifier));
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

async function supabaseReq(pathAndQuery, { method = 'GET', body = null, prefer = null } = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const headers = {
      apikey: cfg.serviceKey,
      'Content-Type': 'application/json',
    };
    if (!cfg.serviceKey.startsWith('sb_secret_')) {
      headers.Authorization = `Bearer ${cfg.serviceKey}`;
    }
    if (prefer) headers.Prefer = prefer;
    const res = await fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    if (res.status === 204) return [];
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  } catch {
    return null;
  }
}

function rowToUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    identifier: row.legacy_identifier,
    passwordHash: row.password_hash,
    fullName: row.full_name,
    nickname: row.nickname,
    name: row.nickname || row.full_name,
    avatarType: row.avatar_type || 'science',
    role: row.role || 'student',
    system: row.system || 'thanawiya',
    grade: row.grade || '3sec',
    track: row.track || 'sci_bio',
    gov: row.gov || 'القاهرة',
    xp: Number(row.xp || 0),
    coins: Number(row.coins || 0),
    friends: Array.isArray(row.friends) ? row.friends : [],
    streak: row.streak || null,
    emailVerified: Boolean(row.email_verified),
    teacherVerified: Boolean(row.teacher_verified),
    verificationLevel: Number(row.verification_level || 0),
    canPublishPublic: Boolean(row.can_publish_public),
    tokenVersion: Number(row.token_version || 1),
    isGuest: false,
    isAdmin: Boolean(row.email_verified && isOwnerEmail(row.legacy_identifier)),
    createdAt: row.created_at,
    lastSeenAt: row.updated_at,
  };
}

function userToRow(user) {
  return {
    legacy_identifier: normalizeIdentifier(user.identifier),
    password_hash: user.passwordHash || null,
    full_name: String(user.fullName || user.name || 'بطل').slice(0, 60),
    nickname: String(user.nickname || user.name || 'بطل').slice(0, 32),
    avatar_type: String(user.avatarType || 'science').slice(0, 24),
    role: user.role === 'teacher' ? 'teacher' : 'student',
    system: String(user.system || 'thanawiya').slice(0, 24),
    grade: String(user.grade || '3sec').slice(0, 16),
    track: String(user.track || 'sci_bio').slice(0, 32),
    gov: String(user.gov || 'القاهرة').slice(0, 32),
    xp: Math.max(0, Math.floor(Number(user.xp) || 0)),
    coins: Math.max(0, Math.floor(Number(user.coins) || 0)),
    friends: Array.isArray(user.friends) ? user.friends : [],
    streak: user.streak || { currentStreak: 0, longestStreak: 0, lastActiveDate: null, freezes: 0, milestonesClaimed: [] },
    email_verified: Boolean(user.emailVerified),
    teacher_verified: Boolean(user.teacherVerified),
    verification_level: Number(user.verificationLevel || 0),
    can_publish_public: Boolean(user.canPublishPublic),
    token_version: Number(user.tokenVersion || 1),
    updated_at: new Date().toISOString(),
  };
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

function createFreshMem() {
  return {
    users: {},      // identifier -> userObj
    usersOrder: [], // recent identifiers
    visitors: {},   // deviceId -> { ts, grade }
    presence: {},   // key -> { ts, name, grade, isGuest }
    rooms: {},      // code -> roomObj
    rateLimits: {}, // key -> { count, resetAt }
  };
}

const mem = globalThis.__SHANTAT_MEM_V3__ || createFreshMem();
if (!mem.rateLimits) mem.rateLimits = {};
globalThis.__SHANTAT_MEM_V3__ = mem;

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
  if (!token || !secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.id) return null;
    // Expire tokens after 30 days
    if (Date.now() - (data.iat || 0) > 30 * 24 * 3600 * 1000) return null;
    return data;
  } catch {
    return null;
  }
}

function sanitizeUserForClient(u) {
  if (!u) return null;
  const safe = { ...u };
  delete safe.passwordHash;
  delete safe.password;
  safe.emailVerified = Boolean(u.emailVerified === true);
  safe.isAdmin = isVerifiedAdmin(u);
  if (u.role === 'teacher') {
    safe.teacherVerified = Boolean(u.teacherVerified === true);
    safe.verificationLevel = Number(u.verificationLevel || 0);
    safe.canPublishPublic = Boolean(u.canPublishPublic === true && u.teacherVerified === true);
  }
  return safe;
}

async function redisCmd(args) {
  const { url, token } = getKvConfig();
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.result ?? null;
  } catch {
    return null;
  }
}

async function incrementRateBucket(key) {
  const { url, token } = getKvConfig();
  if (url && token) {
    const count = Number(await redisCmd(['INCR', key])) || 1;
    if (count === 1) {
      await redisCmd(['EXPIRE', key, String(RATE_LIMIT_WINDOW_SEC)]);
    }
    const ttl = Number(await redisCmd(['TTL', key])) || RATE_LIMIT_WINDOW_SEC;
    return { count, retryAfterSec: Math.max(1, ttl) };
  }
  const now = Date.now();
  const entry = mem.rateLimits[key];
  if (!entry || now >= entry.resetAt) {
    mem.rateLimits[key] = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_SEC * 1000 };
    return { count: 1, retryAfterSec: RATE_LIMIT_WINDOW_SEC };
  }
  entry.count += 1;
  return { count: entry.count, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
}

async function checkRateLimit(action, identifier, ip) {
  const keys = [];
  if (ip) keys.push(`shantat:rl:${action}:ip:${ip}`);
  if (identifier) keys.push(`shantat:rl:${action}:id:${normalizeIdentifier(identifier)}`);

  let blocked = false;
  let retryAfterSec = RATE_LIMIT_WINDOW_SEC;
  for (const key of keys) {
    const { count, retryAfterSec: ttl } = await incrementRateBucket(key);
    if (count > RATE_LIMIT_MAX) {
      blocked = true;
      retryAfterSec = Math.max(1, ttl);
    }
  }
  return { allowed: !blocked, retryAfterSec };
}

async function clearIdentifierRateLimit(action, identifier) {
  if (!identifier) return;
  const key = `shantat:rl:${action}:id:${normalizeIdentifier(identifier)}`;
  delete mem.rateLimits[key];
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['DEL', key]);
  }
}

async function getUser(identifier) {
  const cleanId = normalizeIdentifier(identifier);
  if (!cleanId) return null;
  if (getSupabaseConfig()) {
    const rows = await supabaseReq(`profiles?legacy_identifier=eq.${encodeURIComponent(cleanId)}&limit=1`);
    if (Array.isArray(rows) && rows.length > 0) return rowToUser(rows[0]);
    return null;
  }
  const { url, token } = getKvConfig();
  if (url && token) {
    const raw = await redisCmd(['HGET', 'shantat:users', cleanId]);
    if (raw) {
      try { return JSON.parse(raw); } catch { return null; }
    }
    return null;
  }
  return mem.users[cleanId] || null;
}

async function saveUser(user) {
  const cleanId = normalizeIdentifier(user.identifier);
  user.identifier = cleanId;
  mem.users[cleanId] = user;
  if (!mem.usersOrder.includes(cleanId)) {
    mem.usersOrder.unshift(cleanId);
  }
  if (getSupabaseConfig()) {
    await supabaseReq('profiles?on_conflict=legacy_identifier', {
      method: 'POST',
      body: userToRow(user),
      prefer: 'resolution=merge-duplicates,return=minimal',
    });
    return;
  }
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['HSET', 'shantat:users', cleanId, JSON.stringify(user)]);
    await redisCmd(['LPUSH', 'shantat:recent_users', cleanId]);
    await redisCmd(['LTRIM', 'shantat:recent_users', '0', '49']);
  }
}

async function deleteUserRecord(identifier) {
  const cleanId = normalizeIdentifier(identifier);
  if (!cleanId) return;
  delete mem.users[cleanId];
  delete mem.presence[cleanId];
  mem.usersOrder = mem.usersOrder.filter((x) => x !== cleanId);
  if (getSupabaseConfig()) {
    await supabaseReq(`profiles?legacy_identifier=eq.${encodeURIComponent(cleanId)}`, {
      method: 'DELETE',
    });
  }
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['HDEL', 'shantat:users', cleanId]);
    await redisCmd(['ZREM', 'shantat:presence', cleanId]);
  }
}

async function listAllUsers(gradeFilter = null) {
  if (getSupabaseConfig()) {
    const query = gradeFilter
      ? `profiles?grade=eq.${encodeURIComponent(gradeFilter)}&order=xp.desc&limit=50`
      : 'profiles?order=created_at.desc&limit=200';
    const rows = await supabaseReq(query);
    if (Array.isArray(rows)) return rows.map(rowToUser);
    return [];
  }
  const { url, token } = getKvConfig();
  if (url && token) {
    const rawMap = (await redisCmd(['HGETALL', 'shantat:users'])) || [];
    const list = [];
    for (let i = 0; i < rawMap.length; i += 2) {
      try { list.push(JSON.parse(rawMap[i + 1])); } catch {}
    }
    return gradeFilter ? list.filter((u) => u.grade === gradeFilter) : list;
  }
  const list = Object.values(mem.users);
  return gradeFilter ? list.filter((u) => u.grade === gradeFilter) : list;
}

async function getRoom(code) {
  const cleanCode = normalizeRoomCode(code);
  if (!cleanCode) return null;
  const { url, token } = getKvConfig();
  if (url && token) {
    const raw = await redisCmd(['GET', `shantat:room:${cleanCode}`]);
    if (raw) {
      try { return JSON.parse(raw); } catch { return null; }
    }
    return null;
  }
  return mem.rooms[cleanCode] || null;
}

async function saveRoom(room) {
  const cleanCode = normalizeRoomCode(room.code);
  room.code = cleanCode;
  mem.rooms[cleanCode] = room;
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['SET', `shantat:room:${cleanCode}`, JSON.stringify(room), 'EX', '7200']);
    await redisCmd(['SADD', 'shantat:active_rooms', cleanCode]);
  }
}

async function recordPresence(key, info) {
  const now = Date.now();
  mem.presence[key] = { ...info, ts: now };
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['ZADD', 'shantat:presence', String(now), key]);
    await redisCmd(['ZREMRANGEBYSCORE', 'shantat:presence', '0', String(now - 15 * 60 * 1000)]);
  }
}

async function isKeyOnline(key) {
  const now = Date.now();
  const { url, token } = getKvConfig();
  if (url && token) {
    const score = await redisCmd(['ZSCORE', 'shantat:presence', key]);
    if (score !== null && score !== undefined) {
      return now - Number(score) < 15 * 60 * 1000;
    }
    return false;
  }
  const p = mem.presence[key];
  return p ? now - (p.ts || 0) < 15 * 60 * 1000 : false;
}

async function recordVisitor(deviceId, grade) {
  const now = Date.now();
  const cleanDev = String(deviceId || '').slice(0, 80);
  if (!cleanDev) return;
  mem.visitors[cleanDev] = { ts: now, grade };
  if (getSupabaseConfig()) {
    await supabaseReq('visitors?on_conflict=device_id', {
      method: 'POST',
      body: {
        device_id: cleanDev,
        grade: String(grade || '3sec').slice(0, 16),
        last_seen_at: new Date(now).toISOString(),
      },
      prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }
  const { url, token } = getKvConfig();
  if (url && token) {
    await redisCmd(['SADD', 'shantat:visitors', cleanDev]);
  }
  await recordPresence(cleanDev, { name: 'زائر', grade, isGuest: true });
}

async function getAnalytics() {
  const now = Date.now();
  const hasSb = Boolean(getSupabaseConfig());
  const { url, token } = getKvConfig();
  if (hasSb || (url && token)) {
    const usersList = await listAllUsers(null);
    const byGrade = {};
    usersList.forEach((u) => {
      byGrade[u.grade] = (byGrade[u.grade] || 0) + 1;
    });
    usersList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    let visitorsCount = Object.keys(mem.visitors).length;
    let activeVisitorsFromDb = 0;
    if (hasSb) {
      const sbVisitors = await supabaseReq('visitors?select=device_id,last_seen_at&limit=500');
      if (Array.isArray(sbVisitors)) {
        visitorsCount = sbVisitors.length;
        activeVisitorsFromDb = sbVisitors.filter(
          (v) => v.last_seen_at && now - new Date(v.last_seen_at).getTime() < 15 * 60 * 1000
        ).length;
      }
    } else if (url && token) {
      visitorsCount = Number((await redisCmd(['SCARD', 'shantat:visitors'])) || 0);
    }
    let onlineNowCount = 1;
    const activeRoomsList = [];
    if (url && token) {
      await redisCmd(['ZREMRANGEBYSCORE', 'shantat:presence', '0', String(now - 15 * 60 * 1000)]);
      onlineNowCount = Math.max(1, Number((await redisCmd(['ZCARD', 'shantat:presence'])) || 1));
      const roomCodes = (await redisCmd(['SMEMBERS', 'shantat:active_rooms'])) || [];
      for (const rc of roomCodes.slice(0, 50)) {
        const rRaw = await redisCmd(['GET', `shantat:room:${rc}`]);
        if (rRaw) {
          try {
            const rObj = JSON.parse(rRaw);
            if (rObj.status !== 'closed') {
              activeRoomsList.push({
                code: rObj.code,
                grade: rObj.grade,
                subjName: rObj.subjName,
                hostName: rObj.hostName,
                playersCount: (rObj.players || []).length,
                status: rObj.status,
              });
            }
          } catch {}
        } else {
          await redisCmd(['SREM', 'shantat:active_rooms', rc]);
        }
      }
    } else {
      const activeFromDb = usersList.filter(
        (u) => u.lastSeenAt && now - new Date(u.lastSeenAt).getTime() < 15 * 60 * 1000
      ).length;
      const activeFromMem = Object.values(mem.presence).filter((p) => now - (p.ts || 0) < 15 * 60 * 1000).length;
      onlineNowCount = Math.max(1, activeFromDb + activeVisitorsFromDb, activeFromMem);
      Object.values(mem.rooms)
        .filter((r) => r && r.status !== 'closed' && now - new Date(r.createdAt || 0).getTime() < 2 * 3600 * 1000)
        .forEach((r) =>
          activeRoomsList.push({
            code: r.code,
            grade: r.grade,
            subjName: r.subjName,
            hostName: r.hostName,
            playersCount: (r.players || []).length,
            status: r.status,
          })
        );
    }

    usersList.sort(
      (a, b) =>
        new Date(b.lastSeenAt || b.createdAt || 0).getTime() -
        new Date(a.lastSeenAt || a.createdAt || 0).getTime()
    );

    return {
      registeredCount: usersList.length,
      visitorsCount,
      totalUsersAndVisitors: usersList.length + visitorsCount,
      onlineNowCount,
      activeRoomsCount: activeRoomsList.length,
      activeRoomsList,
      byGrade,
      recentUsers: usersList.slice(0, 50).map((u) => {
        const lastTs = new Date(u.lastSeenAt || u.createdAt || 0).getTime();
        return {
          name: u.fullName || u.name,
          nickname: u.nickname || u.name,
          identifier: u.identifier,
          role: u.role || 'student',
          grade: u.grade,
          gov: u.gov,
          xp: u.xp || 0,
          isOnline: now - lastTs < 10 * 60 * 1000,
          createdAt: u.createdAt,
          lastSeenAt: u.lastSeenAt || u.createdAt,
        };
      }),
      source: hasSb ? 'supabase-postgres' : 'upstash-redis',
    };
  }

  const usersList = Object.values(mem.users);
  const byGrade = {};
  usersList.forEach((u) => {
    byGrade[u.grade] = (byGrade[u.grade] || 0) + 1;
  });
  usersList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const visitorsCount = Object.keys(mem.visitors).length;
  const onlineNowCount = Math.max(
    1,
    Object.values(mem.presence).filter((p) => now - (p.ts || 0) < 15 * 60 * 1000).length
  );
  const activeRoomsList = Object.values(mem.rooms)
    .filter((r) => r && r.status !== 'closed' && now - new Date(r.createdAt || 0).getTime() < 2 * 3600 * 1000)
    .map((r) => ({
      code: r.code,
      grade: r.grade,
      subjName: r.subjName,
      hostName: r.hostName,
      playersCount: (r.players || []).length,
      status: r.status,
    }));

  return {
    registeredCount: usersList.length,
    visitorsCount,
    totalUsersAndVisitors: usersList.length + visitorsCount,
    onlineNowCount,
    activeRoomsCount: activeRoomsList.length,
    activeRoomsList,
    byGrade,
    recentUsers: usersList.slice(0, 20).map((u) => ({
      name: u.name,
      identifier: u.identifier,
      grade: u.grade,
      gov: u.gov,
      createdAt: u.createdAt,
    })),
    source: 'vercel-live',
  };
}

const AUTH_REQUIRED_SECRET_ACTIONS = new Set([
  'register',
  'login',
  'verify_owner',
  'logout_all',
  'delete_account',
  'analytics',
  'update_xp',
  'update_profile',
  'add_friend',
  'get_friends',
]);

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const action = body.action || req.query?.action;
    const { url: kvUrl } = getKvConfig();
    const sessionSecret = getSessionSecret();

    if (action === 'health') {
      const hasSb = Boolean(getSupabaseConfig());
      const dbMode = hasSb && kvUrl ? 'supabase+redis' : hasSb ? 'supabase-postgres' : kvUrl ? 'upstash-redis' : 'memory';
      return res.status(200).json({
        ok: true,
        db: dbMode,
        sessionSecretConfigured: Boolean(sessionSecret),
      });
    }

    // Fail closed if SESSION_SECRET is missing on any auth/token action
    if (AUTH_REQUIRED_SECRET_ACTIONS.has(action) && !sessionSecret) {
      return res.status(503).json({
        ok: false,
        error: 'الخدمة غير مهيأة أمنياً حالياً.',
      });
    }

    const authHeader = req.headers?.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : body.token || null;
    const session = sessionSecret ? verifyToken(bearerToken, sessionSecret) : null;
    const clientIp = getClientIp(req);

    if (action === 'register') {
      const rawUser = body.user;
      if (!rawUser || !rawUser.identifier) return res.status(400).json({ ok: false });
      const cleanId = normalizeIdentifier(rawUser.identifier);

      const rl = await checkRateLimit('register', cleanId, clientIp);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({
          ok: false,
          rateLimited: true,
          error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
        });
      }

      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);
      const isPhone = /^01[0125]\d{8}$/.test(cleanId);
      if (!isEmail && !isPhone) {
        return res.status(200).json({ ok: false, error: 'بيانات البريد أو رقم الموبايل غير صالحة.' });
      }

      const secretPass = body.password || rawUser.passwordHash || '';
      const passErr = validateNewPassword(secretPass, cleanId);
      if (passErr) {
        return res.status(200).json({ ok: false, error: passErr });
      }

      const existing = await getUser(cleanId);
      if (existing) return res.status(200).json({ ok: true, duplicate: true });

      const cleanRole = rawUser.role === 'teacher' ? 'teacher' : 'student';

      const cleanFullName = String(rawUser.fullName || rawUser.name || 'بطل').trim().slice(0, 60);
      const cleanNickname = String(rawUser.nickname || cleanFullName.split(' ')[0] || 'بطل').trim().slice(0, 32);

      const safeRecord = {
        id: `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        name: cleanNickname,
        fullName: cleanFullName,
        nickname: cleanNickname,
        identifier: cleanId,
        passwordHash: hashPasswordScrypt(secretPass),
        role: cleanRole,
        system: String(rawUser.system || 'thanawiya').slice(0, 24),
        grade: String(rawUser.grade || '3sec').slice(0, 16),
        track: String(rawUser.track || 'sci_bio').slice(0, 32),
        gov: String(rawUser.gov || 'القاهرة').slice(0, 32),
        avatarType: String(rawUser.avatarType || (cleanRole === 'teacher' ? 'teacher' : 'science')).slice(0, 24),
        xp: cleanRole === 'student' ? 100 : 0,
        friends: [],
        isGuest: false,
        tokenVersion: 1,
        // Never grant admin rights on unverified registration
        emailVerified: false,
        isAdmin: false,
        // Teacher role always starts unverified with zero public publishing rights
        ...(cleanRole === 'teacher'
          ? { teacherVerified: false, verificationLevel: 0, canPublishPublic: false }
          : {}),
        createdAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      };

      await saveUser(safeRecord);
      await recordPresence(cleanId, { name: safeRecord.name, grade: safeRecord.grade, isGuest: false });
      const token = issueToken(safeRecord, sessionSecret);
      return res.status(200).json({ ok: true, user: sanitizeUserForClient(safeRecord), token });
    }

    if (action === 'login') {
      const cleanId = normalizeIdentifier(body.identifier);
      const rl = await checkRateLimit('login', cleanId, clientIp);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({
          ok: false,
          rateLimited: true,
          error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
        });
      }

      const found = await getUser(cleanId);
      if (!found) {
        // Timing equalization to prevent user-existence timing oracle
        crypto.scryptSync(String(body.password || 'dummy'), DUMMY_SCRYPT_SALT, 32);
        return res.status(200).json({ ok: true, authError: UNIFORM_LOGIN_ERROR });
      }
      const valid = verifyPassword(found.passwordHash, body.password, body.passwordHash);
      if (!valid) {
        return res.status(200).json({ ok: true, authError: UNIFORM_LOGIN_ERROR });
      }

      // Lazy scrypt upgrade for existing legacy accounts (supports older <8-char passwords)
      if (found.passwordHash && !found.passwordHash.startsWith('scrypt$') && body.password) {
        found.passwordHash = hashPasswordScrypt(body.password);
      }
      found.lastSeenAt = new Date().toISOString();
      await saveUser(found);
      await clearIdentifierRateLimit('login', cleanId);
      await recordPresence(found.identifier, { name: found.name, grade: found.grade, isGuest: false });
      const token = issueToken(found, sessionSecret);
      return res.status(200).json({ ok: true, user: sanitizeUserForClient(found), token });
    }

    if (action === 'verify_owner') {
      if (!session || !session.id) {
        return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
      }
      const rl = await checkRateLimit('verify_owner', session.id, clientIp);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({
          ok: false,
          rateLimited: true,
          error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
        });
      }
      const expectedCode = String(process.env.OWNER_VERIFY_CODE || '').trim();
      const providedCode = String(body.code || '').trim();
      if (!expectedCode || expectedCode.length < 8 || !isOwnerEmail(session.id)) {
        return res.status(403).json({ ok: false, error: 'تعذر التحقق من صلاحية الإدارة.' });
      }
      const a = Buffer.from(providedCode, 'utf8');
      const b = Buffer.from(expectedCode, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ ok: false, error: 'رمز التحقق غير صحيح.' });
      }
      const found = await getUser(session.id);
      if (!found) return res.status(404).json({ ok: false });
      found.emailVerified = true;
      found.isAdmin = true;
      found.lastSeenAt = new Date().toISOString();
      await saveUser(found);
      const token = issueToken(found, sessionSecret);
      return res.status(200).json({ ok: true, user: sanitizeUserForClient(found), token });
    }

    if (action === 'logout_all') {
      if (!session || !session.id) {
        return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
      }
      const found = await getUser(session.id);
      if (!found || Number(found.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false, error: 'الجلسة غير صالحة.' });
      }
      found.tokenVersion = Number(found.tokenVersion || 1) + 1;
      found.lastSeenAt = new Date().toISOString();
      await saveUser(found);
      return res.status(200).json({ ok: true, loggedOutAll: true });
    }

    if (action === 'delete_account') {
      if (!session || !session.id) {
        return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
      }
      const found = await getUser(session.id);
      if (!found || Number(found.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false, error: 'الجلسة غير صالحة.' });
      }
      await deleteUserRecord(session.id);
      return res.status(200).json({ ok: true, deleted: true });
    }

    if (action === 'update_profile') {
      if (!session || !session.id) {
        return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول لتحديث الملف الشخصي.' });
      }
      const found = await getUser(session.id);
      if (!found || Number(found.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false, error: 'الجلسة غير صالحة.' });
      }
      const patch = body.profile || {};
      if (patch.name && String(patch.name).trim().length >= 2) found.name = String(patch.name).trim().slice(0, 60);
      if (patch.nickname && String(patch.nickname).trim().length >= 2) {
        found.nickname = String(patch.nickname).trim().slice(0, 32);
        found.name = found.nickname;
      }
      if (patch.system) found.system = String(patch.system).slice(0, 24);
      if (patch.grade) found.grade = String(patch.grade).slice(0, 16);
      if (patch.track) found.track = String(patch.track).slice(0, 32);
      if (patch.gov) found.gov = String(patch.gov).slice(0, 32);
      if (patch.avatarType) found.avatarType = String(patch.avatarType).slice(0, 24);
      found.lastSeenAt = new Date().toISOString();
      await saveUser(found);
      return res.status(200).json({ ok: true, user: sanitizeUserForClient(found) });
    }

    if (action === 'visitor') {
      await recordVisitor(body.deviceId || `v_${Date.now()}`, String(body.grade || '3sec').slice(0, 16));
      return res.status(200).json({ ok: true });
    }

    if (action === 'heartbeat') {
      const cleanBodyId = normalizeIdentifier(body.identifier || '');
      const key = session?.id || cleanBodyId || String(body.deviceId || `hb_${Date.now()}`).slice(0, 80);
      const isGuest = Boolean(body.isGuest);
      const cleanGrade = String(body.grade || '3sec').slice(0, 16);
      await recordPresence(key, {
        name: String(body.name || 'مستخدم').slice(0, 60),
        grade: cleanGrade,
        isGuest,
      });

      if (getSupabaseConfig()) {
        if (isGuest) {
          if (body.deviceId) {
            await recordVisitor(body.deviceId, cleanGrade);
          }
        } else {
          const targetId = session?.id || cleanBodyId;
          const validTarget =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetId) || /^01[0125]\d{8}$/.test(targetId);
          if (validTarget) {
            const existing = await getUser(targetId);
            if (existing) {
              await supabaseReq(`profiles?legacy_identifier=eq.${encodeURIComponent(targetId)}`, {
                method: 'PATCH',
                body: { updated_at: new Date().toISOString() },
                prefer: 'return=minimal',
              });
            } else {
              // Auto-migrate legacy local-only user into Supabase so they appear live in Admin Dashboard
              const cleanFull = String(body.name || 'بطل').trim().slice(0, 60);
              const firstNick = cleanFull.split(/\s+/)[0] || cleanFull;
              await supabaseReq('profiles?on_conflict=legacy_identifier', {
                method: 'POST',
                body: {
                  legacy_identifier: targetId,
                  full_name: cleanFull,
                  nickname: firstNick.slice(0, 32),
                  role: body.role === 'teacher' ? 'teacher' : 'student',
                  system: String(body.system || 'thanawiya').slice(0, 24),
                  grade: cleanGrade,
                  track: String(body.track || 'sci_bio').slice(0, 32),
                  gov: String(body.gov || 'القاهرة').slice(0, 32),
                  xp: Math.max(0, Math.min(100000, Math.floor(Number(body.xp) || 100))),
                  migrated_from_legacy: true,
                  updated_at: new Date().toISOString(),
                },
                prefer: 'resolution=merge-duplicates,return=minimal',
              });
            }
          }
        }
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'analytics') {
      if (!session || !session.id) {
        return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
      }
      const requester = await getUser(session.id);
      if (!isVerifiedAdmin(requester)) {
        return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
      }
      const stats = await getAnalytics();
      return res.status(200).json({ ok: true, stats });
    }

    if (action === 'create_room') {
      const rawRoom = body.room;
      if (!rawRoom || !rawRoom.code) return res.status(400).json({ ok: false });
      const cleanCode = normalizeRoomCode(rawRoom.code);
      const room = {
        code: cleanCode,
        hostId: String(rawRoom.hostId || session?.id || 'host').slice(0, 80),
        hostName: String(rawRoom.hostName || 'بطل').slice(0, 60),
        system: String(rawRoom.system || 'thanawiya').slice(0, 24),
        grade: String(rawRoom.grade || '3sec').slice(0, 16),
        subject: String(rawRoom.subject || 'physics').slice(0, 32),
        subjName: String(rawRoom.subjName || rawRoom.subject || 'المادة').slice(0, 48),
        isBlitz: false,
        seed: Number(rawRoom.seed) || Math.floor(1000 + Math.random() * 9000),
        status: 'waiting',
        createdAt: new Date().toISOString(),
        players: Array.isArray(rawRoom.players)
          ? rawRoom.players.slice(0, 4).map((p) => ({
              id: String(p.id || 'host').slice(0, 80),
              name: String(p.name || 'بطل').slice(0, 60),
              avatarType: String(p.avatarType || 'science').slice(0, 24),
              score: 0,
              ready: true,
              isHost: Boolean(p.isHost),
            }))
          : [],
      };
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
    }

    if (action === 'join_room') {
      const cleanCode = normalizeRoomCode(body.code);
      const room = await getRoom(cleanCode);
      if (!room || room.status === 'closed') {
        return res.status(200).json({ ok: true, roomError: `لا توجد غرفة نشطة بالكود (${cleanCode}).` });
      }
      if (room.grade !== body.userGrade) {
        return res.status(200).json({
          ok: true,
          roomError: 'هذه الغرفة مخصصة لصف دراسي مختلف؛ كل صف يلتزم بغرف وأسئلة صفه فقط.',
        });
      }
      if (!body.player || !body.player.id) {
        return res.status(400).json({ ok: false });
      }
      const playerObj = {
        id: String(body.player.id).slice(0, 80),
        name: String(body.player.name || 'بطل').slice(0, 60),
        avatarType: String(body.player.avatarType || 'science').slice(0, 24),
        score: 0,
        ready: true,
        isHost: false,
      };
      const existing = room.players.find((p) => p.id === playerObj.id);
      if (!existing) {
        if (room.players.length >= 4) {
          return res.status(200).json({ ok: true, roomError: 'الغرفة مكتملة العدد (4 طلاب).' });
        }
        room.players.push(playerObj);
      }
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
    }

    if (action === 'add_friend') {
      const meId = session?.id || normalizeIdentifier(body.myIdentifier);
      const targetId = normalizeIdentifier(body.friendIdentifier);
      if (!meId || !targetId || meId === targetId) {
        return res.status(200).json({ ok: true, friendError: 'لا يمكنك إضافة نفسك؛ أدخل بريد أو رقم موبايل صديقك.' });
      }
      const me = await getUser(meId);
      const friend = await getUser(targetId);
      if (!friend) {
        return res.status(200).json({
          ok: true,
          friendError: 'لم يتم العثور على صديق مسجّل بهذا البريد أو الرقم. تأكد أنه أنشأ حساباً على شنطة التفوق.',
        });
      }
      if (me) {
        me.friends = Array.isArray(me.friends) ? me.friends : [];
        if (!me.friends.includes(targetId)) me.friends.push(targetId);
        await saveUser(me);
      }
      friend.friends = Array.isArray(friend.friends) ? friend.friends : [];
      if (!friend.friends.includes(meId)) friend.friends.push(meId);
      await saveUser(friend);

      const online = await isKeyOnline(friend.identifier);
      return res.status(200).json({
        ok: true,
        friend: {
          id: friend.id || friend.identifier,
          name: friend.name,
          grade: friend.grade,
          gov: friend.gov,
          xp: friend.xp || 0,
          avatarType: friend.avatarType || 'science',
          online,
        },
      });
    }

    if (action === 'get_friends') {
      const meId = session?.id || normalizeIdentifier(body.myIdentifier);
      const me = meId ? await getUser(meId) : null;
      const friendIds = Array.isArray(me?.friends) ? me.friends : [];
      const list = [];
      for (const fid of friendIds) {
        const f = await getUser(fid);
        if (!f) continue;
        const online = await isKeyOnline(f.identifier);
        list.push({
          id: f.id || f.identifier,
          name: f.name,
          grade: f.grade,
          gov: f.gov,
          xp: f.xp || 0,
          avatarType: f.avatarType || 'science',
          online,
        });
      }

      // Real leaderboard for the student's grade (ZERO fake names, ZERO PII email/phone leakage)
      const allUsers = await listAllUsers(body.grade || null);
      const gradeLeaders = allUsers
        .filter((u) => !body.grade || u.grade === body.grade)
        .sort((a, b) => (b.xp || 0) - (a.xp || 0))
        .slice(0, 15)
        .map((u) => ({
          id: u.id || `u_${u.nickname || u.name}`,
          isMe: meId ? u.identifier === meId : false,
          // Public surface shows ONLY nickname + avatar + grade + optional gov (never private fullName/email/phone)
          name: u.nickname || (u.name || 'بطل').split(' ')[0],
          avatarType: u.avatarType || 'science',
          xp: u.xp || 0,
          gov: u.gov || 'مصر',
        }));

      return res.status(200).json({ ok: true, friends: list, gradeLeaders });
    }

    if (action === 'update_xp') {
      if (!session || !session.id) {
        return res.status(401).json({ ok: false });
      }
      const u = await getUser(session.id);
      if (!u || Number(u.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false });
      }
      if (typeof body.xp === 'number' && Number.isFinite(body.xp) && body.xp >= 0) {
        const currentXp = Number(u.xp) || 0;
        const clampedXp = Math.min(Math.max(currentXp, Math.round(body.xp)), currentXp + 2500);
        u.xp = clampedXp;
        if (body.streak && typeof body.streak === 'object') {
          u.streak = {
            currentStreak: Math.max(0, Math.min(3650, Math.floor(Number(body.streak.currentStreak) || 0))),
            longestStreak: Math.max(0, Math.min(3650, Math.floor(Number(body.streak.longestStreak) || 0))),
            lastActiveDate:
              typeof body.streak.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.streak.lastActiveDate)
                ? body.streak.lastActiveDate
                : null,
            freezes: Math.max(0, Math.min(2, Math.floor(Number(body.streak.freezes) || 0))),
            milestonesClaimed: Array.isArray(body.streak.milestonesClaimed)
              ? body.streak.milestonesClaimed.map(Number).filter((n) => n === 7 || n === 30)
              : [],
          };
        }
        u.lastSeenAt = new Date().toISOString();
        await saveUser(u);
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'sync_room') {
      const room = await getRoom(body.code);
      if (!room) return res.status(200).json({ ok: true, room: null });
      const updates = body.updates || {};
      if (updates.status && ['waiting', 'playing', 'closed'].includes(updates.status)) {
        room.status = updates.status;
      }
      if (updates.playerReady) {
        const pr = room.players.find((x) => x.id === updates.playerReady.id);
        if (pr) pr.ready = Boolean(updates.playerReady.ready);
      }
      if (updates.playerScore && typeof updates.playerScore.score === 'number' && Number.isFinite(updates.playerScore.score)) {
        const p = room.players.find((x) => x.id === updates.playerScore.id);
        if (p) p.score = Math.max(0, Math.min(50000, Math.round(updates.playerScore.score)));
      }
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: false, error: 'حدث خطأ غير متوقع في الخادم.' });
  }
}

handler.__resetMemoryForTests = function __resetMemoryForTests() {
  mem.users = {};
  mem.usersOrder = [];
  mem.visitors = {};
  mem.presence = {};
  mem.rooms = {};
  mem.rateLimits = {};
};

handler.__seedLegacyUserForTests = function __seedLegacyUserForTests(userObj) {
  const cleanId = normalizeIdentifier(userObj.identifier);
  mem.users[cleanId] = { ...userObj, identifier: cleanId };
};

handler.__getRawUserForTests = function __getRawUserForTests(identifier) {
  return mem.users[normalizeIdentifier(identifier)] || null;
};

module.exports = handler;
