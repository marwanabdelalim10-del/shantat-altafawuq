// Shared constants, normalization, quota, and segment sanitization helpers for the AI Tutor API.

const RATE_WINDOW_SEC = 15 * 60;
const RATE_MAX = 30;
const LESSON_CACHE_TTL_SEC = 7 * 24 * 60 * 60;
const QA_CACHE_TTL_SEC = 24 * 60 * 60;
const LESSON_SCHEMA_VERSION = 3;

const DAILY_CHAT_LIMIT = 12;
const DAILY_QUOTA_MAP = globalThis.__SHANTAT_DAILY_CHAT_QUOTA__ || new Map();
globalThis.__SHANTAT_DAILY_CHAT_QUOTA__ = DAILY_QUOTA_MAP;

function normalizeArabicQuestion(raw = '') {
  return String(raw || '')
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[؟،؛«»]/g, ' ')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/^(?:لو سمحت|يا مستر|يا أستاذ|يا استاذ|ممكن|عايز اعرف|عايزه اعرف|قولي|اشرحلي|اشرح لي)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 160);
}

function buildQaKey({ gradeId = '', subjectId = '', gradeName = '', subjectName = '', question = '' }) {
  const g = String(gradeId || gradeName || 'general').trim().toLowerCase().slice(0, 40);
  const s = String(subjectId || subjectName || 'subject').trim().toLowerCase().slice(0, 40);
  const q = normalizeArabicQuestion(question);
  return `${g}::${s}::${q}`;
}

function checkDailyChatQuota(actorKey) {
  // Backwards-compatible synchronous helper kept solely for unit tests.
  // Production handler uses distributed Redis `consumeDailyQuota`.
  const day = new Date().toISOString().slice(0, 10);
  const key = `${day}|${String(actorKey || 'anon').slice(0, 80)}`;
  if (DAILY_QUOTA_MAP.size > 2000) {
    for (const k of DAILY_QUOTA_MAP.keys()) {
      if (!k.startsWith(day)) DAILY_QUOTA_MAP.delete(k);
    }
  }
  const used = DAILY_QUOTA_MAP.get(key) || 0;
  if (used >= DAILY_CHAT_LIMIT) {
    return { allowed: false, used, limit: DAILY_CHAT_LIMIT, remaining: 0 };
  }
  const next = used + 1;
  DAILY_QUOTA_MAP.set(key, next);
  return { allowed: true, used: next, limit: DAILY_CHAT_LIMIT, remaining: Math.max(0, DAILY_CHAT_LIMIT - next) };
}

const OFF_TOPIC_RE = /(?:كلمة مرور|باسورد|رقم تليفون|موبايل|واتساب|فيسبوك|اختراق|هكر|سياسة|عنف|انتحار|أغنية|فيلم)/i;

// Strict Subject & Lesson Scope Guard: keeps live tutoring locked to the currently open lesson/subject
const SUBJECT_KEYWORDS = {
  arabic: ['النحو', 'البلاغة', 'الصرف', 'الاستعارة', 'التشبيه', 'الكناية', 'المبتدأ', 'الخبر', 'الممنوع من الصرف', 'إعراب', 'الأدب', 'المسرحية', 'الرواية', 'إرادة التغيير', 'البيروني'],
  physics: ['فيزياء', 'أوم', 'كيرشوف', 'مقاومة', 'تيار كهربي', 'مغناطيسية', 'حث كهرومغناطيسي', 'فوتون', 'بلانك', 'ليزر', 'ترانزستور', 'دايود'],
  chemistry: ['كيمياء', 'ألكانات', 'ألكينات', 'ألكاينات', 'بنزين', 'كحولات', 'إسترات', 'كهربية', 'نيرنست', 'فراداي', 'اتزان كيميائي', 'تأين', 'معايرة'],
  biology: ['أحياء', 'حمض نووي', 'DNA', 'RNA', 'مناعة', 'هرمونات', 'دعامة', 'تكاثر', 'تخليق البروتين'],
  math: ['رياضيات', 'تفاضل', 'تكامل', 'نهايات', 'مصفوفات', 'محددات', 'تفاضلي', 'هندسة فراغية', 'استاتيكا', 'ديناميكا', 'احتمالات', 'ذات الحدين'],
  english: ['إنجليزي', 'english', 'grammar', 'present perfect', 'passive', 'reported speech', 'translation'],
  history: ['تاريخ', 'محمد علي', 'الحملة الفرنسية', 'ثورة 1919', 'ثورة 23 يوليو', 'سعد زغلول', 'حرب أكتوبر'],
  geography: ['جغرافيا', 'جغرافيا سياسية', 'تكتلات اقتصادية', 'أحلاف عسكرية', 'حدود سياسية'],
};

