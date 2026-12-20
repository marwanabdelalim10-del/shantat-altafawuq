// Admin CRM handlers: student listing, full profile inspection, subscription/credit updates,
// student password reset, and emergency session revocation.
// Every handler requires a timing-safe verified admin (`isVerifiedAdmin`).

const { isVerifiedAdmin } = require('../authGuard');
const {
  normalizeIdentifier,
  validateNewPassword,
  hashPasswordScrypt,
} = require('./utils');
const { mem, getUser, saveUser, listAllUsers } = require('./store');

const VALID_PLAN_TIERS = new Set(['free', 'monthly', 'term', 'yearly']);
const MAX_CREDIT_DELTA = 500;
const MAX_AUDIT_ENTRIES = 100;

function recordAdminAudit({ adminId, action, targetIdentifier, summary }) {
  if (!Array.isArray(mem.adminAuditLog)) mem.adminAuditLog = [];
  mem.adminAuditLog.unshift({
    at: new Date().toISOString(),
    adminId: String(adminId || 'admin'),
    action: String(action || 'update'),
    targetIdentifier: String(targetIdentifier || ''),
    summary: String(summary || '').slice(0, 200),
  });
  if (mem.adminAuditLog.length > MAX_AUDIT_ENTRIES) {
    mem.adminAuditLog.length = MAX_AUDIT_ENTRIES;
  }
}

function toSafeStudentSummary(u) {
  return {
    id: u.id,
    identifier: u.identifier,
    fullName: u.fullName || u.name || 'بطل',
    nickname: u.nickname || u.name || 'بطل',
    role: u.role || 'student',
    grade: u.grade || '3sec',
    track: u.track || 'sci_bio',
    gov: u.gov || 'القاهرة',
    xp: Math.max(0, Number(u.xp || 0)),
    coins: Math.max(0, Number(u.coins || 0)),
    streak: u.streak || null,
    questionsSolvedCount: Math.max(0, Number(u.questionsSolvedCount || 0)),
    planTier: String(u.planTier || 'free'),
    planExpiresAt: u.planExpiresAt || null,
    aiBonusCredits: Math.max(0, Number(u.aiBonusCredits || 0)),
    emailVerified: Boolean(u.emailVerified === true),
    phoneVerified: Boolean(u.phoneVerified === true),
    referralCode: u.referralCode || null,
    referredBy: u.referredBy || null,
    createdAt: u.createdAt || null,
    lastSeenAt: u.lastSeenAt || u.createdAt || null,
  };
}

async function requireVerifiedAdmin(ctx) {
  const { res, session } = ctx;
  if (!session || !session.id) {
    res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
    return null;
  }
  const requester = await getUser(session.id);
  if (!isVerifiedAdmin(requester)) {
    res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
    return null;
  }
  return requester;
}

/**
 * List & filter students (never leaks passwordHash or deviceIds).
 */
