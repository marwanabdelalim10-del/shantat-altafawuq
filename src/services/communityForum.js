// Phase 7 — Safe Community Forum Engine (Feature-Flagged OFF by default)
// Minors' safety:
//   * Blocks phone numbers (Arabic/English digits), emails, social handles/links, and private-lesson ads.
//   * Zero DMs between teachers and students.
//   * Image size/type validation + requires moderation approval before display.
//   * Trust levels: verified teachers auto-publish; new/unverified teachers pending review.
//   * Auto-hide after AUTO_HIDE_REPORT_THRESHOLD reports.

const { FEATURE_FLAGS } = require('../config/featureFlags');

const AUTO_HIDE_REPORT_THRESHOLD = 3;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const HELPFUL_STUDENT_ANSWER_XP = 25;

function normalizeArabicDigits(str = '') {
  return String(str)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function screenForumContent(rawText) {
  const text = normalizeArabicDigits(String(rawText || '').trim());
  if (text.length < 5) {
    return { allowed: false, reason: 'المحتوى قصير جدًا (5 أحرف على الأقل).' };
  }
  // Block phone numbers (Egyptian 01x or any 10+ digit sequence with optional spaces/dashes)
  const digitsOnly = text.replace(/[\s\-().+]/g, '');
  if (/01[0125]\d{8}/.test(digitsOnly) || /\d{10,}/.test(digitsOnly)) {
    return { allowed: false, reason: 'ممنوع مشاركة أرقام الهواتف لحماية خصوصية الطلاب.' };
  }
  // Block emails
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) {
    return { allowed: false, reason: 'ممنوع مشاركة البريد الإلكتروني داخل المنتدى.' };
  }
  // Block social handles & external messaging links
  if (/(^|\s)@[a-zA-Z0-9_.-]{3,}|(wa\.me|t\.me|whatsapp|facebook\.com|instagram\.com|tiktok\.com|telegram\.me)/i.test(text)) {
    return { allowed: false, reason: 'ممنوع مشاركة حسابات التواصل الاجتماعي أو روابط خارجية.' };
  }
  // Block private-lesson advertising
  if (/(دروس\s*خصوصية|للحجز\s*تواصل|احجز\s*الآن|واتساب\s*للحجز|سعر\s*الحصة|مجموعات\s*خاصة\s*بأجر)/i.test(text)) {
    return { allowed: false, reason: 'ممنوع الإعلان عن الدروس الخصوصية داخل المنتدى.' };
  }
  return { allowed: true, reason: null };
}

function validateForumImage(imageMeta) {
  if (!imageMeta) return { ok: true };
  if (!ALLOWED_IMAGE_MIME.has(imageMeta.mimeType)) {
    return { ok: false, reason: 'نوع الصورة غير مدعوم (يُسمح فقط بـ JPG, PNG, WebP).' };
  }
  if (Number(imageMeta.sizeBytes || 0) > MAX_IMAGE_BYTES) {
    return { ok: false, reason: 'حجم الصورة يتجاوز الحد الأقصى (2 ميجابايت).' };
  }
  return { ok: true };
}

function createForumPost({ author, grade, subject, lesson, body, imageMeta = null, bypassFlagForTest = false }) {
  if (!FEATURE_FLAGS.COMMUNITY_FORUM && !bypassFlagForTest) {
    return { ok: false, error: 'المنتدى غير مفعّل حاليًا.' };
  }
  const screened = screenForumContent(body);
  if (!screened.allowed) return { ok: false, error: screened.reason };

  const imgCheck = validateForumImage(imageMeta);
  if (!imgCheck.ok) return { ok: false, error: imgCheck.reason };

  return {
    ok: true,
    post: {
      id: `fp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorId: author.id,
      authorNickname: author.nickname || (author.name || 'طالب').split(' ')[0],
      authorAvatar: author.avatarType || 'science',
      grade,
      subject,
      lesson: lesson || null,
      body: String(body).trim(),
      imageUrl: imageMeta?.url || null,
      imageApproved: false, // Always requires moderation review before display
      status: 'visible',
      reports: [],
      reportCount: 0,
      answers: [],
      createdAt: new Date().toISOString(),
    },
  };
}

function createForumAnswer({ post, author, body, bypassFlagForTest = false }) {
  if (!FEATURE_FLAGS.COMMUNITY_FORUM && !bypassFlagForTest) {
    return { ok: false, error: 'المنتدى غير مفعّل حاليًا.' };
  }
  const screened = screenForumContent(body);
  if (!screened.allowed) return { ok: false, error: screened.reason };

  // Trust levels: unverified teacher answers require moderation; verified teachers & students auto-publish
  const isUnverifiedTeacher = author.role === 'teacher' && !author.teacherVerified;
  const status = isUnverifiedTeacher ? 'pending' : 'visible';

  const answer = {
    id: `fa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    postId: post.id,
    authorId: author.id,
    authorNickname: author.nickname || (author.name || 'مشارك').split(' ')[0],
    authorRole: author.role || 'student',
    authorVerifiedTeacher: Boolean(author.role === 'teacher' && author.teacherVerified),
    body: String(body).trim(),
    votes: 0,
    isBest: false,
    status,
    reports: [],
    reportCount: 0,
    createdAt: new Date().toISOString(),
  };

  return {
    ok: true,
    answer,
    rewardXp: author.role === 'student' ? HELPFUL_STUDENT_ANSWER_XP : 0,
  };
}

function reportForumItem(item, reporterId) {
  const reports = Array.isArray(item.reports) ? [...item.reports] : [];
  if (!reports.includes(reporterId)) {
    reports.push(reporterId);
  }
  const reportCount = reports.length;
  const status = reportCount >= AUTO_HIDE_REPORT_THRESHOLD ? 'hidden' : item.status;
  return {
    ...item,
    reports,
    reportCount,
    status,
    autoHidden: status === 'hidden',
  };
}

function convertAnswerToPracticeQuestion(post, answer) {
  return {
    id: `pq_${Date.now()}`,
    type: 'textbook',
    grade: post.grade,
    subject: post.subject,
    lesson: post.lesson || 'أسئلة المجتمع',
    question: post.body,
    hint: answer.body,
    source: 'community_best_answer',
    moderationStatus: 'pending',
  };
}

module.exports = {
  AUTO_HIDE_REPORT_THRESHOLD,
  MAX_IMAGE_BYTES,
  HELPFUL_STUDENT_ANSWER_XP,
  screenForumContent,
  validateForumImage,
  createForumPost,
  createForumAnswer,
  reportForumItem,
  convertAnswerToPracticeQuestion,
};
