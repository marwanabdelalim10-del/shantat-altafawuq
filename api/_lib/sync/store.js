// Supabase PostgreSQL, Upstash Redis/KV, and dev in-memory persistence helpers for api/sync.js.

const {
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SEC,
  normalizeIdentifier,
  normalizeRoomCode,
  isOwnerEmail,
  getKvConfig,
  getSupabaseConfig,
} = require('./utils');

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
    phoneVerified: Boolean(row.phone_verified),
    referralCode: row.referral_code || null,
    referredBy: row.referred_by || null,
    aiBonusCredits: Number(row.ai_bonus_credits || 0),
    questionsSolvedCount: Number(row.questions_solved_count || 0),
    planTier: row.plan_tier || 'free',
    planExpiresAt: row.plan_expires_at || null,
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
    phone_verified: Boolean(user.phoneVerified),
    referral_code: user.referralCode || null,
    referred_by: user.referredBy || null,
    ai_bonus_credits: Math.max(0, Math.floor(Number(user.aiBonusCredits) || 0)),
    questions_solved_count: Math.max(0, Math.floor(Number(user.questionsSolvedCount) || 0)),
    plan_tier: String(user.planTier || 'free').slice(0, 24),
    plan_expires_at: user.planExpiresAt || null,
    teacher_verified: Boolean(user.teacherVerified),
    verification_level: Number(user.verificationLevel || 0),
    can_publish_public: Boolean(user.canPublishPublic),
    token_version: Number(user.tokenVersion || 1),
    updated_at: new Date().toISOString(),
  };
}

function createFreshMem() {
  return {
    users: {},      // identifier -> userObj
    usersOrder: [], // recent identifiers
    visitors: {},   // deviceId -> { ts, grade }
    presence: {},   // key -> { ts, name, grade, isGuest }
    rooms: {},      // code -> roomObj
    rateLimits: {}, // key -> { count, resetAt }
    coupons: {},    // code -> couponObj
    adminAuditLog: [], // recent admin actions
  };
}

const mem = globalThis.__SHANTAT_MEM_V3__ || createFreshMem();
if (!mem.rateLimits) mem.rateLimits = {};
if (!mem.coupons) mem.coupons = {};
if (!Array.isArray(mem.adminAuditLog)) mem.adminAuditLog = [];
globalThis.__SHANTAT_MEM_V3__ = mem;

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

module.exports = {
  mem,
  supabaseReq,
  rowToUser,
  userToRow,
  redisCmd,
  incrementRateBucket,
  checkRateLimit,
  clearIdentifierRateLimit,
  getUser,
  saveUser,
  deleteUserRecord,
  listAllUsers,
  getRoom,
  saveRoom,
  recordPresence,
  isKeyOnline,
  recordVisitor,
};
