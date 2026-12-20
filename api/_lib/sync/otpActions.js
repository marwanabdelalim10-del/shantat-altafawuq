// Email/Phone verification OTP, Forgot/Reset Password, and Change Password handlers for api/sync.js.

const { isProductionEnv } = require('../cors');
const { FEATURE_FLAGS } = require('../../../src/config/featureFlags');
const { issueOtp, verifyOtp } = require('../otp/otpService');
const { sendEmailOtp, sendPhoneOtp } = require('../otp/providers');
const {
  normalizeIdentifier,
  validateNewPassword,
  hashPasswordScrypt,
  verifyPassword,
  issueToken,
  sanitizeUserForClient,
} = require('./utils');
const { checkRateLimit, clearIdentifierRateLimit, getUser, saveUser } = require('./store');

const UNIFORM_RESET_MESSAGE =
  'إذا كان البريد مسجّلًا ومؤكّدًا فسيصلك رمز الاستعادة خلال دقائق.';
const RATE_LIMIT_ERROR = 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.';

/**
 * Request a verification OTP for email (active) or phone (gated behind ENABLE_PHONE_OTP).
 */
async function handleRequestVerificationOtp(ctx) {
  const { body, res, session, clientIp, sessionSecret } = ctx;
  const channel = body.channel === 'phone' ? 'phone' : 'email';

  if (channel === 'phone' && !FEATURE_FLAGS.ENABLE_PHONE_OTP) {
    return res.status(200).json({
      ok: false,
      notEnabled: true,
      error: 'تأكيد رقم الهاتف غير مفعّل حاليًا — سيتم تفعيله قريبًا.',
    });
  }

  const rawTarget = body.identifier || session?.id || '';
  const cleanId = normalizeIdentifier(rawTarget);
  if (!cleanId) {
    return res.status(400).json({ ok: false, error: 'أدخل بريدًا إلكترونيًا صالحًا أولاً.' });
  }

  const rl = await checkRateLimit(`otp_req_${channel}`, cleanId, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, rateLimited: true, error: RATE_LIMIT_ERROR });
  }

  const purpose = channel === 'phone' ? 'verify_phone' : 'verify_email';
  if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId)) {
    return res.status(400).json({ ok: false, error: 'صيغة البريد الإلكتروني غير صالحة.' });
  }

  const issued = await issueOtp({ identifier: cleanId, channel, purpose, secret: sessionSecret });
  if (!issued.ok) {
    return res.status(503).json({ ok: false, error: issued.error || 'تعذر إصدار رمز التحقق.' });
  }

  const deliveryRes =
    channel === 'phone'
      ? await sendPhoneOtp({ phone: cleanId, code: issued.code, purpose })
      : await sendEmailOtp({ to: cleanId, code: issued.code, purpose });

  if (!deliveryRes.ok) {
    return res.status(deliveryRes.notEnabled ? 200 : 502).json({
      ok: false,
      notEnabled: Boolean(deliveryRes.notEnabled),
      error: deliveryRes.error || 'تعذر إرسال رمز التحقق.',
    });
  }

  return res.status(200).json({
    ok: true,
    channel,
    expiresAt: issued.expiresAt,
    delivery: deliveryRes.delivery,
    // Never expose OTP codes in production responses
    ...(isProductionEnv() ? {} : { devNote: 'sent-via-dev-stub' }),
  });
}

/**
 * Verify an email or phone OTP code and mark the matching account field as verified.
 */
async function handleVerifyContactOtp(ctx) {
  const { body, res, session, clientIp, sessionSecret } = ctx;
  const channel = body.channel === 'phone' ? 'phone' : 'email';

  if (channel === 'phone' && !FEATURE_FLAGS.ENABLE_PHONE_OTP) {
    return res.status(200).json({
      ok: false,
      notEnabled: true,
      error: 'تأكيد رقم الهاتف غير مفعّل حاليًا — سيتم تفعيله قريبًا.',
    });
  }

  const cleanId = normalizeIdentifier(body.identifier || session?.id || '');
  if (!cleanId) {
    return res.status(400).json({ ok: false, error: 'بيانات الحساب غير مكتملة.' });
  }

  const rl = await checkRateLimit(`otp_ver_${channel}`, cleanId, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, rateLimited: true, error: RATE_LIMIT_ERROR });
  }

  const purpose = channel === 'phone' ? 'verify_phone' : 'verify_email';
  const check = await verifyOtp({
    identifier: cleanId,
    channel,
    purpose,
    code: body.code,
    secret: sessionSecret,
  });
  if (!check.ok) {
    return res.status(400).json({ ok: false, error: check.error });
  }

  const user = await getUser(cleanId);
  if (!user) {
    return res.status(404).json({ ok: false, error: 'الحساب غير موجود.' });
  }

  if (channel === 'phone') {
    user.phoneVerified = true;
  } else {
    user.emailVerified = true;
  }
  user.lastSeenAt = new Date().toISOString();
  await saveUser(user);
  await clearIdentifierRateLimit(`otp_ver_${channel}`, cleanId);

  const token = issueToken(user, sessionSecret);
  return res.status(200).json({ ok: true, user: sanitizeUserForClient(user), token });
}

