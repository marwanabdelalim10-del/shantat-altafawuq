import { Platform, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSecureItem, setSecureItem, deleteSecureItem } from './secureStorage';

// Cloud API endpoint (auto-detects current web origin; routes localhost dev preview to live API)
const isLocalDevWeb =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1)$/i.test(window.location?.hostname || '');

export const PUBLIC_APP_URL =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin && !isLocalDevWeb
    ? window.location.origin
    : process.env.EXPO_PUBLIC_API_URL || 'https://shantat-altafawuq.vercel.app';

export const APK_INSTALL_URL =
  process.env.EXPO_PUBLIC_APK_URL ||
  'https://expo.dev/accounts/marwanabdelalim/projects/khaznat-altafawuq-app';

const API_URL = `${PUBLIC_APP_URL}/api/sync`;

const STORAGE_KEYS = {
  SESSION: '@shantat_session_v2',
  TOKEN: '@shantat_auth_token_v2',
  LOCAL_DB: '@shantat_local_db_v2',
  DEVICE_ID: '@shantat_device_id_v2',
};

let cachedToken = null;

export async function getAuthToken() {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await getSecureItem(STORAGE_KEYS.TOKEN);
  } catch {}
  return cachedToken;
}

async function saveAuthToken(token) {
  cachedToken = token || null;
  try {
    if (!token) await deleteSecureItem(STORAGE_KEYS.TOKEN);
    else await setSecureItem(STORAGE_KEYS.TOKEN, token);
  } catch {}
}

// Normalize Arabic/Persian digits to English digits
export function normalizeDigits(str = '') {
  return String(str)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeIdentifier(raw = '') {
  let clean = normalizeDigits(raw).trim().toLowerCase();
  if (!clean.includes('@')) {
    clean = clean.replace(/[\s\-()]/g, '');
    if (clean.startsWith('+20')) clean = `0${clean.slice(3)}`;
    else if (clean.startsWith('0020')) clean = `0${clean.slice(4)}`;
    else if (clean.startsWith('20') && clean.length === 12) clean = `0${clean.slice(2)}`;
  }
  return clean;
}

export function normalizeRoomCode(raw = '') {
  const cleaned = normalizeDigits(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  const stripped = cleaned.replace(/^EG(?=\d)/, '');
  const digitsOnly = stripped.replace(/\D/g, '');
  if (digitsOnly.length >= 4) return digitsOnly.slice(0, 8);
  return stripped.slice(0, 12);
}

export function isOwnerUser(user) {
  if (!user || user.isGuest) return false;
  return Boolean(user.isAdmin);
}

async function getDeviceId() {
  try {
    let id = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (!id) {
      id = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, id);
    }
    return id;
  } catch {
    return `dev_mem_${Math.random().toString(36).slice(2, 9)}`;
  }
}

async function readLocalDb() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.LOCAL_DB);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        visitors: Array.isArray(parsed.visitors) ? parsed.visitors : [],
        rooms: parsed.rooms && typeof parsed.rooms === 'object' ? parsed.rooms : {},
      };
    }
  } catch {
    // Ignore storage read errors gracefully
  }
  return { users: [], visitors: [], rooms: {} };
}

async function writeLocalDb(db) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LOCAL_DB, JSON.stringify(db));
  } catch {
    // Ignore storage write errors gracefully
  }
}

async function callCloudApiRaw(action, payload = {}, timeoutMs = 10000) {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const token = await getAuthToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, ...payload }),
      signal: controller ? controller.signal : undefined,
    });
    if (timer) clearTimeout(timer);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, ok: Boolean(res.ok && data && data.ok), data };
  } catch {
    return { status: 0, ok: false, data: null, networkError: true };
  }
}

async function callCloudApi(action, payload = {}, timeoutMs = 8000) {
  const res = await callCloudApiRaw(action, payload, timeoutMs);
  return res.ok ? res.data : null;
}