function detectOutOfScopeSubject({ subjectId = '', lessonTitle = '', message = '' }) {
  const activeSubj = String(subjectId || '').trim().toLowerCase();
  const msg = String(message || '').trim().toLowerCase();
  const lessonLow = String(lessonTitle || '').trim().toLowerCase();
  if (!activeSubj || msg.length < 4) return null;

  // Never block questions that explicitly reference the open lesson title
  if (lessonLow && msg.includes(lessonLow)) return null;

  // Special case: Arabic grammar uses "المشتقات" while Math uses "الاشتقاق/مشتقة" — never confuse them!
  for (const [subj, keywords] of Object.entries(SUBJECT_KEYWORDS)) {
    if (subj === activeSubj) continue;
    for (const kw of keywords) {
      const kwLow = kw.toLowerCase();
      if (msg.includes(kwLow)) {
        return { matchedSubject: subj, matchedKeyword: kw };
      }
    }
  }
  return null;
}

const VALID_SCENE_VISUAL_TYPES = new Set([
  'concept_bridge',
  'evidence_chain',
  'rhetoric_map',
  'grammar_tree',
  'exam_compare',
]);

// Purely pedagogical, subject-specific teaching playbooks (100% original curriculum methodology)
const SUBJECT_PLAYBOOKS = {
  arabic:
    'أسلوب تدريس اللغة العربية: ركّز على مفاتيح الإعراب السريعة والبلاغة المبسّطة، اعرض جُملًا تطبيقية مضبوطة بالشكل على السبورة، وفرّق بين القواعد المتشابهة في مقارنة قصيرة مع تنبيه على الجُمل الخادعة في الامتحان.',
  physics:
    'أسلوب تدريس الفيزياء: ابدأ بتشبيه بسيط من الحياة اليومية، ثم اكتب القانون ووحدات القياس بدقة، واحرص في الأمثلة على خطوات ثابتة (المعطيات -> التحويل -> القانون -> التعويض -> الوحدة) مع الإشارة للعلاقات البيانية الطردية والعكسية.',
  chemistry:
    'أسلوب تدريس الكيمياء: اربط التفاعلات والمعادلات كسلسلة منطقية مترابطة، وضّح شروط التفاعل ووزن المعادلة وألوان الرواسب أو الغازات عند وجودها، ونبّه على تريكات التمييز العملي بين المركبات.',
  biology:
    'أسلوب تدريس الأحياء: بسّط العمليات الحيوية بالربط بين التركيب والوظيفة، وركّز على العلاقات الطردية والعكسية والرسومات البيانية وتفاصيل المقارنات الدقيقة في المنهج المصري.',
  science:
    'أسلوب تدريس العلوم: اشرح الظاهرة بمثال يومي ملموس، ولخّص التعريفات والمقارنات في نقاط قصيرة منظمة، وحل المسائل أو المعادلات بخطوات سهلة وواضحة.',
  integrated_science:
    'أسلوب تدريس العلوم المتكاملة: اربط بين الفيزياء والكيمياء والأحياء في الظاهرة الواحدة بمثال من البيئة المصرية، ووضّح الأسباب والنتائج العلمية بدقة وبساطة.',
  math:
    'أسلوب تدريس الرياضيات: تدرّج من الفكرة التأسيسية السهلة إلى فكرة الامتحان، واكتب خطوات الحل مرتبة رقميًا على السبورة، ونبّه بوضوح على أخطاء الإشارات والاختصارات وطرق التحقق السريع في أسئلة الاختيار من متعدد.',
  english:
    'أسلوب تدريس اللغة الإنجليزية: اشرح القاعدة بالمصرية الواضحة، واعرض الصيغة الأساسية (Form) والكلمات الدالة (Keywords)، وميّز بين الكلمات المتشابهة مع مثالين واضحين وتريكة اختيار من متعدد.',
  history:
    'أسلوب تدريس التاريخ: استخدم السرد القصصي الشيق الذي يربط الأحداث ببعضها (الأسباب -> الحدث -> النتائج)، وركّز على المفاتيح التحليلية والاستنتاجية لأسئلة النظام الجديد بدل الحفظ الصم.',
  geography:
    'أسلوب تدريس الجغرافيا: اربط المفاهيم الجغرافية بالخريطة والواقع المعاصر، ووضّح العوامل المؤثرة والنتائج المترتبة، واعطِ الطالب مفاتيح لفظية للتمييز بين الاختيارات المتقاربة.',
  social:
    'أسلوب تدريس الدراسات الاجتماعية: احكِ الأحداث التاريخية بأسلوب قصصي مشوّق واربط الجغرافيا بالخريطة والموقع، مع تلخيص «بم تفسر» و«ما النتائج المترتبة» في نقاط واضحة.',
  philosophy:
    'أسلوب تدريس الفلسفة والمنطق: قرّب الفكرة الفلسفية بموقف حياتي يومي واضح، واعرض مفاتيح التفريق بين المذاهب أو الفلاسفة والحدود المنطقية لحل أسئلة المواقف في النظام الجديد.',
  psychology:
    'أسلوب تدريس علم النفس والاجتماع: اربط كل نظرية أو ظاهرة بمثال واقعي يعيشه الطالب، ووضّح الفروق الدقيقة بين المفاهيم المتقاربة بمفاتيح لفظية مباشرة.',
  ict:
    'أسلوب تدريس تكنولوجيا المعلومات: اشرح المفهوم التقني بمثال يومي من الموبايل والإنترنت، وركّز على الاستخدام العملي الآمن والخطوات المرتبة.',
};

