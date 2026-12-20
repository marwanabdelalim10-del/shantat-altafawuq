// Separate Admin Portal login and AI/TTS consumption dashboard handlers for api/sync.js.

const crypto = require('crypto');
const { isVerifiedAdmin, timingSafeStringEqual } = require('../authGuard');
const { getTodayUsageSnapshot } = require('../usageTracker');
const {
  DUMMY_SCRYPT_SALT,
  normalizeIdentifier,
  isOwnerEmail,
  verifyPassword,
  issueToken,
  sanitizeUserForClient,
} = require('./utils');
const { mem, checkRateLimit, clearIdentifierRateLimit, getUser, saveUser, listAllUsers } = require('./store');
const { getAnalytics } = require('./profileAndAdmin');

const UNIFORM_ADMIN_ERROR = 'تعذر التحقق من بيانات دخول الإدارة.';

/**
 * Separate Admin Portal authentication requiring:
 * - OWNER_EMAILS match (timing-safe)
 * - Valid password
 * - Valid OWNER_VERIFY_CODE (min 8 chars, timing-safe)
 * - Strict Redis rate limit (5 attempts / 15 min)
 */
async function handleAdminLogin(ctx) {
  const { body, res, clientIp, sessionSecret } = ctx;
  const cleanId = normalizeIdentifier(body.identifier);
  const password = String(body.password || '');
  const code = String(body.code || '').trim();

  const rl = await checkRateLimit('admin_login', cleanId || 'empty', clientIp);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      rateLimited: true,
      error: 'تم تجاوز عدد المحاولات المسموح به. حاول مرة أخرى بعد 15 دقيقة.',
    });
  }

  const expectedCode = String(process.env.OWNER_VERIFY_CODE || '').trim();
  const ownerAllowed = isOwnerEmail(cleanId);
  const codeValid = Boolean(expectedCode.length >= 8 && code && timingSafeStringEqual(code, expectedCode));

  const user = ownerAllowed ? await getUser(cleanId) : null;
  if (!user) {
    // Timing equalization so non-owners cannot distinguish account existence
    crypto.scryptSync(password || 'dummy', DUMMY_SCRYPT_SALT, 32);
    return res.status(403).json({ ok: false, error: UNIFORM_ADMIN_ERROR });
  }

  const passwordValid = verifyPassword(user.passwordHash, password, password);
  if (!passwordValid || !codeValid) {
    return res.status(403).json({ ok: false, error: UNIFORM_ADMIN_ERROR });
  }

  user.emailVerified = true;
  user.isAdmin = true;
  user.lastSeenAt = new Date().toISOString();
  await saveUser(user);
  await clearIdentifierRateLimit('admin_login', cleanId);

  const token = issueToken(user, sessionSecret);
  return res.status(200).json({ ok: true, user: sanitizeUserForClient(user), token });
}

/**
 * Admin-only consolidated dashboard metrics: users, plans, referrals, coupons, and AI/TTS usage.
 */
async function handleAdminUsageStats(ctx) {
  const { res, session } = ctx;
  if (!session || !session.id) {
    return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
  }
  const requester = await getUser(session.id);
  if (!isVerifiedAdmin(requester)) {
    return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
  }

  const [analytics, usage, users] = await Promise.all([
    getAnalytics(),
    getTodayUsageSnapshot(),
    listAllUsers(null),
  ]);

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const plans = { free: 0, monthly: 0, term: 0, yearly: 0 };
  const PLAN_PRICES_EGP = { free: 0, monthly: 99, term: 299, yearly: 599 };
  let totalAiBonusCredits = 0;
  let qualifiedReferralsTotal = 0;
  let expiringSoonCount = 0;
  let estimatedRevenueEgp = 0;
  for (const u of users) {
    const tier = String(u.planTier || 'free');
    plans[tier] = (plans[tier] || 0) + 1;
    estimatedRevenueEgp += PLAN_PRICES_EGP[tier] || 0;
    totalAiBonusCredits += Math.max(0, Number(u.aiBonusCredits || 0));
    if (u.referralRewarded) qualifiedReferralsTotal += 1;
    if (tier !== 'free' && u.planExpiresAt) {
      const expMs = Date.parse(String(u.planExpiresAt));
      if (Number.isFinite(expMs) && expMs > nowMs && expMs - nowMs <= sevenDaysMs) {
        expiringSoonCount += 1;
      }
    }
  }

  const couponsList = Object.values(mem.coupons || {});
  const activeCoupons = couponsList.filter((c) => c && c.active).length;

  return res.status(200).json({
    ok: true,
    stats: {
      ...analytics,
      usage,
      plans,
      expiringSoonCount,
      estimatedRevenueEgp,
      auditLog: Array.isArray(mem.adminAuditLog) ? mem.adminAuditLog.slice(0, 20) : [],
      referrals: {
        qualifiedTotal: qualifiedReferralsTotal,
        totalAiBonusCreditsIssued: totalAiBonusCredits,
      },
      coupons: {
        total: couponsList.length,
        active: activeCoupons,
      },
    },
  });
}

module.exports = {
  handleAdminLogin,
  handleAdminUsageStats,
};