// ==================== SESSION PERSISTENCE ====================
export async function loadSavedSession() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const user = JSON.parse(raw);
    if (user && user.name) {
      // Ping presence silently
      pingUserPresence(user);
      return user;
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function saveSession(user) {
  try {
    if (!user) {
      await AsyncStorage.removeItem(STORAGE_KEYS.SESSION);
      await saveAuthToken(null);
    } else {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
    }
  } catch {
    // Ignore
  }
}

export async function updateCloudProfile(profile) {
  const res = await callCloudApi('update_profile', { profile });
  return res?.user || null;
}

export async function authenticateWithGoogle(idToken) {
  const res = await callCloudApi('google_auth', { idToken });
  if (!res || !res.ok) {
    return { ok: false, error: res?.error || 'تعذر تسجيل الدخول عبر جوجل. حاول مرة أخرى.' };
  }
  if (res.needsProfileCompletion) {
    return {
      ok: true,
      needsProfileCompletion: true,
      googleTicket: res.googleTicket,
      googleUser: res.googleUser,
    };
  }
  if (res.token) await saveAuthToken(res.token);
  if (res.user) await saveSession(res.user);
  return { ok: true, needsProfileCompletion: false, user: res.user };
}

export async function completeGoogleProfile({
  googleTicket,
  fullName,
  system,
  grade,
  track,
  gov,
  avatarType,
}) {
  const deviceId = await getDeviceId();
  const res = await callCloudApi('complete_google_profile', {
    googleTicket,
    fullName,
    system,
    grade,
    track,
    gov,
    avatarType,
    deviceId,
  });
  if (!res || !res.ok) {
    return { ok: false, error: res?.error || 'تعذر حفظ البيانات وإرسال كود التفعيل.' };
  }
  return {
    ok: true,
    needsOtpVerification: true,
    email: res.email,
    googleTicket: res.googleTicket,
    delivery: res.delivery,
  };
}

export async function verifyGoogleActivationOtp({ googleTicket, code }) {
  const res = await callCloudApi('verify_google_otp', { googleTicket, code });
  if (!res || !res.ok) {
    return { ok: false, error: res?.error || 'كود التفعيل غير صحيح.' };
  }
  if (res.token) await saveAuthToken(res.token);
  if (res.user) await saveSession(res.user);
  return { ok: true, user: res.user };
}

export async function logoutAllDevices() {
  await callCloudApi('logout_all', {});
  await saveSession(null);
  return true;
}

export async function deleteAccountPermanently(user) {
  if (user && !user.isGuest) {
    await callCloudApi('delete_account', {});
    const db = await readLocalDb();
    const cleanId = normalizeIdentifier(user.identifier || '');
    db.users = db.users.filter((u) => u.identifier !== cleanId);
    await writeLocalDb(db);
    try {
      await AsyncStorage.removeItem(`@shantat_user_state_v2_${user.identifier || user.id || 'guest'}`);
    } catch {}
  }
  await saveSession(null);
  return true;
}

export async function pingUserPresence(user) {
  const deviceId = await getDeviceId();
  await callCloudApi('heartbeat', {
    deviceId,
    isGuest: Boolean(user?.isGuest),
    identifier: user?.identifier || null,
    name: user?.name || 'زائر',
    role: user?.role || 'student',
    system: user?.system || 'thanawiya',
    grade: user?.grade || '3sec',
    track: user?.track || 'sci_bio',
    gov: user?.gov || 'القاهرة',
    xp: Number(user?.xp || 0),
  });
}

// ==================== ACCOUNT REGISTRATION & LOGIN ====================
export async function registerAccount({
  name,
  identifier,
  phone,
  email,
  password,
  role,
  system,
  grade,
  track,
  gov,
  avatarType,
}) {
  const cleanName = String(name || '').trim();
  const cleanId = normalizeIdentifier(identifier);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const cleanPass = String(password || '').trim();

  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى كتابة الاسم الكامل بشكل صحيح.' };
  }
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);
  const isEgyptPhone = /^01[0125]\d{8}$/.test(cleanId);
  const isIntlPhone = /^\+\d{9,15}$/.test(cleanId);
  if (!isEmail && !isEgyptPhone && !isIntlPhone) {
    return { ok: false, error: 'يرجى إدخال رقم موبايل صحيح مع كود الدولة أو بريد إلكتروني صحيح.' };
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'يرجى إدخال البريد الإلكتروني بصيغة صحيحة (مثال: name@mail.com).' };
  }
  if (cleanPass.length < 8) {
    return { ok: false, error: 'كلمة المرور يجب ألا تقل عن 8 أحرف أو أرقام.' };
  }

  const newUser = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    identifier: cleanId,
    phone: cleanPhone || (isEgyptPhone || isIntlPhone ? cleanId : ''),
    email: cleanEmail || (isEmail ? cleanId : ''),
    passwordHash: btoaSafe(cleanPass),
    role: role || 'student',
    system: system || 'thanawiya',
    grade: grade || '3sec',
    track: track || 'sci_bio',
    gov: gov || 'القاهرة',
    avatarType: role === 'teacher' ? 'teacher' : avatarType || 'science',
    xp: role === 'student' ? 100 : 0,
    isGuest: false,
    isAdmin: false,
    createdAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
  };

  // Cloud registration is REQUIRED (never silently create ghost local-only accounts!)
  const rawCloud = await callCloudApiRaw('register', { user: newUser, password: cleanPass }, 15000);
  if (rawCloud.networkError) {
    return { ok: false, error: 'تعذر الاتصال بالسيرفر لحفظ حسابك — تأكد من اتصال الإنترنت وحاول مرة أخرى.' };
  }
  if (!rawCloud.ok || (rawCloud.data && rawCloud.data.ok === false)) {
    return { ok: false, error: rawCloud.data?.error || 'تعذر إنشاء الحساب، راجع البيانات وحاول مرة أخرى.' };
  }
  const cloudRes = rawCloud.data;
  if (cloudRes && cloudRes.duplicate) {
    return { ok: false, error: 'هذا البريد أو رقم الموبايل مسجّل بالفعل — استخدم تبويب تسجيل الدخول.' };
  }
  if (cloudRes && cloudRes.token) {
    await saveAuthToken(cloudRes.token);
  }

  const db = await readLocalDb();
  if (db.users.some((u) => u.identifier === cleanId)) {
    return { ok: false, error: 'هذا البريد أو رقم الموبايل مسجّل بالفعل — استخدم تبويب تسجيل الدخول.' };
  }

  const finalUser = cloudRes?.user || newUser;
  db.users.unshift(finalUser);
  await writeLocalDb(db);

  const safeSession = { ...finalUser };
  delete safeSession.passwordHash;
  await saveSession(safeSession);
  return { ok: true, user: safeSession, isNewSignup: true };
}

