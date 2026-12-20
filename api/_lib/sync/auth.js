// Authentication & account lifecycle handlers for api/sync.js.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const {
  UNIFORM_LOGIN_ERROR,
  DUMMY_SCRYPT_SALT,
  normalizeIdentifier,
  isOwnerEmail,
  validateNewPassword,
  hashPasswordScrypt,
  verifyPassword,
  issueToken,
  sanitizeUserForClient,
} = require('./utils');
const {
  checkRateLimit,
  clearIdentifierRateLimit,
  getUser,
  saveUser,
  deleteUserRecord,
  recordPresence,
} = require('./store');

async function handleRegister(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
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
        phoneVerified: false,
        aiBonusCredits: 0,
        questionsSolvedCount: 0,
        planTier: 'free',
        deviceIds: body.deviceId ? [String(body.deviceId).trim().slice(0, 80)] : [],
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

async function handleLogin(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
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

async function handleVerifyOwner(ctx) {
  const { body, res, session, clientIp, sessionSecret } = ctx;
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

async function handleLogoutAll(ctx) {
  const { res, session } = ctx;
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

async function handleDeleteAccount(ctx) {
  const { res, session } = ctx;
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

module.exports = {
  handleRegister,
  handleLogin,
  handleVerifyOwner,
  handleLogoutAll,
  handleDeleteAccount,
};