/**
 * Request a password reset OTP without ever revealing whether the email exists.
 */
async function handleRequestPasswordReset(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const cleanId = normalizeIdentifier(body.identifier);

  const rl = await checkRateLimit('pwd_reset_req', cleanId || 'empty', clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, rateLimited: true, error: RATE_LIMIT_ERROR });
  }

  if (cleanId && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId)) {
    const user = await getUser(cleanId);
    // Only issue/send OTP for existing accounts with a verified email
    if (user && user.emailVerified === true) {
      const issued = await issueOtp({
        identifier: cleanId,
        channel: 'email',
        purpose: 'reset_password',
        secret: sessionSecret,
      });
      if (issued.ok) {
        await sendEmailOtp({ to: cleanId, code: issued.code, purpose: 'reset_password' });
      }
    }
  }

  // Uniform response to prevent account enumeration
  return res.status(200).json({ ok: true, message: UNIFORM_RESET_MESSAGE });
}

/**
 * Complete password reset using a valid single-use OTP and rotate tokenVersion.
 */
async function handleResetPassword(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const cleanId = normalizeIdentifier(body.identifier);
  const newPassword = String(body.newPassword || '');

  const rl = await checkRateLimit('pwd_reset_ver', cleanId || 'empty', clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, rateLimited: true, error: RATE_LIMIT_ERROR });
  }

  const passErr = validateNewPassword(newPassword, cleanId);
  if (passErr) {
    return res.status(400).json({ ok: false, error: passErr });
  }

  const check = await verifyOtp({
    identifier: cleanId,
    channel: 'email',
    purpose: 'reset_password',
    code: body.code,
    secret: sessionSecret,
  });
  if (!check.ok) {
    return res.status(400).json({ ok: false, error: check.error });
  }

  const user = await getUser(cleanId);
  if (!user) {
    return res.status(400).json({ ok: false, error: 'تعذر إعادة تعيين كلمة المرور.' });
  }

  user.passwordHash = hashPasswordScrypt(newPassword);
  user.tokenVersion = Number(user.tokenVersion || 1) + 1;
  user.lastSeenAt = new Date().toISOString();
  await saveUser(user);
  await clearIdentifierRateLimit('pwd_reset_ver', cleanId);

  return res.status(200).json({
    ok: true,
    message: 'تم تحديث كلمة المرور بنجاح. سجّل الدخول بكلمتك الجديدة.',
  });
}

/**
 * Authenticated password change requiring current password verification and rotating tokenVersion.
 */
async function handleChangePassword(ctx) {
  const { body, res, session, clientIp, sessionSecret } = ctx;
  if (!session || !session.id) {
    return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
  }

  const rl = await checkRateLimit('pwd_change', session.id, clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, rateLimited: true, error: RATE_LIMIT_ERROR });
  }

  const user = await getUser(session.id);
  if (!user || Number(user.tokenVersion || 1) !== Number(session.tv || 1)) {
    return res.status(401).json({ ok: false, error: 'انتهت الجلسة، سجّل الدخول مرة أخرى.' });
  }

  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  if (!currentPassword || !verifyPassword(user.passwordHash, currentPassword, currentPassword)) {
    return res.status(400).json({ ok: false, error: 'كلمة المرور الحالية غير صحيحة.' });
  }

  const passErr = validateNewPassword(newPassword, user.identifier);
  if (passErr) {
    return res.status(400).json({ ok: false, error: passErr });
  }

  user.passwordHash = hashPasswordScrypt(newPassword);
  user.tokenVersion = Number(user.tokenVersion || 1) + 1;
  user.lastSeenAt = new Date().toISOString();
  await saveUser(user);
  await clearIdentifierRateLimit('pwd_change', session.id);

  const token = issueToken(user, sessionSecret);
  return res.status(200).json({
    ok: true,
    user: sanitizeUserForClient(user),
    token,
    message: 'تم تغيير كلمة المرور وإنهاء الجلسات القديمة بنجاح.',
  });
}

module.exports = {
  UNIFORM_RESET_MESSAGE,
  handleRequestVerificationOtp,
  handleVerifyContactOtp,
  handleRequestPasswordReset,
  handleResetPassword,
  handleChangePassword,
};