export async function loginAccount({ identifier, password }) {
  const cleanId = normalizeIdentifier(identifier);
  const cleanPass = String(password || '').trim();

  if (!cleanId) {
    return { ok: false, error: 'يرجى إدخال رقم الموبايل أو البريد الإلكتروني.' };
  }
  if (!cleanPass) {
    return { ok: false, error: 'يرجى إدخال كلمة المرور.' };
  }

  const passHash = btoaSafe(cleanPass);

  // 1. Check Cloud first
  const cloudRes = await callCloudApi('login', { identifier: cleanId, password: cleanPass, passwordHash: passHash });
  if (cloudRes && cloudRes.user) {
    if (cloudRes.token) await saveAuthToken(cloudRes.token);
    const safeUser = { ...cloudRes.user, isGuest: false, isAdmin: Boolean(cloudRes.user.isAdmin) };
    delete safeUser.passwordHash;
    await saveSession(safeUser);
    return { ok: true, user: safeUser };
  }
  if (cloudRes && cloudRes.authError) {
    return { ok: false, error: cloudRes.authError };
  }

  // 2. Check Local DB
  const db = await readLocalDb();
  const found = db.users.find((u) => u.identifier === cleanId);
  if (!found) {
    return { ok: false, error: 'لم يتم العثور على حساب بهذا الرقم أو البريد. أنشئ حساباً جديداً في ثوانٍ!' };
  }
  if (found.passwordHash && found.passwordHash !== passHash) {
    return { ok: false, error: 'كلمة المرور غير صحيحة، حاول مرة أخرى.' };
  }

  found.lastSeenAt = new Date().toISOString();
  await writeLocalDb(db);

  const safeUser = { ...found, isGuest: false, isAdmin: Boolean(found.isAdmin) };
  delete safeUser.passwordHash;
  await saveSession(safeUser);
  return { ok: true, user: safeUser };
}

export async function enterAsGuest({ system = 'thanawiya', grade = '3sec', track = 'sci_bio' } = {}) {
  const deviceId = await getDeviceId();
  const db = await readLocalDb();
  if (!db.visitors.some((v) => v.deviceId === deviceId)) {
    db.visitors.push({ deviceId, visitedAt: new Date().toISOString(), grade });
    await writeLocalDb(db);
  }
  await callCloudApi('visitor', { deviceId, grade });

  const guestUser = {
    id: `guest_${deviceId}`,
    name: 'زائر',
    role: 'student',
    system,
    grade,
    track,
    gov: 'القاهرة',
    avatarType: system === 'prep' ? 'prep' : 'science',
    xp: 0,
    isGuest: true,
    isAdmin: false,
  };
  await saveSession(guestUser);
  return guestUser;
}

