// Referral AI-bonus credit engine and admin-managed discount coupons for api/sync.js.

const crypto = require('crypto');
const { isVerifiedAdmin, timingSafeStringEqual } = require('../authGuard');
const { consumeRateLimit } = require('../rateLimit');
const { normalizeIdentifier } = require('./utils');
const { mem, supabaseReq, getUser, saveUser, listAllUsers } = require('./store');
const { getSupabaseConfig } = require('./utils');

const REFERRER_AI_BONUS = 5;
const REFEREE_AI_BONUS = 3;
const REFERRAL_IP_DAILY_MAX = 2;
const REFERRAL_MIN_QUESTIONS = 10;
const DAY_SEC = 24 * 60 * 60;

function ensureCouponsStore() {
  if (!mem.coupons) mem.coupons = {};
  return mem.coupons;
}

function generateReferralCode(identifier) {
  const hash = crypto.createHash('sha256').update(String(identifier || ''), 'utf8').digest('hex');
  return `SH-${hash.slice(0, 6).toUpperCase()}`;
}

async function ensureUserReferralCode(user) {
  if (user.referralCode) return user.referralCode;
  user.referralCode = generateReferralCode(user.identifier);
  await saveUser(user);
  return user.referralCode;
}

async function findUserByReferralCode(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return null;
  const users = await listAllUsers(null);
  return users.find((u) => String(u.referralCode || '').toUpperCase() === cleanCode) || null;
}

/**
 * Return the signed-in student's referral code, AI bonus balance, and qualification status.
 */
async function handleGetReferralInfo(ctx) {
  const { res, session } = ctx;
  if (!session || !session.id) {
    return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
  }
  const user = await getUser(session.id);
  if (!user || Number(user.tokenVersion || 1) !== Number(session.tv || 1)) {
    return res.status(401).json({ ok: false, error: 'انتهت الجلسة.' });
  }

  const referralCode = await ensureUserReferralCode(user);
  const allUsers = await listAllUsers(null);
  const qualifiedReferrals = allUsers.filter(
    (u) => u.referredBy === referralCode && u.referralRewarded === true
  ).length;

  return res.status(200).json({
    ok: true,
    referralCode,
    aiBonusCredits: Math.max(0, Number(user.aiBonusCredits || 0)),
    referredBy: user.referredBy || null,
    qualifiedReferrals,
    questionsSolvedCount: Math.max(0, Number(user.questionsSolvedCount || 0)),
    minQuestionsRequired: REFERRAL_MIN_QUESTIONS,
    emailVerified: Boolean(user.emailVerified === true),
    referrerRewardCredits: REFERRER_AI_BONUS,
    refereeRewardCredits: REFEREE_AI_BONUS,
  });
}

/**
 * Claim a referral code for AI bonus usage credits (NO cash discount).
 * Enforces:
 * - Single-assignment `referredBy`
 * - Self-referral block by BOTH identifier AND deviceId
 * - Qualification gate: verified email AND (10 real solved questions OR paid plan)
 * - Redis IP daily cap (max 2 qualified referrals / IP / 24h)
 */
async function handleClaimReferral(ctx) {
  const { body, res, session, clientIp } = ctx;
  if (!session || !session.id) {
    return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أولاً.' });
  }
  const referee = await getUser(session.id);
  if (!referee || Number(referee.tokenVersion || 1) !== Number(session.tv || 1)) {
    return res.status(401).json({ ok: false, error: 'انتهت الجلسة.' });
  }

  const cleanCode = String(body.referralCode || '').trim().toUpperCase();
  const deviceId = String(body.deviceId || '').trim().slice(0, 80);
  if (!cleanCode || !deviceId) {
    return res.status(400).json({ ok: false, error: 'كود الدعوة ومعرّف الجهاز مطلوبان.' });
  }

  if (referee.referredBy) {
    return res.status(400).json({ ok: false, error: 'تم استخدام كود دعوة لهذا الحساب من قبل.' });
  }

  const referrer = await findUserByReferralCode(cleanCode);
  if (!referrer) {
    return res.status(404).json({ ok: false, error: 'كود الدعوة غير موجود.' });
  }

  // Self-referral check by BOTH identifier and deviceId
  if (timingSafeStringEqual(normalizeIdentifier(referee.identifier), normalizeIdentifier(referrer.identifier))) {
    return res.status(400).json({ ok: false, error: 'لا يمكنك استخدام كود الدعوة الخاص بك.' });
  }
  const referrerDevices = Array.isArray(referrer.deviceIds) ? referrer.deviceIds : [];
  if (referrerDevices.includes(deviceId)) {
    return res.status(400).json({ ok: false, error: 'لا يمكن قبول إحالة من نفس الجهاز.' });
  }

  const isPaid = String(referee.planTier || 'free') !== 'free';
  const solvedCount = Math.max(0, Number(referee.questionsSolvedCount || 0));
  if (!referee.emailVerified || (!isPaid && solvedCount < REFERRAL_MIN_QUESTIONS)) {
    return res.status(400).json({
      ok: false,
      notQualified: true,
      error: `يتفعل الرصيد بعد تأكيد البريد الإلكتروني وحل ${REFERRAL_MIN_QUESTIONS} أسئلة حقيقية (أو تفعيل باقة مدفوعة).`,
    });
  }

  const ipCap = await consumeRateLimit(`shantat:ref_ip:${clientIp}`, {
    windowSec: DAY_SEC,
    max: REFERRAL_IP_DAILY_MAX,
  });
  if (!ipCap.allowed) {
    return res.status(429).json({
      ok: false,
      rateLimited: true,
      error: 'تم الوصول للحد اليومي للإحالات المؤهّلة من هذا الاتصال.',
    });
  }

  // Single-assignment + award AI usage bonus credits
  referee.referredBy = cleanCode;
  referee.referralRewarded = true;
  referee.aiBonusCredits = Math.max(0, Number(referee.aiBonusCredits || 0)) + REFEREE_AI_BONUS;
  referee.deviceIds = Array.from(new Set([...(referee.deviceIds || []), deviceId])).slice(-5);

  referrer.aiBonusCredits = Math.max(0, Number(referrer.aiBonusCredits || 0)) + REFERRER_AI_BONUS;

  await saveUser(referee);
  await saveUser(referrer);

  return res.status(200).json({
    ok: true,
    rewarded: true,
    refereeCreditsAdded: REFEREE_AI_BONUS,
    aiBonusCredits: referee.aiBonusCredits,
    message: `تم تفعيل الكود بنجاح! حصلت على +${REFEREE_AI_BONUS} أسئلة إضافية وحصل صديقك على +${REFERRER_AI_BONUS} أسئلة.`,
  });
}

