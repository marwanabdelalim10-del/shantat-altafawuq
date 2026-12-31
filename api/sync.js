// High-scalability & Hardened Vercel Serverless API — thin router (Phase 3 Clean Architecture).
// Delegates domain logic to underscore-prefixed modules in api/_lib/sync/ (single serverless function).

const { applyCors } = require('./_lib/cors');
const { getSessionSecret, getKvConfig, getClientIp, verifyToken, normalizeIdentifier } = require('./_lib/sync/utils');
const { mem } = require('./_lib/sync/store');
const {
  handleRegister,
  handleLogin,
  handleVerifyOwner,
  handleLogoutAll,
  handleDeleteAccount,
} = require('./_lib/sync/auth');
const {
  handleGoogleAuth,
  handleCompleteGoogleProfile,
  handleVerifyGoogleOtp,
} = require('./_lib/sync/googleAuth');
const {
  handleHealth,
  handleUpdateProfile,
  handleVisitor,
  handleHeartbeat,
  handleAnalytics,
  handleUpdateXp,
} = require('./_lib/sync/profileAndAdmin');
const {
  handleCreateRoom,
  handleJoinRoom,
  handleAddFriend,
  handleGetFriends,
  handleSyncRoom,
} = require('./_lib/sync/social');
const {
  handleRequestVerificationOtp,
  handleVerifyContactOtp,
  handleRequestPasswordReset,
  handleResetPassword,
  handleChangePassword,
} = require('./_lib/sync/otpActions');
const { handleAdminLogin, handleAdminUsageStats } = require('./_lib/sync/adminPortal');
const {
  handleAdminListStudents,
  handleAdminGetStudentProfile,
  handleAdminUpdateStudent,
  handleAdminResetStudentPassword,
  handleAdminRevokeStudentSessions,
} = require('./_lib/sync/adminStudents');
const {
  handleGetReferralInfo,
  handleClaimReferral,
  handleAdminCoupons,
  handleValidateCoupon,
} = require('./_lib/sync/growth');
const {
  handleContentGetQuestions,
  handleContentGetArrowMap,
  handleContentGetOfficialExams,
  handleContentGetPassage,
} = require('./_lib/sync/contentBankActions');

const AUTH_REQUIRED_SECRET_ACTIONS = new Set([
  'register',
  'login',
  'google_auth',
  'complete_google_profile',
  'verify_google_otp',
  'verify_owner',
  'admin_login',
  'admin_usage_stats',
  'admin_list_students',
  'admin_get_student',
  'admin_update_student',
  'admin_reset_student_password',
  'admin_revoke_student_sessions',
  'admin_coupons',
  'request_verification_otp',
  'verify_contact_otp',
  'request_password_reset',
  'reset_password',
  'change_password',
  'get_referral_info',
  'claim_referral',
  'logout_all',
  'delete_account',
  'analytics',
  'update_xp',
  'update_profile',
  'add_friend',
  'get_friends',
]);

const ACTION_HANDLERS = {
  health: handleHealth,
  register: handleRegister,
  login: handleLogin,
  google_auth: handleGoogleAuth,
  complete_google_profile: handleCompleteGoogleProfile,
  verify_google_otp: handleVerifyGoogleOtp,
  verify_owner: handleVerifyOwner,
  admin_login: handleAdminLogin,
  admin_usage_stats: handleAdminUsageStats,
  admin_list_students: handleAdminListStudents,
  admin_get_student: handleAdminGetStudentProfile,
  admin_update_student: handleAdminUpdateStudent,
  admin_reset_student_password: handleAdminResetStudentPassword,
  admin_revoke_student_sessions: handleAdminRevokeStudentSessions,
  admin_coupons: handleAdminCoupons,
  validate_coupon: handleValidateCoupon,
  request_verification_otp: handleRequestVerificationOtp,
  verify_contact_otp: handleVerifyContactOtp,
  request_password_reset: handleRequestPasswordReset,
  reset_password: handleResetPassword,
  change_password: handleChangePassword,
  get_referral_info: handleGetReferralInfo,
  claim_referral: handleClaimReferral,
  logout_all: handleLogoutAll,
  delete_account: handleDeleteAccount,
  update_profile: handleUpdateProfile,
  visitor: handleVisitor,
  heartbeat: handleHeartbeat,
  analytics: handleAnalytics,
  create_room: handleCreateRoom,
  join_room: handleJoinRoom,
  add_friend: handleAddFriend,
  get_friends: handleGetFriends,
  update_xp: handleUpdateXp,
  sync_room: handleSyncRoom,
  content_get_questions: handleContentGetQuestions,
  content_get_arrow_map: handleContentGetArrowMap,
  content_get_official_exams: handleContentGetOfficialExams,
  content_get_passage: handleContentGetPassage,
};

async function handler(req, res) {
  if (!applyCors(req, res, { methods: 'POST, GET, OPTIONS', headers: 'Content-Type, Authorization' })) {
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const action = body.action || req.query?.action;
    const { url: kvUrl } = getKvConfig();
    const sessionSecret = getSessionSecret();

    if (AUTH_REQUIRED_SECRET_ACTIONS.has(action) && !sessionSecret) {
      return res.status(503).json({
        ok: false,
        error: 'الخدمة غير مهيأة أمنيًا بعد (SESSION_SECRET مفقود).',
      });
    }

    const authHeader = String(req.headers?.authorization || '');
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = sessionSecret ? verifyToken(bearerToken, sessionSecret) : null;
    const clientIp = getClientIp(req);

    const actionFn = ACTION_HANDLERS[action];
    if (!actionFn) {
      return res.status(400).json({ ok: false, error: 'Unknown action' });
    }

    return await actionFn({ req, res, body, action, session, sessionSecret, kvUrl, clientIp });
  } catch {
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

handler.__resetMemoryForTests = function __resetMemoryForTests() {
  mem.users = {};
  mem.usersOrder = [];
  mem.visitors = {};
  mem.presence = {};
  mem.rooms = {};
  mem.rateLimits = {};
  mem.coupons = {};
  mem.adminAuditLog = [];
};

handler.__seedLegacyUserForTests = function __seedLegacyUserForTests(userObj) {
  const cleanId = normalizeIdentifier(userObj.identifier);
  mem.users[cleanId] = { ...userObj, identifier: cleanId };
};

handler.__getRawUserForTests = function __getRawUserForTests(identifier) {
  return mem.users[normalizeIdentifier(identifier)] || null;
};

module.exports = handler;
