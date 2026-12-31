// Central Feature Flags — risky or upcoming features MUST default to false
const FEATURE_FLAGS = {
  COMMUNITY_FORUM: false,     // Phase 7
  PUBLIC_TEACHER_PAGE: false, // Phase 6
  AI_QUESTION_HELPER: false,  // Phase 6
  ENABLE_PREP_STAGE: false,   // Launch V1 focuses on Secondary (1/2/3) + Baccalaureate only
  ENABLE_TEACHER_FLOW: false, // Launch V1 focuses on Students only
  ENABLE_LEGACY_EXTRAS: false, // Hides wheel/story/boss clutter for calm V1 launch
  ENABLE_PHONE_OTP: false,    // Ready for future SMS provider subscription (Email OTP active in V1)
  ENABLE_SUBSCRIPTION_PLANS: false, // Hidden until final EGP prices are locked — flip to true to restore instantly
};

module.exports = {
  FEATURE_FLAGS,
};
