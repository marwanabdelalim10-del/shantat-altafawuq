// Google OAuth Sign-In + Profile Completion + Gmail Activation OTP handlers for api/sync.js.
// Keeps api/ strictly at 3 top-level serverless functions.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const { isProductionEnv } = require('../cors');
const { issueOtp, verifyOtp } = require('../otp/otpService');
const { sendEmailOtp } = require('../otp/providers');
const {
  normalizeIdentifier,
  hashPasswordScrypt,
  issueToken,
  sanitizeUserForClient,
} = require('./utils');
const {
  checkRateLimit,
  getUser,
  saveUser,
  recordPresence,
} = require('./store');

const GOOGLE_TICKET_TTL_MS = 15 * 60 * 1000;

function signGoogleTicket(payload, secret) {
  const data = Buffer.from(
    JSON.stringify({
      email: payload.email,
      name: payload.name || '',
      sub: payload.sub || '',
      exp: Date.now() + GOOGLE_TICKET_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`gticket:${data}`).digest('base64url');
  return `${data}.${sig}`;
}

function verifyGoogleTicket(ticket, secret) {
  if (!ticket || typeof ticket !== 'string' || !ticket.includes('.')) return null;
  const [data, sig] = ticket.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(`gticket:${data}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed?.email || !parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function verifyGoogleIdToken(idToken) {
  const cleanToken = String(idToken || '').trim();
  if (!cleanToken || cleanToken.length < 20) {
    return { ok: false, error: 'رمز تسجيل الدخول من جوجل غير صالح.' };
  }
  try {
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanToken)}`);
    if (!resp.ok) {
      return { ok: false, error: 'تعذر التحقق من حساب جوجل — أعد المحاولة.' };
    }
    const info = await resp.json();
    const expectedClientId = String(process.env.GOOGLE_CLIENT_ID || process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
    if (expectedClientId && info.aud !== expectedClientId) {
      return { ok: false, error: 'رمز جوجل لا يخص هذا التطبيق.' };
    }
    const emailVerified = info.email_verified === true || info.email_verified === 'true';
    const email = normalizeIdentifier(info.email || '');
    if (!email || !emailVerified || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'يجب استخدام حساب جوجل ببريد إلكتروني مؤكّد.' };
    }
    return {
      ok: true,
      email,
      name: String(info.name || info.given_name || '').trim().slice(0, 60),
      sub: String(info.sub || '').trim().slice(0, 80),
      picture: String(info.picture || '').trim().slice(0, 300),
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخدمة التحقق من جوجل حاليًا.' };
  }
}

/**
 * Step 1: Verify Google ID Token.
 * - Existing verified student -> instant login with session token.
 * - New or unverified student -> returns signed `googleTicket` to complete profile & Gmail OTP activation.
 */
async function handleGoogleAuth(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const rl = await checkRateLimit('google_auth', clientIp, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      rateLimited: true,
      error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
    });
  }

  const verified =
    typeof ctx._verifyGoogleIdTokenOverride === 'function'
      ? await ctx._verifyGoogleIdTokenOverride(body.idToken)
      : await verifyGoogleIdToken(body.idToken);

  if (!verified.ok) {
    return res.status(200).json({ ok: false, error: verified.error });
  }

  const existing = await getUser(verified.email);
  if (existing && existing.emailVerified && existing.grade && existing.track) {
    existing.lastSeenAt = new Date().toISOString();
    await saveUser(existing);
    await recordPresence(verified.email, { name: existing.name, grade: existing.grade, isGuest: false });
    const token = issueToken(existing, sessionSecret);
    return res.status(200).json({
      ok: true,
      needsProfileCompletion: false,
      user: sanitizeUserForClient(existing),
      token,
    });
  }

  const googleTicket = signGoogleTicket(verified, sessionSecret);
  return res.status(200).json({
    ok: true,
    needsProfileCompletion: true,
    googleTicket,
    googleUser: {
      email: verified.email,
      name: existing?.fullName || verified.name || '',
    },
  });
}

/**
 * Step 2: Save completed student profile after Google Sign-In and send a 6-digit Gmail activation OTP.
 */