// ==================== OWNER ANALYTICS ====================
export async function fetchOwnerAnalytics() {
  const rawCloud = await callCloudApiRaw('analytics', {}, 12000);
  if (rawCloud.ok && rawCloud.data?.stats) {
    return rawCloud.data.stats;
  }

  const db = await readLocalDb();
  const byGrade = {};
  db.users.forEach((u) => {
    byGrade[u.grade] = (byGrade[u.grade] || 0) + 1;
  });
  const activeRoomsList = Object.values(db.rooms || {})
    .filter((r) => r && r.status !== 'closed')
    .map((r) => ({
      code: r.code,
      grade: r.grade,
      subjName: r.subjName,
      hostName: r.hostName,
      playersCount: (r.players || []).length,
      status: r.status,
    }));

  const cloudError =
    rawCloud.status === 401 || rawCloud.status === 403
      ? 'انتهت صلاحية الجلسة أو لم يتم تحديث التوكن — سجّل الخروج ثم أعد تسجيل الدخول بحساب المدير لجلب كل حسابات Supabase الحية.'
      : 'تعذر الاتصال بالسيرفر السحابي الآن — اضغط «تحديث» للمحاولة مرة أخرى.';

  return {
    registeredCount: db.users.length,
    visitorsCount: db.visitors.length,
    totalUsersAndVisitors: db.users.length + db.visitors.length,
    onlineNowCount: Math.max(1, db.users.filter((u) => Date.now() - new Date(u.lastSeenAt || 0).getTime() < 15 * 60 * 1000).length),
    activeRoomsCount: activeRoomsList.length,
    activeRoomsList,
    byGrade,
    recentUsers: db.users.slice(0, 15).map((u) => ({
      name: u.name,
      identifier: u.identifier,
      grade: u.grade,
      gov: u.gov,
      createdAt: u.createdAt,
    })),
    source: 'local',
    cloudError,
  };
}

// ==================== HIGH-RELIABILITY PRIVATE ROOMS ====================
export async function createPrivateRoom({ hostUser, subject, subjName, isBlitz = false }) {
  if (!hostUser || hostUser.isGuest) {
    return { ok: false, requiresAuth: true, error: 'يجب تسجيل الدخول أولاً لإنشاء غرفة خاصة.' };
  }

  const rand4 = Math.floor(1000 + Math.random() * 9000);
  const code = String(rand4);
  const room = {
    code,
    hostId: hostUser.id || hostUser.identifier,
    hostName: hostUser.name,
    system: hostUser.system,
    grade: hostUser.grade,
    subject,
    subjName: subjName || subject,
    isBlitz: Boolean(isBlitz),
    seed: rand4,
    status: 'waiting', // 'waiting' | 'playing' | 'closed'
    createdAt: new Date().toISOString(),
    players: [
      {
        id: hostUser.id || hostUser.identifier || 'host',
        name: hostUser.name,
        avatarType: hostUser.avatarType || 'science',
        score: 0,
        isHost: true,
      },
    ],
  };

  const cloud = await callCloudApi('create_room', { room });
  const finalRoom = cloud?.room || room;

  const db = await readLocalDb();
  db.rooms[finalRoom.code] = finalRoom;
  await writeLocalDb(db);

  return { ok: true, room: finalRoom };
}