function getSubjectPlaybook(subjectId = '') {
  const key = String(subjectId || '').trim().toLowerCase();
  return SUBJECT_PLAYBOOKS[key] || SUBJECT_PLAYBOOKS.science;
}

const { normalizeTutorMode } = require('./personas');

function buildLessonKey({
  gradeId = '',
  subjectId = '',
  gradeName = '',
  subjectName = '',
  lessonTitle = '',
  prefix = '',
  tutorMode = 'calm',
}) {
  const norm = (s) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .slice(0, 80);
  const g = norm(gradeId || gradeName || 'general');
  const s = norm(subjectId || subjectName || 'subject');
  const l = norm(lessonTitle || 'lesson');
  const base = prefix ? `${prefix}::${g}::${s}::${l}` : `${g}::${s}::${l}`;
  const mode = normalizeTutorMode(tutorMode);
  return mode === 'calm' ? base : `${base}::mode_${mode}`;
}

function cleanSpeechText(text = '') {
  return String(text || '')
    .replace(/[*#_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const VALID_BLOCK_TYPES = new Set(['hook', 'concept', 'formula', 'example', 'trap', 'summary']);
const VALID_TIERS = new Set(['basic', 'medium', 'advanced']);

function sanitizeCheckpoint(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const prompt = cleanSpeechText(raw.prompt || '').slice(0, 180);
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((o) => String(o || '').trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 3);
  const correctIndex = Number.isInteger(raw.correctIndex) ? raw.correctIndex : Number(raw.correctIndex);
  if (!prompt || options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
    return null;
  }
  const out = { prompt, options, correctIndex };
  const feedbackRight = cleanSpeechText(raw.feedbackRight || '').slice(0, 160);
  const feedbackWrong = cleanSpeechText(raw.feedbackWrong || '').slice(0, 160);
  if (feedbackRight) out.feedbackRight = feedbackRight;
  if (feedbackWrong) out.feedbackWrong = feedbackWrong;
  return out;
}

function sanitizeSegments(raw) {
  if (!Array.isArray(raw)) return null;
  const defaultTypes = ['hook', 'concept', 'formula', 'example', 'trap'];
  const defaultTiers = ['basic', 'basic', 'medium', 'advanced', 'advanced'];
  // Open-ended scholarly depth: allow up to 16 rich scenes and 12 points per scene (zero artificial truncation!)
  const cleaned = raw
    .slice(0, 16)
    .map((seg, i) => {
      const title = String(seg?.title || `فقرة ${i + 1}`).trim().slice(0, 180);
      const boardTitle = String(seg?.boardTitle || title).trim().slice(0, 180);
      const rawType = String(seg?.blockType || defaultTypes[i] || 'concept').trim().toLowerCase();
      const blockType = VALID_BLOCK_TYPES.has(rawType) ? rawType : defaultTypes[i % defaultTypes.length] || 'concept';
      const rawTier = String(seg?.difficultyTier || defaultTiers[i] || 'medium').trim().toLowerCase();
      const difficultyTier = VALID_TIERS.has(rawTier) ? rawTier : defaultTiers[i % defaultTiers.length] || 'medium';
      const boardPoints = (Array.isArray(seg?.boardPoints) ? seg.boardPoints : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 12);
      const beatExplanations = (Array.isArray(seg?.beatExplanations) ? seg.beatExplanations : [])
        .map((b) => cleanSpeechText(b || ''))
        .filter(Boolean)
        .slice(0, 12);
      const speechText = cleanSpeechText(seg?.speechText || '');
      const trapWrong = seg?.trapWrong ? String(seg.trapWrong).trim().slice(0, 420) : '';
      const trapRight = seg?.trapRight ? String(seg.trapRight).trim().slice(0, 420) : '';
      const examKeywords = (Array.isArray(seg?.examKeywords) ? seg.examKeywords : [])
        .map((kw) => ({
          clue: String(kw?.clue || '').trim().slice(0, 180),
          action: String(kw?.action || '').trim().slice(0, 260),
        }))
        .filter((kw) => kw.clue && kw.action)
        .slice(0, 8);
      const checkpoint = sanitizeCheckpoint(seg?.checkpoint);
      if (!speechText || boardPoints.length === 0) return null;
      const out = { title, blockType, difficultyTier, boardTitle, boardPoints, speechText };
      if (beatExplanations.length > 0) {
        out.beatExplanations = beatExplanations;
      }
      if (trapWrong && trapRight) {
        out.trapWrong = trapWrong;
        out.trapRight = trapRight;
      }
      if (examKeywords.length > 0) {
        out.examKeywords = examKeywords;
      }
      if (checkpoint) {
        out.checkpoint = checkpoint;
      }
      if (seg?.sceneVisual && typeof seg.sceneVisual === 'object' && seg.sceneVisual.type) {
        const svType = String(seg.sceneVisual.type).trim().toLowerCase();
        if (VALID_SCENE_VISUAL_TYPES.has(svType)) {
          out.sceneVisual = seg.sceneVisual;
        }
      }
      if (seg?.smartInsight && typeof seg.smartInsight === 'object') {
        out.smartInsight = seg.smartInsight;
      } else if (typeof seg?.smartInsight === 'string' && seg.smartInsight.trim()) {
        out.smartInsight = seg.smartInsight.trim().slice(0, 500);
      }
      if (seg?.boardInteraction && typeof seg.boardInteraction === 'object') {
        out.boardInteraction = seg.boardInteraction;
      }
      if (seg?.realLifeAnalogy && typeof seg.realLifeAnalogy === 'object') {
        out.realLifeAnalogy = seg.realLifeAnalogy;
      }
      return out;
    })
    .filter(Boolean);
  return cleaned.length >= 3 ? cleaned : null;
}

module.exports = {
  RATE_WINDOW_SEC,
  RATE_MAX,
  LESSON_CACHE_TTL_SEC,
  QA_CACHE_TTL_SEC,
  LESSON_SCHEMA_VERSION,
  DAILY_CHAT_LIMIT,
  OFF_TOPIC_RE,
  SUBJECT_PLAYBOOKS,
  SUBJECT_KEYWORDS,
  VALID_SCENE_VISUAL_TYPES,
  normalizeArabicQuestion,
  buildQaKey,
  checkDailyChatQuota,
  getSubjectPlaybook,
  buildLessonKey,
  cleanSpeechText,
  sanitizeCheckpoint,
  sanitizeSegments,
  detectOutOfScopeSubject,
};