async function handleCompleteGoogleProfile(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const ticketPayload = verifyGoogleTicket(body.googleTicket, sessionSecret);
  if (!ticketPayload) {
    return res.status(200).json({
      ok: false,
      error: 'انتهت صلاحية جلسة جوجل — اضغط على تسجيل الدخول بجوجل مرة أخرى.',
    });
  }

  const email = normalizeIdentifier(ticketPayload.email);
  const rl = await checkRateLimit('google_profile', email, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      rateLimited: true,
      error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
    });
  }

  const cleanFullName = String(body.fullName || ticketPayload.name || '').trim().slice(0, 60);
  if (cleanFullName.length < 2) {
    return res.status(200).json({ ok: false, error: 'يرجى كتابة الاسم الكامل بشكل صحيح.' });
  }
  const cleanNickname = cleanFullName.split(' ')[0].slice(0, 32) || 'بطل';
  const existing = await getUser(email);

  const safeRecord = {
    ...(existing || {}),
    id: existing?.id || `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    name: cleanNickname,
    fullName: cleanFullName,
    nickname: cleanNickname,
    identifier: email,
    email,
    passwordHash: existing?.passwordHash || hashPasswordScrypt(crypto.randomBytes(24).toString('hex')),
    role: 'student',
    authProvider: 'google',
    system: String(body.system || 'thanawiya').slice(0, 24),
    grade: String(body.grade || '1sec').slice(0, 16),
    track: String(body.track || 'gen_1').slice(0, 32),
    gov: String(body.gov || 'القاهرة').slice(0, 32),
    avatarType: String(body.avatarType || 'science').slice(0, 24),
    xp: typeof existing?.xp === 'number' ? existing.xp : 100,
    friends: Array.isArray(existing?.friends) ? existing.friends : [],
    isGuest: false,
    tokenVersion: Number(existing?.tokenVersion) || 1,
    emailVerified: false,
    phoneVerified: Boolean(existing?.phoneVerified),
    aiBonusCredits: Number(existing?.aiBonusCredits) || 0,
    questionsSolvedCount: Number(existing?.questionsSolvedCount) || 0,
    planTier: existing?.planTier || 'free',
    deviceIds: existing?.deviceIds || (body.deviceId ? [String(body.deviceId).trim().slice(0, 80)] : []),
    isAdmin: false,
    createdAt: existing?.createdAt || new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
  };

  await saveUser(safeRecord);

  // Send 6-digit activation code to the student's Gmail address
  const issued = await issueOtp({
    identifier: email,
    channel: 'email',
    purpose: 'verify_email',
    secret: sessionSecret,
  });
  if (!issued.ok) {
    return res.status(503).json({ ok: false, error: issued.error || 'تعذر إصدار كود التفعيل.' });
  }

  const deliveryRes = await sendEmailOtp({
    to: email,
    code: issued.code,
    purpose: 'verify_email',
  });

  if (!deliveryRes.ok) {
    return res.status(200).json({
      ok: false,
      error: deliveryRes.error || 'تعذر إرسال كود التفعيل على بريد جوجل حاليًا — تأكد من إعداد خدمة البريد.',
    });
  }

  return res.status(200).json({
    ok: true,
    needsOtpVerification: true,
    email,
    googleTicket: signGoogleTicket(ticketPayload, sessionSecret),
    expiresAt: issued.expiresAt,
    delivery: deliveryRes.delivery,
    ...(isProductionEnv() ? {} : { devNote: 'sent-via-dev-stub' }),
  });
}

/**
 * Step 3: Verify the 6-digit Gmail activation OTP, mark `emailVerified: true`, and issue full session token.
 */
async function handleVerifyGoogleOtp(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const ticketPayload = verifyGoogleTicket(body.googleTicket, sessionSecret);
  if (!ticketPayload) {
    return res.status(200).json({
      ok: false,
      error: 'انتهت صلاحية جلسة جوجل — أعد تسجيل الدخول بجوجل.',
    });
  }

  const email = normalizeIdentifier(ticketPayload.email);
  const rl = await checkRateLimit('google_otp_verify', email, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      rateLimited: true,
      error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
    });
  }

  const code = String(body.code || '').trim();
  const check = await verifyOtp({
    identifier: email,
    channel: 'email',
    purpose: 'verify_email',
    code,
    secret: sessionSecret,
  });
  if (!check.ok) {
    return res.status(200).json({ ok: false, error: check.error || 'كود التفعيل غير صحيح.' });
  }

  const user = await getUser(email);
  if (!user) {
    return res.status(200).json({ ok: false, error: 'الحساب غير موجود — أعد استكمال البيانات.' });
  }

  user.emailVerified = true;
  user.lastSeenAt = new Date().toISOString();
  await saveUser(user);
  await recordPresence(email, { name: user.name, grade: user.grade, isGuest: false });
  const token = issueToken(user, sessionSecret);

  return res.status(200).json({
    ok: true,
    user: sanitizeUserForClient(user),
    token,
  });
}

module.exports = {
  signGoogleTicket,
  verifyGoogleTicket,
  handleGoogleAuth,
  handleCompleteGoogleProfile,
  handleVerifyGoogleOtp,
};