export async function joinPrivateRoom({ rawCode, user }) {
  if (!user || user.isGuest) {
    return { ok: false, requiresAuth: true, error: 'يجب تسجيل الدخول أولاً للانضمام إلى الغرف الخاصة.' };
  }

  const code = normalizeRoomCode(rawCode);
  if (!code || code.length < 4) {
    return { ok: false, error: 'يرجى إدخال كود غرفة مكوّن من 4 أرقام (مثال: 4821).' };
  }

  const playerObj = {
    id: user.id || user.identifier || `p_${Date.now()}`,
    name: user.name,
    avatarType: user.avatarType || 'science',
    score: 0,
    isHost: false,
  };

  // 1. Try Cloud Room first
  const cloud = await callCloudApi('join_room', {
    code,
    userGrade: user.grade,
    userSystem: user.system,
    player: playerObj,
  });

  if (cloud) {
    if (cloud.roomError) return { ok: false, error: cloud.roomError };
    if (cloud.room) {
      const db = await readLocalDb();
      db.rooms[code] = cloud.room;
      await writeLocalDb(db);
      return { ok: true, room: cloud.room };
    }
  }

  // 2. Check Local DB
  const db = await readLocalDb();
  const room = db.rooms[code];
  if (!room) {
    return { ok: false, error: `لم يتم العثور على غرفة نشطة بالكود (${code}). تأكد من الكود من صديقك.` };
  }
  if (room.grade !== user.grade) {
    return {
      ok: false,
      error: `هذه الغرفة مخصصة لطلاب صف آخر؛ كل صف يلتزم بغرف وأسئلة صفه الدراسي فقط.`,
    };
  }

  const alreadyIn = room.players.find((p) => p.id === playerObj.id);
  if (!alreadyIn) {
    if (room.players.length >= 4) {
      return { ok: false, error: 'الغرفة مكتملة العدد (4 طلاب كحد أقصى).' };
    }
    room.players.push(playerObj);
  }
  await writeLocalDb(db);
  return { ok: true, room };
}

export async function syncRoomState(code, updates = {}) {
  const cleanCode = normalizeRoomCode(code);
  if (!cleanCode) return null;

  const cloud = await callCloudApi('sync_room', { code: cleanCode, updates });
  if (cloud && cloud.room) return cloud.room;

  const db = await readLocalDb();
  const room = db.rooms[cleanCode];
  if (!room) return null;

  if (updates.status) room.status = updates.status;
  if (updates.playerReady) {
    const pr = room.players.find((x) => x.id === updates.playerReady.id);
    if (pr) pr.ready = Boolean(updates.playerReady.ready);
  }
  if (updates.playerScore) {
    const p = room.players.find((x) => x.id === updates.playerScore.id);
    if (p) p.score = updates.playerScore.score;
  }
  await writeLocalDb(db);
  return room;
}

// ==================== REAL FRIENDS & FOLLOW SYSTEM ====================
export async function addRealFriend({ myUser, friendIdentifier }) {
  if (!myUser || myUser.isGuest) {
    return { ok: false, error: 'سجّل دخولك أولاً لإضافة أصدقائك ومتابعة إنجازهم.' };
  }
  const cleanTarget = normalizeIdentifier(friendIdentifier);
  const cleanMe = normalizeIdentifier(myUser.identifier || '');
  if (!cleanTarget || cleanTarget === cleanMe) {
    return { ok: false, error: 'أدخل البريد الإلكتروني أو رقم الموبايل المسجّل به صديقك.' };
  }

  const cloud = await callCloudApi('add_friend', {
    myIdentifier: cleanMe,
    friendIdentifier: cleanTarget,
  });
  if (cloud) {
    if (cloud.friendError) return { ok: false, error: cloud.friendError };
    if (cloud.friend) {
      const db = await readLocalDb();
      const meLocal = db.users.find((u) => u.identifier === cleanMe);
      if (meLocal) {
        meLocal.friends = Array.isArray(meLocal.friends) ? meLocal.friends : [];
        if (!meLocal.friends.includes(cleanTarget)) meLocal.friends.push(cleanTarget);
      }
      await writeLocalDb(db);
      return { ok: true, friend: cloud.friend };
    }
  }

  // Local fallback
  const db = await readLocalDb();
  const targetLocal = db.users.find((u) => u.identifier === cleanTarget);
  if (!targetLocal) {
    return {
      ok: false,
      error: 'لم يتم العثور على صديق بهذا البريد أو الرقم. شارك له رابط التطبيق لإنشاء حسابه أولاً!',
    };
  }
  const meLocal = db.users.find((u) => u.identifier === cleanMe);
  if (meLocal) {
    meLocal.friends = Array.isArray(meLocal.friends) ? meLocal.friends : [];
    if (!meLocal.friends.includes(cleanTarget)) meLocal.friends.push(cleanTarget);
  }
  await writeLocalDb(db);
  return {
    ok: true,
    friend: {
      identifier: targetLocal.identifier,
      name: targetLocal.name,
      grade: targetLocal.grade,
      gov: targetLocal.gov,
      xp: targetLocal.xp || 0,
      avatarType: targetLocal.avatarType || 'science',
      online: true,
    },
  };
}