async function handleAdminListStudents(ctx) {
  const requester = await requireVerifiedAdmin(ctx);
  if (!requester) return;

  const { body, res } = ctx;
  const search = String(body.search || '').trim().toLowerCase();
  const grade = String(body.grade || '').trim();
  const planTier = String(body.planTier || '').trim();
  const verifiedOnly = body.verifiedOnly === true;

  const all = await listAllUsers(grade || null);
  const filtered = all.filter((u) => {
    if (planTier && String(u.planTier || 'free') !== planTier) return false;
    if (verifiedOnly && !u.emailVerified) return false;
    if (search) {
      const hay = `${u.fullName || ''} ${u.nickname || ''} ${u.identifier || ''} ${u.gov || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => new Date(b.lastSeenAt || b.createdAt || 0) - new Date(a.lastSeenAt || a.createdAt || 0));
  return res.status(200).json({
    ok: true,
    total: filtered.length,
    students: filtered.slice(0, 100).map(toSafeStudentSummary),
  });
}

/**
 * Return a complete sanitized student profile including referral counts and academic progress.
 */
async function handleAdminGetStudentProfile(ctx) {
  const requester = await requireVerifiedAdmin(ctx);
  if (!requester) return;

  const { body, res } = ctx;
  const targetId = normalizeIdentifier(body.identifier);
  if (!targetId) {
    return res.status(400).json({ ok: false, error: 'معرّف الطالب مطلوب.' });
  }
  const target = await getUser(targetId);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'الحساب غير موجود.' });
  }

  const allUsers = await listAllUsers(null);
  const qualifiedReferralsCount = target.referralCode
    ? allUsers.filter((u) => u.referredBy === target.referralCode && u.referralRewarded === true).length
    : 0;

  return res.status(200).json({
    ok: true,
    student: {
      ...toSafeStudentSummary(target),
      qualifiedReferralsCount,
      tokenVersion: Number(target.tokenVersion || 1),
      isAdmin: isVerifiedAdmin(target),
    },
  });
}

/**
 * Update a student's subscription plan, expiry date, AI bonus credits, or emailVerified status.
 */
async function handleAdminUpdateStudent(ctx) {
  const requester = await requireVerifiedAdmin(ctx);
  if (!requester) return;

  const { body, res } = ctx;
  const targetId = normalizeIdentifier(body.identifier);
  if (!targetId) {
    return res.status(400).json({ ok: false, error: 'معرّف الطالب مطلوب.' });
  }
  const target = await getUser(targetId);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'الحساب غير موجود.' });
  }

  const changes = [];
  if (typeof body.planTier === 'string') {
    const cleanTier = body.planTier.trim().toLowerCase();
    if (!VALID_PLAN_TIERS.has(cleanTier)) {
      return res.status(400).json({ ok: false, error: 'نوع الباقة غير صالح.' });
    }
    target.planTier = cleanTier;
    changes.push(`plan=${cleanTier}`);
  }

  if (body.planExpiresAt !== undefined) {
    if (body.planExpiresAt === null || body.planExpiresAt === '') {
      target.planExpiresAt = null;
      changes.push('expires=none');
    } else {
      const parsed = Date.parse(String(body.planExpiresAt));
      if (!Number.isFinite(parsed)) {
        return res.status(400).json({ ok: false, error: 'تاريخ انتهاء الاشتراك غير صالح.' });
      }
      target.planExpiresAt = new Date(parsed).toISOString();
      changes.push(`expires=${target.planExpiresAt.slice(0, 10)}`);
    }
  }

  if (typeof body.addAiBonusCredits === 'number' && Number.isFinite(body.addAiBonusCredits)) {
    const delta = Math.round(body.addAiBonusCredits);
    if (delta < -MAX_CREDIT_DELTA || delta > MAX_CREDIT_DELTA) {
      return res.status(400).json({ ok: false, error: 'قيمة تعديل رصيد AI خارج النطاق المسموح.' });
    }
    target.aiBonusCredits = Math.max(0, Math.floor(Number(target.aiBonusCredits || 0)) + delta);
    changes.push(`aiCredits=${delta >= 0 ? '+' : ''}${delta}`);
  }

  if (typeof body.emailVerified === 'boolean') {
    target.emailVerified = body.emailVerified;
    changes.push(`emailVerified=${body.emailVerified}`);
  }

  target.lastSeenAt = new Date().toISOString();
  await saveUser(target);
  recordAdminAudit({
    adminId: requester.identifier,
    action: 'update_student',
    targetIdentifier: targetId,
    summary: changes.join(', ') || 'no-op',
  });

  return res.status(200).json({ ok: true, student: toSafeStudentSummary(target) });
}

/**
 * Reset a student's password by verified admin (rotates tokenVersion, blocks resetting another admin).
 * Never logs plaintext passwords.
 */
async function handleAdminResetStudentPassword(ctx) {
  const requester = await requireVerifiedAdmin(ctx);
  if (!requester) return;

  const { body, res } = ctx;
  const targetId = normalizeIdentifier(body.identifier || body.targetIdentifier);
  const newPassword = String(body.newPassword || '');
  if (!targetId) {
    return res.status(400).json({ ok: false, error: 'معرّف الطالب مطلوب.' });
  }

  const target = await getUser(targetId);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'الحساب غير موجود.' });
  }

  if (isVerifiedAdmin(target) && normalizeIdentifier(target.identifier) !== normalizeIdentifier(requester.identifier)) {
    return res.status(403).json({ ok: false, error: 'لا يمكن تغيير كلمة مرور مسؤول آخر.' });
  }

  const passErr = validateNewPassword(newPassword, targetId);
  if (passErr) {
    return res.status(400).json({ ok: false, error: passErr });
  }

  target.passwordHash = hashPasswordScrypt(newPassword);
  target.tokenVersion = Number(target.tokenVersion || 1) + 1;
  target.lastSeenAt = new Date().toISOString();
  await saveUser(target);
  recordAdminAudit({
    adminId: requester.identifier,
    action: 'reset_student_password',
    targetIdentifier: targetId,
    summary: 'تم تغيير كلمة المرور وإنهاء الجلسات السابقة',
  });

  return res.status(200).json({
    ok: true,
    message: 'تم تحديث كلمة مرور الطالب وإنهاء جلساته القديمة بنجاح.',
  });
}

/**
 * Emergency revocation of all active sessions for a student (increments tokenVersion).
 */
async function handleAdminRevokeStudentSessions(ctx) {
  const requester = await requireVerifiedAdmin(ctx);
  if (!requester) return;

  const { body, res } = ctx;
  const targetId = normalizeIdentifier(body.identifier);
  if (!targetId) {
    return res.status(400).json({ ok: false, error: 'معرّف الطالب مطلوب.' });
  }

  const target = await getUser(targetId);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'الحساب غير موجود.' });
  }

  target.tokenVersion = Number(target.tokenVersion || 1) + 1;
  target.lastSeenAt = new Date().toISOString();
  await saveUser(target);
  recordAdminAudit({
    adminId: requester.identifier,
    action: 'revoke_sessions',
    targetIdentifier: targetId,
    summary: 'إنهاء جميع الجلسات النشطة للطالب',
  });

  return res.status(200).json({
    ok: true,
    tokenVersion: target.tokenVersion,
    message: 'تم إنهاء جميع جلسات الطالب بنجاح.',
  });
}

module.exports = {
  recordAdminAudit,
  handleAdminListStudents,
  handleAdminGetStudentProfile,
  handleAdminUpdateStudent,
  handleAdminResetStudentPassword,
  handleAdminRevokeStudentSessions,
};