/**
 * Admin-only coupon management (list, create, toggle active state).
 */
async function handleAdminCoupons(ctx) {
  const { body, res, session } = ctx;
  if (!session || !session.id) {
    return res.status(403).json({ ok: false, error: 'غير مصرح — للإدارة فقط.' });
  }
  const requester = await getUser(session.id);
  if (!isVerifiedAdmin(requester)) {
    return res.status(403).json({ ok: false, error: 'غير مصرح — للإدارة فقط.' });
  }

  const op = String(body.op || 'list');
  const coupons = ensureCouponsStore();

  if (op === 'list') {
    if (getSupabaseConfig()) {
      const rows = await supabaseReq('coupons?order=created_at.desc&limit=100');
      if (Array.isArray(rows)) {
        return res.status(200).json({ ok: true, coupons: rows });
      }
    }
    return res.status(200).json({ ok: true, coupons: Object.values(coupons) });
  }

  const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (!code) {
    return res.status(400).json({ ok: false, error: 'أدخل كود كوبون صالح.' });
  }

  if (op === 'create') {
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
    const rawVal = Number(body.discountValue);
    if (!Number.isFinite(rawVal) || rawVal <= 0 || (discountType === 'percent' && rawVal > 90)) {
      return res.status(400).json({ ok: false, error: 'قيمة الخصم غير صالحة.' });
    }
    const maxUses = Math.max(1, Math.min(100000, Math.floor(Number(body.maxUses) || 100)));
    const record = {
      code,
      discountType,
      discountValue: rawVal,
      maxUses,
      usedCount: 0,
      active: true,
      expiresAt: typeof body.expiresAt === 'string' && body.expiresAt ? body.expiresAt : null,
      createdAt: new Date().toISOString(),
    };
    coupons[code] = record;
    if (getSupabaseConfig()) {
      await supabaseReq('coupons?on_conflict=code', {
        method: 'POST',
        body: {
          code: record.code,
          discount_type: record.discountType,
          discount_value: record.discountValue,
          max_uses: record.maxUses,
          used_count: 0,
          active: true,
          expires_at: record.expiresAt,
        },
        prefer: 'resolution=merge-duplicates,return=minimal',
      });
    }
    return res.status(200).json({ ok: true, coupon: record });
  }

  if (op === 'toggle') {
    if (!coupons[code]) {
      return res.status(404).json({ ok: false, error: 'الكوبون غير موجود.' });
    }
    coupons[code].active = !coupons[code].active;
    if (getSupabaseConfig()) {
      await supabaseReq(`coupons?code=eq.${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: { active: coupons[code].active },
      });
    }
    return res.status(200).json({ ok: true, coupon: coupons[code] });
  }

  return res.status(400).json({ ok: false, error: 'عملية كوبون غير معروفة.' });
}

/**
 * Validate a discount coupon code (blocks stacking with referral discounts).
 */
async function handleValidateCoupon(ctx) {
  const { body, res } = ctx;
  if (body.hasReferralDiscount === true) {
    return res.status(400).json({
      ok: false,
      error: 'لا يمكن دمج كود الخصم مع مكافأة الدعوة في نفس العملية.',
    });
  }

  const code = String(body.code || '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ ok: false, error: 'أدخل كود الخصم أولاً.' });
  }

  const coupons = ensureCouponsStore();
  let coupon = coupons[code] || null;
  if (!coupon && getSupabaseConfig()) {
    const rows = await supabaseReq(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);
    if (Array.isArray(rows) && rows[0]) {
      const r = rows[0];
      coupon = {
        code: r.code,
        discountType: r.discount_type,
        discountValue: Number(r.discount_value),
        maxUses: Number(r.max_uses),
        usedCount: Number(r.used_count),
        active: Boolean(r.active),
        expiresAt: r.expires_at,
      };
    }
  }

  if (!coupon || !coupon.active) {
    return res.status(404).json({ ok: false, error: 'كود الخصم غير صالح أو متوقف.' });
  }
  if (coupon.expiresAt && Date.now() > Date.parse(coupon.expiresAt)) {
    return res.status(400).json({ ok: false, error: 'انتهت صلاحية كود الخصم.' });
  }
  if (Number(coupon.usedCount || 0) >= Number(coupon.maxUses || 0)) {
    return res.status(400).json({ ok: false, error: 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون.' });
  }

  return res.status(200).json({
    ok: true,
    coupon: {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
  });
}

module.exports = {
  REFERRER_AI_BONUS,
  REFEREE_AI_BONUS,
  REFERRAL_IP_DAILY_MAX,
  REFERRAL_MIN_QUESTIONS,
  generateReferralCode,
  handleGetReferralInfo,
  handleClaimReferral,
  handleAdminCoupons,
  handleValidateCoupon,
};