export async function fetchFriendsAndLeaders({ myUser }) {
  if (!myUser || myUser.isGuest) return { friends: [], gradeLeaders: [] };
  const cleanMe = normalizeIdentifier(myUser.identifier || '');
  const cloud = await callCloudApi('get_friends', {
    myIdentifier: cleanMe,
    grade: myUser.grade,
  });
  if (cloud && Array.isArray(cloud.friends)) {
    return {
      friends: cloud.friends,
      gradeLeaders: Array.isArray(cloud.gradeLeaders) ? cloud.gradeLeaders : [],
    };
  }

  const db = await readLocalDb();
  const meLocal = db.users.find((u) => u.identifier === cleanMe);
  const friendIds = Array.isArray(meLocal?.friends) ? meLocal.friends : [];
  const friends = friendIds
    .map((fid) => db.users.find((u) => u.identifier === fid))
    .filter(Boolean)
    .map((f) => ({
      identifier: f.identifier,
      name: f.name,
      grade: f.grade,
      gov: f.gov,
      xp: f.xp || 0,
      avatarType: f.avatarType || 'science',
      online: Date.now() - new Date(f.lastSeenAt || 0).getTime() < 15 * 60 * 1000,
    }));

  const gradeLeaders = db.users
    .filter((u) => u.grade === myUser.grade)
    .sort((a, b) => (b.xp || 0) - (a.xp || 0))
    .slice(0, 15)
    .map((u) => ({
      id: u.id || u.name,
      isMe: u.identifier === cleanMe,
      name: u.name,
      xp: u.xp || 0,
      gov: u.gov || 'مصر',
    }));

  return { friends, gradeLeaders };
}

export async function syncUserXp(myUser, xp, streak) {
  if (!myUser || myUser.isGuest || !myUser.identifier) return;
  const payload = {
    identifier: normalizeIdentifier(myUser.identifier),
    xp,
  };
  if (streak && typeof streak === 'object') payload.streak = streak;
  await callCloudApi('update_xp', payload);
}

// ==================== SHARE APP & ROOMS ====================
export async function shareAppWithFriends(apkUrl) {
  const webLink = PUBLIC_APP_URL;
  const downloadLine = apkUrl ? `\nتحميل تطبيق الأندرويد (APK): ${apkUrl}` : '';
  const message =
    `جرّب تطبيق «شنطة التفوق» — مذاكرتك لعبة وتحدّي على المنهج المصري (إعدادي وثانوي) مع غرف تنافس جماعية!\n` +
    `رابط فتح التطبيق مباشرة: ${webLink}${downloadLine}`;

  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'شنطة التفوق', text: message, url: webLink });
        return { shared: true };
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(message);
        return { copied: true, message };
      }
    }
    await Share.share({ title: 'شنطة التفوق', message });
    return { shared: true };
  } catch {
    return { copied: false, message };
  }
}

export async function shareRoomInvite(room) {
  const message =
    `ادخل معايا غرفة التحدي الخاصة في «شنطة التفوق»!\n` +
    `المادة: ${room.subjName}\n` +
    `كود الغرفة: ${room.code}\n` +
    `الرابط: ${PUBLIC_APP_URL}`;
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(room.code);
    }
    await Share.share({ title: `غرفة ${room.code} — شنطة التفوق`, message });
    return true;
  } catch {
    return false;
  }
}

export async function fetchAdminTutorLessons(limit = 60) {
  try {
    const token = await getAuthToken();
    const res = await fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ mode: 'admin_list', limit }),
    });
    const data = await res.json();
    return data?.ok && Array.isArray(data.lessons) ? data.lessons : [];
  } catch {
    return [];
  }
}

export async function saveAdminTutorLesson(lesson) {
  try {
    const token = await getAuthToken();
    const res = await fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        mode: 'admin_save',
        lessonKey: lesson.lesson_key,
        gradeId: lesson.grade_id,
        subjectId: lesson.subject_id,
        unitTitle: lesson.unit_title,
        lessonTitle: lesson.lesson_title,
        segments: lesson.segments,
      }),
    });
    return await res.json();
  } catch {
    return { ok: false, error: 'تعذر حفظ التعديلات.' };
  }
}

export async function deleteAdminTutorLesson(lessonKey) {
  try {
    const token = await getAuthToken();
    const res = await fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ mode: 'admin_delete', lessonKey }),
    });
    return await res.json();
  } catch {
    return { ok: false };
  }
}

function btoaSafe(str) {
  try {
    if (typeof btoa === 'function') return btoa(encodeURIComponent(str));
  } catch {
    // Fallback simple hash
  }
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return `h_${h}`;
}
