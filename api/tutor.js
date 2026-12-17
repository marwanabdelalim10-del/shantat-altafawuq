// AI Weekly Lesson Tutor API for Shantat Al-Tafawuq (Canonical Pedagogical Engine v3)
// - Privacy-first (Minors Law 151/2020): zero PII sent to AI; only grade, subject, lesson, and study question.
// - 100% Original Shantat Al-Tafawuq Identity: zero references to external teachers, channels, or third-party brands.
// - Canonical "Generate Once -> Serve Forever" Architecture in Supabase `public.tutor_lessons`:
//     * Full Lesson Mode (`lesson_intro`): 5 pedagogical segments covering Basic -> Medium -> Advanced tiers,
//       New-System Exam Keywords (`examKeywords`), worked examples, and Exam Traps (`trapWrong` -> `trapRight`).
//     * Monthly / Unit Review Mode (`unit_review`): 4-part comprehensive unit revision cached permanently.
//     * Admin Content Studio (`admin_list`, `admin_save`, `admin_delete`): HMAC-verified Owner-only curation.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const { lookupArabicGuide, formatGuideForPrompt } = require('./_lib/curriculumGuides/arabic');

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 30;
const tutorRateMap = globalThis.__SHANTAT_TUTOR_RL__ || {};
globalThis.__SHANTAT_TUTOR_RL__ = tutorRateMap;

const LESSON_MEM_CACHE = globalThis.__SHANTAT_LESSON_CACHE__ || new Map();
globalThis.__SHANTAT_LESSON_CACHE__ = LESSON_MEM_CACHE;
const MAX_MEM_LESSONS = 100;
const LESSON_SCHEMA_VERSION = 3;

const DAILY_CHAT_LIMIT = 12;
const DAILY_QUOTA_MAP = globalThis.__SHANTAT_DAILY_CHAT_QUOTA__ || new Map();
globalThis.__SHANTAT_DAILY_CHAT_QUOTA__ = DAILY_QUOTA_MAP;

const QA_MEM_CACHE = globalThis.__SHANTAT_QA_CACHE__ || new Map();
globalThis.__SHANTAT_QA_CACHE__ = QA_MEM_CACHE;
const MAX_MEM_QA = 200;

const PII_CHECK_RE = /(?:\+?\d[\d\s\-()]{8,}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i;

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

function peekDailyChatQuota(actorKey) {
  const day = new Date().toISOString().slice(0, 10);
  const key = `${day}|${String(actorKey || 'anon').slice(0, 80)}`;
  const used = DAILY_QUOTA_MAP.get(key) || 0;
  return {
    allowed: used < DAILY_CHAT_LIMIT,
    used,
    limit: DAILY_CHAT_LIMIT,
    remaining: Math.max(0, DAILY_CHAT_LIMIT - used),
  };
}

function checkDailyChatQuota(actorKey) {
  const day = new Date().toISOString().slice(0, 10);
  const key = `${day}|${String(actorKey || 'anon').slice(0, 80)}`;
  // Prune stale days if map grows large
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

function checkTutorRate(ip) {
  const now = Date.now();
  const key = String(ip || 'unknown').slice(0, 64);
  const entry = tutorRateMap[key];
  if (!entry || now > entry.resetAt) {
    tutorRateMap[key] = { count: 1, resetAt: now + RATE_WINDOW_MS };
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_MAX;
}

function buildLessonKey({
  gradeId = '',
  subjectId = '',
  gradeName = '',
  subjectName = '',
  lessonTitle = '',
  prefix = '',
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
  return prefix ? `${prefix}::${g}::${s}::${l}` : `${g}::${s}::${l}`;
}

function cleanSpeechText(text = '') {
  return String(text || '')
    .replace(/[*#_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function verifyOwnerRequest(req) {
  const secret = String(process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) return null;
  const auth = String(req?.headers?.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.id || data.adm !== true) return null;
    if (Date.now() - (data.iat || 0) > 30 * 24 * 3600 * 1000) return null;
    const owners = String(process.env.OWNER_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (owners.length && !owners.includes(String(data.id).trim().toLowerCase())) return null;
    return data;
  } catch {
    return null;
  }
}

function getSupabaseHeaders(extra = {}) {
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    ...extra,
  };
  if (key && !key.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchCachedLessonFromSupabase(lessonKey) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `${baseUrl}/rest/v1/tutor_lessons?lesson_key=eq.${encodeURIComponent(lessonKey)}&select=lesson_key,version,engine,segments&limit=1`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getSupabaseHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (
      row &&
      Number(row.version || 1) >= LESSON_SCHEMA_VERSION &&
      Array.isArray(row.segments) &&
      row.segments.length >= 3
    ) {
      return row;
    }
  } catch {
    // Non-blocking fallback
  }
  return null;
}

async function saveCanonicalLessonToSupabase({
  lessonKey,
  gradeId,
  subjectId,
  unitTitle,
  lessonTitle,
  engine,
  segments,
}) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${baseUrl}/rest/v1/tutor_lessons?on_conflict=lesson_key`, {
      method: 'POST',
      headers: getSupabaseHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        lesson_key: lessonKey,
        grade_id: String(gradeId || 'general').slice(0, 60),
        subject_id: String(subjectId || 'subject').slice(0, 60),
        unit_title: String(unitTitle || '').slice(0, 120),
        lesson_title: String(lessonTitle || '').slice(0, 120),
        version: LESSON_SCHEMA_VERSION,
        engine: String(engine || 'gemini-master-v3').slice(0, 60),
        segments,
        updated_at: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function listLessonsFromSupabase(limit = 60) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const url = `${baseUrl}/rest/v1/tutor_lessons?select=lesson_key,grade_id,subject_id,unit_title,lesson_title,version,engine,segments,updated_at&order=updated_at.desc&limit=${Math.min(100, Number(limit) || 60)}`;
    const res = await fetch(url, { method: 'GET', headers: getSupabaseHeaders(), signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function deleteLessonFromSupabase(lessonKey) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key || !lessonKey) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `${baseUrl}/rest/v1/tutor_lessons?lesson_key=eq.${encodeURIComponent(lessonKey)}`;
    const res = await fetch(url, { method: 'DELETE', headers: getSupabaseHeaders(), signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function findCachedQaInSupabase({ qaKey, gradeId, subjectId, lessonTitle, normalizedQ }) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return null;

  try {
    // 1) Exact qa_key lookup
    const c1 = new AbortController();
    const t1 = setTimeout(() => c1.abort(), 4000);
    const exactUrl = `${baseUrl}/rest/v1/tutor_qa_bank?qa_key=eq.${encodeURIComponent(qaKey)}&verified_status=neq.hidden&select=id,qa_key,question_text,answer_text,ask_count,verified_status&limit=1`;
    const r1 = await fetch(exactUrl, { method: 'GET', headers: getSupabaseHeaders(), signal: c1.signal });
    clearTimeout(t1);
    if (r1.ok) {
      const rows = await r1.json();
      if (Array.isArray(rows) && rows[0]?.answer_text) return rows[0];
    }

    // 2) Fuzzy overlap lookup within the same grade + subject + lesson (>= 80% token similarity)
    const qTokens = normalizedQ.split(' ').filter((w) => w.length >= 2);
    if (qTokens.length >= 3 && gradeId && subjectId) {
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 4000);
      const listUrl = `${baseUrl}/rest/v1/tutor_qa_bank?grade_id=eq.${encodeURIComponent(gradeId)}&subject_id=eq.${encodeURIComponent(subjectId)}&lesson_title=eq.${encodeURIComponent(lessonTitle)}&verified_status=neq.hidden&select=id,qa_key,question_text,answer_text,ask_count,verified_status&order=ask_count.desc&limit=25`;
      const r2 = await fetch(listUrl, { method: 'GET', headers: getSupabaseHeaders(), signal: c2.signal });
      clearTimeout(t2);
      if (r2.ok) {
        const rows = await r2.json();
        const qSet = new Set(qTokens);
        for (const row of Array.isArray(rows) ? rows : []) {
          const candTokens = normalizeArabicQuestion(row.question_text).split(' ').filter((w) => w.length >= 2);
          if (candTokens.length < 2) continue;
          const candSet = new Set(candTokens);
          let inter = 0;
          for (const tok of qSet) {
            if (candSet.has(tok)) inter += 1;
          }
          const union = new Set([...qSet, ...candSet]).size;
          if (union > 0 && inter / union >= 0.78) {
            return row;
          }
        }
      }
    }
  } catch {
    // Non-blocking
  }
  return null;
}

async function incrementQaAskCount(row) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key || !row?.id) return;
  try {
    await fetch(`${baseUrl}/rest/v1/tutor_qa_bank?id=eq.${encodeURIComponent(row.id)}`, {
      method: 'PATCH',
      headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({
        ask_count: Number(row.ask_count || 1) + 1,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Non-blocking
  }
}

async function saveQaToSupabase({ qaKey, gradeId, subjectId, lessonTitle, questionText, answerText, engine }) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return false;
  if (PII_CHECK_RE.test(questionText) || PII_CHECK_RE.test(answerText)) return false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${baseUrl}/rest/v1/tutor_qa_bank?on_conflict=qa_key`, {
      method: 'POST',
      headers: getSupabaseHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        qa_key: qaKey,
        grade_id: String(gradeId || 'general').slice(0, 60),
        subject_id: String(subjectId || 'subject').slice(0, 60),
        lesson_title: String(lessonTitle || '').slice(0, 120),
        question_text: String(questionText || '').trim().slice(0, 400),
        answer_text: String(answerText || '').trim().slice(0, 1200),
        verified_status: 'auto_verified',
        publish_to_forum: true,
        ask_count: 1,
        engine: String(engine || 'gemini-verified').slice(0, 60),
        updated_at: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function listForumQaFromSupabase({ gradeId, subjectId, lessonTitle, limit = 12 }) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return [];
  try {
    const filters = ['verified_status=neq.hidden', 'publish_to_forum=eq.true'];
    if (gradeId) filters.push(`grade_id=eq.${encodeURIComponent(gradeId)}`);
    if (subjectId) filters.push(`subject_id=eq.${encodeURIComponent(subjectId)}`);
    if (lessonTitle) filters.push(`lesson_title=eq.${encodeURIComponent(lessonTitle)}`);
    const url = `${baseUrl}/rest/v1/tutor_qa_bank?${filters.join('&')}&select=id,question_text,answer_text,lesson_title,ask_count,verified_status&order=ask_count.desc,updated_at.desc&limit=${Math.min(30, Number(limit) || 12)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { method: 'GET', headers: getSupabaseHeaders(), signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

const VALID_BLOCK_TYPES = new Set(['hook', 'concept', 'formula', 'example', 'trap', 'summary']);
const VALID_TIERS = new Set(['basic', 'medium', 'advanced']);

function sanitizeSegments(raw) {
  if (!Array.isArray(raw)) return null;
  const defaultTypes = ['hook', 'concept', 'formula', 'example', 'trap'];
  const defaultTiers = ['basic', 'basic', 'medium', 'advanced', 'advanced'];
  const cleaned = raw
    .slice(0, 6)
    .map((seg, i) => {
      const title = String(seg?.title || `فقرة ${i + 1}`).trim().slice(0, 120);
      const boardTitle = String(seg?.boardTitle || title).trim().slice(0, 120);
      const rawType = String(seg?.blockType || defaultTypes[i] || 'concept').trim().toLowerCase();
      const blockType = VALID_BLOCK_TYPES.has(rawType) ? rawType : defaultTypes[i] || 'concept';
      const rawTier = String(seg?.difficultyTier || defaultTiers[i] || 'medium').trim().toLowerCase();
      const difficultyTier = VALID_TIERS.has(rawTier) ? rawTier : defaultTiers[i] || 'medium';
      const boardPoints = (Array.isArray(seg?.boardPoints) ? seg.boardPoints : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 6);
      const beatExplanations = (Array.isArray(seg?.beatExplanations) ? seg.beatExplanations : [])
        .map((b) => cleanSpeechText(b || ''))
        .filter(Boolean)
        .slice(0, 6);
      const speechText = cleanSpeechText(seg?.speechText || '');
      const trapWrong = seg?.trapWrong ? String(seg.trapWrong).trim().slice(0, 200) : '';
      const trapRight = seg?.trapRight ? String(seg.trapRight).trim().slice(0, 200) : '';
      const examKeywords = (Array.isArray(seg?.examKeywords) ? seg.examKeywords : [])
        .map((kw) => ({
          clue: String(kw?.clue || '').trim().slice(0, 100),
          action: String(kw?.action || '').trim().slice(0, 140),
        }))
        .filter((kw) => kw.clue && kw.action)
        .slice(0, 3);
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
      return out;
    })
    .filter(Boolean);
  return cleaned.length >= 3 ? cleaned : null;
}

async function callGeminiJson(prompt) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { segments: null, status: 'no_key' };

  const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        statuses.push(`${model}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const rawText = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();
      if (!rawText) {
        statuses.push(`${model}:empty`);
        continue;
      }
      const jsonStr = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(jsonStr);
      const validSegments = sanitizeSegments(parsed?.segments);
      if (validSegments) {
        return { segments: validSegments, model, status: 'ok' };
      }
      statuses.push(`${model}:invalid_schema`);
    } catch (e) {
      statuses.push(`${model}:${e?.name || 'err'}`);
    }
  }
  return { segments: null, status: statuses.join(',') || 'error' };
}

async function generateMasterLessonWithGemini({
  gradeId,
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
  styleVariant = 'standard',
}) {
  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, unitTitle }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';
  const isSimple = styleVariant === 'simple';

  const prompt = [
    `أنت «سَند AI» في «شنطة التفوق»، المعلّم المصري المبدع الذي يحوّل أصعب درس لأبسط وأمتع حكاية في الدنيا دون أي تعقيد، مع دقة علمية 100% للمنهج المصري.`,
    `المطلوب: إعداد حصة شرح كاملة وموحّدة ومبسّطة جدًا وبروح مرحة شبابية لدرس «${lessonTitle}» في مادة «${subjectName}» للصف «${gradeName}»${unitTitle ? ` (الوحدة: ${unitTitle})` : ''} وفق المنهج المصري الرسمي.`,
    isSimple
      ? 'الأسلوب المطلوب (نسخة مبسّطة جدًا بروح مرحة): الطالب يريد شرحًا أسهل وأخف دمًا بمراحل — استخدم تشبيهات مضحكة ولذيذة من حياتنا اليومية في مصر (زي الموبايل والمواصلات واللعب)، وتجنّب أي مصطلحات مكلكعة!'
      : 'الشخصية والأسلوب (إلزامي في كل فقرة): بسّط المعلومة لأقصى درجة كأنك بتحكي لصاحبك على القهوة بأسلوب مصري مرح وخفيف الظل، وابدأ كل فكرة بتشبيه يومي يخلّي الطالب يبتسم ويفهم المعلومة من أول ثانية بدون حفظ أو ملل!',
    getSubjectPlaybook(subjectId),
    guideText,
    factsText ? `نقاط وأسئلة حقيقية من منهج هذا الدرس للاستناد إليها:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON، على الشكل التالي بالضبط:',
    '{"segments":[{"title":"...","blockType":"hook|concept|formula|example|trap","difficultyTier":"basic|medium|advanced","boardTitle":"...","boardPoints":["...","..."],"beatExplanations":["شرح تفصيلي مصري للنقطة 1 أثناء كتابتها","شرح تفصيلي مصري للنقطة 2 أثناء كتابتها"],"speechText":"...","examKeywords":[{"clue":"...","action":"..."}],"trapWrong":"(للفقرة 5)","trapRight":"(للفقرة 5)"}]}',
    '',
    'خطة الحصة التربوية الإلزامية (5 فقرات تغطي المستويات الثلاثة: أساسي -> متوسط -> مستويات عليا):',
    '1. الفقرة 1 (blockType:"hook", difficultyTier:"basic"): الخطّاف وخريطة الدرس — ابدأ بسؤال حياتي مشوّق يزيل رهبة الدرس ويطمئن الطالب نفسيًا، ثم خريطة من 3 أفكار تلخص الدرس كله.',
    '2. الفقرة 2 (blockType:"concept", difficultyTier:"basic"): المستوى الأساسي (التأسيس) — اشرح الفكرة الأولى بتشبيه مصري سهل + مثال تأسيسي محلول فورًا على السبورة لبناء الثقة.',
    '3. الفقرة 3 (blockType:"formula", difficultyTier:"medium"): المستوى المتوسط — القوانين/القواعد الدقيقة والمقارنات المهمة + مثال امتحاني متوسط + أضف 2 من examKeywords (لو شفت في السؤال كذا -> فكّر فورًا في كذا).',
    '4. الفقرة 4 (blockType:"example", difficultyTier:"advanced"): مستوى التميّز (المستويات العليا) — سؤال نظام جديد قوي محلول خطوة بخطوة بطريقة «إزاي دماغك تفكّر بصوت عالٍ» عشان الطالب يقفل الدرجة النهائية.',
    '5. الفقرة 5 (blockType:"trap", difficultyTier:"advanced"): أفخاخ الامتحان والزيتونة الذهبية في 60 ثانية — عبّئ trapWrong (الغلط الشائع) و trapRight (الصح) + 3 نقاط ذهبية للزيتونة.',
    '',
    'معايير الجودة اللغوية والنفسية والعلمية الصارمة:',
    '- الوضوح أولاً بدون اختصار مُخل: اشرح الفكرة كاملة كأن الطالب يسمعها لأول مرة في حياته بأبسط كلمات ممكنة يفهمها فورًا، ولا تختصر على حساب المعنى أبدًا!',
    '- تدرّج الأمثلة (سهل ← متوسط ← صعب): عند شرح فكرة المثال وطريقة التفكير استعمل أسلوبًا بسيطًا جدًا ومرحًا وتشبيهًا حياتيًا يثبّت الفكرة، لكن عند كتابة الإجابة النهائية والناتج التزم 100% بصياغة ووحدات ونموذج إجابة الامتحان الرسمي.',
    '- اكسر الملل بسؤال خفيف مرح داخل الشرح (مثل: تفتكر لو حصل كذا الناتج يزيد ولا يقل؟) ثم وضّح الإجابة ببساطة.',
    '- boardPoints: من 4 إلى 5 نقاط علمية دسمة ومرتبة على هيئة تخطيط بصري (تعريف + قانون + وحدات + خطوات مسألة بالأرقام الصحيحة + الإجابة النموذجية للامتحان).',
    '- beatExplanations: مصفوفة بنفس عدد عناصر boardPoints بالضبط؛ كل عنصر يشرح بالتفصيل بالعامية المصرية المبسّطة والمرحة (40 إلى 65 كلمة) ما يُكتب في النقطة المقابلة له على السبورة، بتشبيه يومي لطيف وضحكة خفيفة تفك التوتر، مع تفسير «ليه» و«إزاي» بدقة 100%.',
    '- speechText: شرح صوتي مبسّط جدًا، شيّق ومرح بالعامية المصرية المحبّبة لطلاب الثانوي (95 إلى 145 كلمة لكل فقرة) بدون أي رموز مثل * أو # أو _ لتكون القراءة الصوتية سلسة 100%.',
    '- لهجة دافئة تخفض قلق الامتحان وتبني ثقة الطالب دون أي إحباط أو تقليل.',
    '- ممنوع تمامًا ذكر أسماء أي مدرسين حقيقيين أو قنوات أو منصات خارجية.',
  ]
    .filter(Boolean)
    .join('\n');

  return callGeminiJson(prompt);
}

async function generateUnitReviewWithGemini({
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
}) {
  const scopeTitle = unitTitle || lessonTitle;
  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');

  const prompt = [
    `أنت «معلّم شنطة التفوق»، كبير معدّي المراجعات الشهرية وليلة الامتحان للمنهج المصري.`,
    `المطلوب: إعداد حصة «المراجعة الشهرية ومراجعة الوحدة» لـ «${scopeTitle}» في مادة «${subjectName}» للصف «${gradeName}».`,
    getSubjectPlaybook(subjectId),
    factsText ? `أهم أسئلة ونقاط الوحدة:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON:',
    '{"segments":[{"title":"...","blockType":"hook|formula|example|trap","difficultyTier":"basic|medium|advanced","boardTitle":"...","boardPoints":["...","..."],"speechText":"...","examKeywords":[{"clue":"...","action":"..."}],"trapWrong":"(للفقرة 4)","trapRight":"(للفقرة 4)"}]}',
    '',
    'خطة المراجعة الشهرية (4 فقرات مركّزة وقوية جدًا):',
    '1. الفقرة 1 (blockType:"hook", difficultyTier:"basic"): خريطة الوحدة الكاملة — كيف ترتبط دروس الوحدة ببعضها في ورقة الامتحان.',
    '2. الفقرة 2 (blockType:"formula", difficultyTier:"medium"): موسوعة قوانين وقواعد ومقارنات الوحدة + 3 مفاتيح ذهبية في examKeywords للتمييز السريع.',
    '3. الفقرة 3 (blockType:"example", difficultyTier:"advanced"): أقوى 3 أفكار امتحانات شهرية متدرجة (أساسي -> متوسط -> مستويات عليا) مع طريقة الحل الذكي.',
    '4. الفقرة 4 (blockType:"trap", difficultyTier:"advanced"): أخطر فخاخ امتحان الشهر (trapWrong و trapRight) + الزيتونة النهائية للوحدة في دقيقة.',
    '',
    'الشروط: دقة علمية ولغوية 100%، speechText بالعامية المصرية المشجعة بدون رموز ماركداون (* أو #)، وصفر ذكر لأي مدرسين أو منصات خارجية.',
  ]
    .filter(Boolean)
    .join('\n');

  return callGeminiJson(prompt);
}

function buildPilotSegments({ gradeId, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [];
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, unitTitle }) : null;
  if (guide && Array.isArray(guide.rules) && guide.rules.length >= 2) {
    const trap0 = Array.isArray(guide.traps) && guide.traps[0] ? guide.traps[0] : null;
    return [
      {
        title: `1. خريطة الدرس: ${guide.title}`,
        blockType: 'hook',
        difficultyTier: 'basic',
        boardTitle: guide.title,
        boardPoints: guide.rules.slice(0, 3),
        speechText: `أهلاً بك في درس ${guide.title}. القواعد الأساسية على السبورة تلخّص لك الدرس كله بوضوح ودقة طبقًا للمنهج المصري المعتمد.`,
      },
      {
        title: '2. الضوابط والأمثلة التطبيقية',
        blockType: 'concept',
        difficultyTier: 'medium',
        boardTitle: `أمثلة مضبوطة — ${guide.title}`,
        boardPoints: [
          ...(guide.rules.slice(2, 4)),
          ...(Array.isArray(guide.examples) ? guide.examples.slice(0, 3) : []),
        ].filter(Boolean),
        speechText: `خلينا نطبّق القواعد فورًا على أمثلة امتحانات حقيقية عشان تثبت القاعدة في دماغك بدون حفظ.`,
      },
      {
        title: '3. تطبيق سؤال امتحان',
        blockType: 'example',
        difficultyTier: 'advanced',
        boardTitle: 'تطبيق عملي على النظام الحديث',
        boardPoints: facts[0]
          ? [
              `السؤال: ${facts[0].question}`,
              `التحليل: ${facts[0].hint || guide.rules[0]}`,
              `الإجابة الصحيحة: ${facts[0].answer || ''}`,
            ].filter(Boolean)
          : (Array.isArray(guide.examples) && guide.examples.length ? guide.examples : guide.rules.slice(0, 2)),
        speechText: facts[0]
          ? `جرّب تفكّر معايا في سؤال الامتحان ده: ${facts[0].question}. التحليل الصحيح: ${facts[0].hint || guide.rules[0]}.`
          : `طبّق نفس خطوات التحليل على أي سؤال اختيار من متعدد وهتختار الإجابة الصح من أول مرة.`,
      },
      {
        title: '4. فخ الامتحان والزيتونة',
        blockType: 'trap',
        difficultyTier: 'advanced',
        boardTitle: 'أهم فخاخ الامتحان',
        boardPoints: trap0
          ? [`احذر الخطأ الشائع: ${trap0.wrong}`, `القاعدة الصح 100%: ${trap0.right}`]
          : guide.rules.slice(0, 2),
        trapWrong: trap0?.wrong || 'التسرّع في الاختيار دون تحديد القاعدة والشرط.',
        trapRight: trap0?.right || 'تطبيق ضوابط الدرس المذكورة على السبورة خطوة بخطوة.',
        speechText: trap0
          ? `وخلي بالك جدًا من فخ الامتحان ده: ${trap0.wrong}. لكن الصح هو: ${trap0.right}.`
          : `راجع القواعد الأساسية على السبورة قبل اختيار الإجابة وهتضمن الدرجة النهائية.`,
      },
    ];
  }
  const seg1 = {
    title: `1. الخطّاف وخريطة الدرس: ${lessonTitle}`,
    blockType: 'hook',
    difficultyTier: 'basic',
    boardTitle: `خريطة درس: ${lessonTitle}`,
    boardPoints: [
      `المادة: ${subjectName}${unitTitle ? ` • ${unitTitle}` : ''}`,
      'الدرس كله 3 أفكار رئيسية فقط — سنمشي فيها بهدوء وثقة.',
      'تدرّج الحصة: التأسيس الأساسي ← المستوى المتوسط ← فكرة المستويات العليا.',
    ],
    speechText: `أهلاً بك يا بطل في حصة الأسبوع لمادة ${subjectName}. ما تقلقش أبدًا من حجم درس ${lessonTitle}، في الحقيقة هو تلات أفكار سهلة جدًا لو فهمتهم خطوة بخطوة هتضمن درجته كاملة. ركّز معايا على السبورة ويلا نبدأ.`,
  };

  const seg2 = {
    title: '2. التأسيس الأساسي + مثال فوري',
    blockType: 'concept',
    difficultyTier: 'basic',
    boardTitle: 'الفكرة الأساسية وتطبيقها المباشر',
    boardPoints: facts.length
      ? [
          facts[0]?.hint || facts[0]?.question,
          facts[0]?.answer ? `تطبيق مباشر: الإجابة الصحيحة هي «${facts[0].answer}»` : 'اربط القاعدة بالمثال العملي فورًا.',
        ]
      : [
          `اربط عنوان «${lessonTitle}» بالقاعدة الأساسية والمثال المباشر.`,
          'حدّد المعطيات المطلوبة بدقة قبل البدء في الحل.',
        ],
    speechText: facts[0]?.hint
      ? `نبدأ بالأساس اللي يبني ثقتك يا بطل: ${facts[0].hint}. وعشان الفكرة تثبت فورًا، بص على المثال المباشر اللي على السبورة وهتشوف قد إيه التطبيق سهل.`
      : `نبدأ بالتأسيس السهل في درس ${lessonTitle}. دايمًا اربط المفهوم الأساسي بمثال من حياتنا اليومية عشان تفهم السبب ورا كل خطوة بدون حفظ.`,
  };

  const seg3 = {
    title: '3. القوانين والقواعد الدقيقة + مفاتيح الامتحان',
    blockType: 'formula',
    difficultyTier: 'medium',
    boardTitle: 'تفاصيل المستوى المتوسط ومفاتيح الحل',
    boardPoints: facts[1]?.hint
      ? [facts[1].hint, facts[2]?.hint || 'فرّق بدقة بين الحالة العامة والحالات الخاصة في السؤال.']
      : ['فرّق بين القاعدة العامة والحالات الخاصة.', 'راجع الوحدات أو علامات الإعراب أو الصيغة بدقة.'],
    examKeywords: [
      { clue: 'وجود كلمة مقارنة أو شرط في رأس السؤال', action: 'حدّد الشرط أولاً قبل النظر للاختيارات الأربعة.' },
      { clue: 'تقارب اختيارين في المعنى أو الرقم', action: 'راجع الوحدة أو علامة الإعراب أو الإشارة للتمييز الحاسم.' },
    ],
    speechText: facts[1]?.hint
      ? `ننقل للمستوى المتوسط والتفصيلة اللي بتفرق في الامتحان: ${facts[1].hint}. وبص تحت السبورة على مفاتيح أسئلة النظام الجديد عشان تعرف أول ما تشوف الكلمة تفكّر في إيه فورًا.`
      : `في المستوى المتوسط، خلي بالك من التفاصيل الدقيقة ومفاتيح أسئلة النظام الجديد اللي على السبورة، لأنها بتخلّيك تحل أسرع وبثقة أكبر.`,
  };

  const seg4 = {
    title: '4. سؤال مستويات عليا — إزاي تفكّر بصوت عالٍ',
    blockType: 'example',
    difficultyTier: 'advanced',
    boardTitle: 'خطوات تقفيل سؤال النظام الجديد',
    boardPoints: facts[0]
      ? [
          `السؤال: ${facts[0].question}`,
          `خطوة التفكير: ${facts[0].hint || 'حدّد الكلمة المفتاحية وطبّق القاعدة الأساسية'}`,
          `الناتج الصحيح: ${facts[0].answer || 'الاختيار المطابق للقاعدة'}`,
        ]
      : [
          'خطوة 1: اقرأ رأس السؤال للآخر وحدّد الكلمة المفتاحية.',
          'خطوة 2: استبعد اختيارين بعيدين فورًا.',
          'خطوة 3: طبّق القاعدة وتحقق من الناتج النهائي.',
        ],
    speechText: facts[0]
      ? `ودلوقتي سؤال مستويات عليا عشان نقفّل الدرجة النهائية: ${facts[0].question}. نفكّر إزاي؟ ${facts[0].hint || 'نرجع للقاعدة الأساسية'}. ومن هنا تطلع الإجابة الصح بثقة وهي ${facts[0].answer || 'الاختيار المطابق للقاعدة'}.`
      : `عشان تقفّل أسئلة المستويات العليا في درس ${lessonTitle}، امشي على التلات خطوات اللي على السبورة بالترتيب وهتلاقي أصعب سؤال بقى سهل جدًا في إيدك.`,
  };

  const seg5 = {
    title: '5. فخاخ الامتحان والزيتونة الذهبية',
    blockType: 'trap',
    difficultyTier: 'advanced',
    boardTitle: 'الزيتونة — ملخص الدرس في 60 ثانية',
    boardPoints: [
      facts[0]?.hint || `راجع المفهوم الأساسي لدرس ${lessonTitle}.`,
      facts[1]?.hint || 'اقرأ الاختيارات الأربعة كاملة قبل التثبيت.',
      'الخطوة التالية: اختبر نفسك في تبويب «حل مع المدرّس» الآن.',
    ],
    trapWrong: 'التسرّع في اختيار أول إجابة تبدو مألوفة دون قراءة بقية الاختيارات أو التحويلات.',
    trapRight: 'تحديد الكلمة المفتاحية والشرط أو الوحدة في رأس السؤال ثم مقارنة أقرب اختيارين.',
    speechText: `عااش يا بطل! وبكده نكون لمّينا زيتونة درس ${lessonTitle} بالكامل. خد بالك من الفخ المكتوب قدامك على السبورة عشان ما تقعش فيه أبدًا، ودلوقتي يلا ندخل على تبويب حل مع المدرّس ونثبّت تفوّقك.`,
  };

  return [seg1, seg2, seg3, seg4, seg5];
}

function buildPilotUnitReview({ subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const scope = unitTitle || lessonTitle;
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 4) : [];
  return [
    {
      title: `1. خريطة المراجعة الشهرية: ${scope}`,
      blockType: 'hook',
      difficultyTier: 'basic',
      boardTitle: `مراجعة شاملة لوحدة: ${scope}`,
      boardPoints: [
        `المادة: ${subjectName}`,
        'الهدف: ربط كل دروس الوحدة في خريطة ذهنية واحدة للامتحان الشهري.',
        'مغطّي كل المستويات: أساسي ← متوسط ← مستويات عليا.',
      ],
      speechText: `أهلاً بك يا بطل في المراجعة الشهرية المركّزة لـ ${scope} في مادة ${subjectName}. في الحصة دي هنربط كل الأفكار والقوانين ببعض عشان تدخل امتحان الشهر وإنت مطمئن تمامًا.`,
    },
    {
      title: '2. موسوعة القواعد والمقارنات الذهبية',
      blockType: 'formula',
      difficultyTier: 'medium',
      boardTitle: 'أهم قوانين وقواعد الوحدة',
      boardPoints: facts.length
        ? facts.slice(0, 3).map((f) => f.hint || f.question)
        : ['راجع القواعد الأساسية للوحدة وقارن بين الحالات الخاصة.', 'انتبه للوحدات وعلامات الإعراب والمفاتيح اللفظية.'],
      examKeywords: [
        { clue: 'أسئلة المقارنة بين درسين في الوحدة', action: 'اكتب الفرق الجوهري بينهما في ذهنك قبل قراءة الاختيارات.' },
      ],
      speechText: `دي أهم القوانين والقواعد اللي بتتجمع عليها أسئلة امتحان الشهر في ${scope}. ركّز في المقارنات ومفاتيح الحل اللي تحت السبورة.`,
    },
    {
      title: '3. أفكار امتحانات متدرجة (أساسي ← عليا)',
      blockType: 'example',
      difficultyTier: 'advanced',
      boardTitle: 'تطبيق عملي على أسئلة الشهر',
      boardPoints: [
        facts[0] ? `فكرة أساسية: ${facts[0].question} ← ${facts[0].answer || ''}` : 'ابدأ بحل الأسئلة المباشرة لبناء الثقة والسرعة.',
        facts[1] ? `فكرة مستويات عليا: ${facts[1].question} ← ${facts[1].answer || ''}` : 'استبعد اختيارين أولاً ثم طبّق القاعدة على أقرب اختيارين.',
        'راجع إجابتك في 10 ثوانٍ للتأكد من عدم التسرّع.',
      ],
      speechText: `يلا نشوف إزاي أسئلة امتحان الشهر بتتدرّج من السهل للمستويات العليا، وإزاي تحل كل مستوى بهدوء ومن غير توتر.`,
    },
    {
      title: '4. أفخاخ امتحان الشهر والزيتونة في دقيقة',
      blockType: 'trap',
      difficultyTier: 'advanced',
      boardTitle: 'زيتونة الوحدة ليلة الامتحان',
      boardPoints: [
        'لا تترك أي كلمة في رأس السؤال دون قراءة دقيقة.',
        'اربط كل قاعدة بمثال واحد ثابت في ذهنك.',
        'أنت جاهز الآن للامتحان الشهري — اختبر نفسك في الأسئلة التدريبية!',
      ],
      trapWrong: 'الخلط بين قواعد الدروس المتقاربة داخل نفس الوحدة عند الضغط الزمني.',
      trapRight: 'تصنيف السؤال أولاً: لأي درس ينتمي؟ ثم استدعاء قاعدته المحددة فورًا.',
      speechText: `ممتاز يا بطل! كده خلّصت المراجعة الشهرية لـ ${scope} بالكامل. ثِق في نفسك، خد نفس هادي، ويلا جرّب تحل أسئلة التدريب دلوقتي.`,
    },
  ];
}

function buildPilotReply({ message, lessonTitle, subjectName, lessonFacts = [] }) {
  const cleanMsg = String(message || '').trim();
  if (OFF_TOPIC_RE.test(cleanMsg)) {
    return {
      reply: `أنا معلمك الذكي لمادة ${subjectName}، ودوري أساعدك تفهم درس «${lessonTitle}» وتحل أسئلته بس. اسألني أي سؤال في الدرس وأنا معاك!`,
      boardHighlight: lessonTitle,
    };
  }

  const facts = Array.isArray(lessonFacts) ? lessonFacts : [];
  const words = cleanMsg
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  let matched = null;
  let bestScore = 0;
  for (const f of facts) {
    const hay = `${f.question || ''} ${f.hint || ''} ${f.answer || ''}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (hay.includes(w.toLowerCase())) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      matched = f;
    }
  }

  if (matched) {
    return {
      reply: `سؤال ممتاز يا بطل! بخصوص سؤالك في «${lessonTitle}»: ${matched.hint || ''}${matched.answer ? ` — والإجابة النموذجية هنا هي: ${matched.answer}.` : ''} تحب نجرب سؤال تاني عليها؟`,
      boardHighlight: matched.hint || matched.answer || lessonTitle,
    };
  }

  if (/مثال|تطبيق|سؤال/.test(cleanMsg) && facts[0]) {
    return {
      reply: `خد المثال ده من ${lessonTitle}: ${facts[0].question} — فكرة حله: ${facts[0].hint}. جرّب تحل في تبويب «حل مع المدرّس» وهصححلك خطوة بخطوة!`,
      boardHighlight: facts[0].question,
    };
  }

  if (/ملخص|لخص|ببساطة|افهم/.test(cleanMsg)) {
    const summaryPoints = facts.slice(0, 2).map((f) => f.hint).filter(Boolean).join('، و');
    return {
      reply: summaryPoints
        ? `ملخص درس «${lessonTitle}» في كلمتين: ${summaryPoints}. ركّز على النقطتين دول وهتحل أي سؤال اختر بثقة.`
        : `درس «${lessonTitle}» بيركّز على فهم القاعدة الأساسية وتطبيقها خطوة بخطوة. ابدأ بحل الأسئلة التدريبية في التبويب التالت وأنا هشرحلك كل سؤال!`,
      boardHighlight: summaryPoints || lessonTitle,
    };
  }

  return {
    reply: `فاهم سؤالك عن «${lessonTitle}». في المنهج المصري، أفضل طريقة تفهم بيها الجزئية دي إنك تربط القاعدة بسؤال تطبيقي${facts[0]?.hint ? `: تذكّر إن ${facts[0].hint}` : ''}. اضغط على «حل مع المدرّس» أو اسألني عن نقطة محددة في الدرس!`,
    boardHighlight: facts[0]?.hint || lessonTitle,
  };
}

async function callGeminiTutor({
  gradeId,
  gradeName,
  subjectId,
  subjectName,
  lessonTitle,
  message,
  history = [],
  lessonFacts = [],
  imageBase64 = '',
  imageMimeType = 'image/jpeg',
}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { text: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [])
    .map((f, i) => `${i + 1}) ${f.question} -> الصح: ${f.answer || ''} | الشرح: ${f.hint || ''}`)
    .join('\n');
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, message }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';

  const hasImage = Boolean(imageBase64 && imageBase64.length > 100);
  const systemPrompt = [
    `أنت «معلّم شنطة التفوق»، أستاذ مصري خبير ومراجع علمي معتمد لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `المادة: ${subjectName}. الدرس الحالي: ${lessonTitle}.`,
    getSubjectPlaybook(subjectId),
    guideText,
    'القواعد الصارمة للدقة العلمية والوضوح:',
    '- تأكّد 100% من صحة الإجابة العلمية ومطابقتها التامة للمنهج المصري الرسمي بدون أي معلومة مغلوطة أو تخمين.',
    hasImage
      ? '- الطالب أرسل لك صورة سؤال دراسي: اقرأ السؤال الموجود في الصورة بدقة أولاً، وإذا لم يكن سؤالًا دراسيًا أو كانت الصورة غير واضحة اطلب منه بلطف تصوير السؤال بوضوح. أما إذا كان سؤالًا دراسيًا فاشرح خطوات الحل بوضوح وسهولة واذكر الإجابة الصحيحة النهائية بدقة 100% بدون رموز ماركداون (* أو #).'
      : '- اشرح بأبسط أسلوب ممكن وبروح مرحة وودودة دون اختصار يخلّ بالمعنى؛ وضّح الفكرة بتشبيه يومي لطيف ثم اختم بالإجابة الدقيقة المناسبة لنموذج الامتحان الرسمي، بدون رموز ماركداون (* أو #).',
    '- التزم فقط بالمنهج المصري ولا تذكر أسماء أي مدرسين حقيقيين أو قنوات خارجية.',
    '- إذا أخطأ الطالب أو استصعب نقطة، شجّعه أولاً ثم وجّهه بخطوات التفكير الواضحة.',
    factsText ? `مرجع أسئلة الدرس:\n${factsText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const contents = [];
  for (const h of Array.isArray(history) ? history.slice(-4) : []) {
    if (!h?.text) continue;
    contents.push({
      role: h.role === 'tutor' ? 'model' : 'user',
      parts: [{ text: String(h.text).slice(0, 400) }],
    });
  }
  const userParts = [
    {
      text: String(
        message || (hasImage ? 'اشرحلي حل السؤال الموجود في الصورة خطوة بخطوة واذكر الإجابة الصحيحة.' : '')
      ).slice(0, 500),
    },
  ];
  if (hasImage) {
    userParts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }
  contents.push({ role: 'user', parts: userParts });

  const models = hasImage
    ? ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']
    : ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), hasImage ? 18000 : 12000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.3, maxOutputTokens: hasImage ? 750 : 550 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        statuses.push(`${model}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = cleanSpeechText(parts.map((p) => p.text || '').join(''));
      if (text) return { text, model, status: 'ok' };
      statuses.push(`${model}:empty`);
    } catch (e) {
      statuses.push(`${model}:${e?.name || 'fetch_err'}`);
    }
  }
  return { text: null, status: statuses.join(',') || 'error' };
}

function setMemCache(lessonKey, payload) {
  if (LESSON_MEM_CACHE.size >= MAX_MEM_LESSONS) {
    const oldest = LESSON_MEM_CACHE.keys().next().value;
    LESSON_MEM_CACHE.delete(oldest);
  }
  LESSON_MEM_CACHE.set(lessonKey, payload);
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const mode = String(body.mode || 'lesson_intro');

    // ==================== ADMIN CONTENT STUDIO (OWNER ONLY) ====================
    if (mode === 'admin_list' || mode === 'admin_save' || mode === 'admin_delete') {
      const owner = verifyOwnerRequest(req);
      if (!owner) {
        return res.status(403).json({ ok: false, error: 'غير مصرح — هذه الصلاحية للإدارة فقط.' });
      }

      if (mode === 'admin_list') {
        const lessons = await listLessonsFromSupabase(body.limit || 60);
        return res.status(200).json({ ok: true, lessons });
      }

      if (mode === 'admin_delete') {
        const keyToDelete = String(body.lessonKey || '').trim();
        if (!keyToDelete) return res.status(400).json({ ok: false, error: 'مفتاح الدرس مطلوب.' });
        LESSON_MEM_CACHE.delete(keyToDelete);
        const deleted = await deleteLessonFromSupabase(keyToDelete);
        return res.status(200).json({ ok: deleted, lessonKey: keyToDelete });
      }

      if (mode === 'admin_save') {
        const keyToSave = String(body.lessonKey || '').trim();
        const validSegments = sanitizeSegments(body.segments);
        if (!keyToSave || !validSegments) {
          return res.status(400).json({ ok: false, error: 'بيانات الدرس غير مكتملة (مطلوب 3 فقرات على الأقل).' });
        }
        const saved = await saveCanonicalLessonToSupabase({
          lessonKey: keyToSave,
          gradeId: body.gradeId || 'general',
          subjectId: body.subjectId || 'subject',
          unitTitle: body.unitTitle || '',
          lessonTitle: body.lessonTitle || keyToSave,
          engine: 'admin-curated-v3',
          segments: validSegments,
        });
        setMemCache(keyToSave, {
          version: LESSON_SCHEMA_VERSION,
          engine: 'admin-curated-v3',
          segments: validSegments,
        });
        return res.status(200).json({ ok: saved, lessonKey: keyToSave, segments: validSegments });
      }
    }

    const ip = req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req?.socket?.remoteAddress || 'unknown';
    if (!checkTutorRate(ip)) {
      return res.status(429).json({
        ok: false,
        error: 'وصلت للحد الأقصى المؤقت للرسائل — خُد استراحة قصيرة وكمل بعد دقائق.',
      });
    }

    const gradeId = String(body.gradeId || '').slice(0, 60);
    const subjectId = String(body.subjectId || '').slice(0, 60);
    const subjectName = String(body.subjectName || 'المادة').slice(0, 60);
    const gradeName = String(body.gradeName || 'الثانوية العامة').slice(0, 60);
    const unitTitle = String(body.unitTitle || '').slice(0, 80);
    const lessonTitle = String(body.lessonTitle || 'الدرس الأول').slice(0, 80);
    const lessonFacts = Array.isArray(body.lessonFacts) ? body.lessonFacts.slice(0, 6) : [];

    // ==================== CANONICAL FULL LESSON OR MONTHLY UNIT REVIEW ====================
    if (mode === 'lesson_intro' || mode === 'unit_review') {
      const isReview = mode === 'unit_review';
      const styleVariant = body.styleVariant === 'simple' ? 'simple' : 'standard';
      const lessonKey = buildLessonKey({
        gradeId,
        subjectId,
        gradeName,
        subjectName,
        lessonTitle: isReview ? unitTitle || lessonTitle : lessonTitle,
        prefix: isReview ? 'review' : styleVariant === 'simple' ? 'simple' : '',
      });

      if (LESSON_MEM_CACHE.has(lessonKey)) {
        const hit = LESSON_MEM_CACHE.get(lessonKey);
        if (hit.version === LESSON_SCHEMA_VERSION) {
          return res.status(200).json({
            ok: true,
            canonical: true,
            version: LESSON_SCHEMA_VERSION,
            cached: 'memory',
            lessonKey,
            engine: hit.engine,
            segments: hit.segments,
          });
        }
      }

      const dbRow = await fetchCachedLessonFromSupabase(lessonKey);
      if (dbRow?.segments) {
        const payload = {
          version: LESSON_SCHEMA_VERSION,
          engine: dbRow.engine || 'supabase-canonical-v3',
          segments: dbRow.segments,
        };
        setMemCache(lessonKey, payload);
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'supabase',
          lessonKey,
          engine: payload.engine,
          segments: payload.segments,
        });
      }

      const generated = isReview
        ? await generateUnitReviewWithGemini({ gradeName, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts })
        : await generateMasterLessonWithGemini({ gradeId, gradeName, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts, styleVariant });

      if (generated?.segments) {
        const engineTag = `${generated.model}-${isReview ? 'review' : 'master'}-v3`;
        setMemCache(lessonKey, { version: LESSON_SCHEMA_VERSION, engine: engineTag, segments: generated.segments });
        await saveCanonicalLessonToSupabase({
          lessonKey,
          gradeId: gradeId || gradeName,
          subjectId: subjectId || subjectName,
          unitTitle,
          lessonTitle: isReview ? `مراجعة شهرية: ${unitTitle || lessonTitle}` : lessonTitle,
          engine: engineTag,
          segments: generated.segments,
        });
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'generated_and_saved',
          lessonKey,
          engine: engineTag,
          segments: generated.segments,
        });
      }

      const segments = isReview
        ? buildPilotUnitReview({ subjectName, unitTitle, lessonTitle, lessonFacts })
        : buildPilotSegments({ gradeId, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts });

      return res.status(200).json({
        ok: true,
        canonical: false,
        version: LESSON_SCHEMA_VERSION,
        cached: 'pilot',
        lessonKey,
        engine: 'curriculum-pilot',
        aiStatus: generated?.status || 'fallback',
        segments,
      });
    }

    // ==================== PUBLIC FORUM & LESSON Q&A BANK LIST ====================
    if (mode === 'qa_list') {
      const items = await listForumQaFromSupabase({
        gradeId,
        subjectId,
        lessonTitle: body.lessonTitle ? lessonTitle : '',
        limit: body.limit || 10,
      });
      return res.status(200).json({ ok: true, items });
    }

    // ==================== INTERACTIVE Q&A CHAT (TEXT, VOICE TRANSCRIPT & IMAGE QUESTION) ====================
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim() : '';
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const imageMimeType = allowedMimes.has(String(body.imageMimeType || '').toLowerCase())
      ? String(body.imageMimeType).toLowerCase()
      : 'image/jpeg';
    const hasImage = rawImage.length > 100 && rawImage.length <= 2_100_000;

    const message = String(body.message || '').trim() || (hasImage ? 'اشرحلي حل السؤال الموجود في الصورة خطوة بخطوة واذكر الإجابة الصحيحة.' : '');
    if (!message && !hasImage) {
      return res.status(400).json({ ok: false, error: 'اكتب سؤالك أو سجّله بالصوت أو صوّر السؤال أولاً.' });
    }

    if (OFF_TOPIC_RE.test(message)) {
      return res.status(200).json({
        ok: true,
        engine: 'safety-guard',
        reply: `أنا معلمك الذكي لمادة ${subjectName}، ودوري أساعدك تفهم درس «${lessonTitle}» وتحل أسئلته فقط.`,
        boardHighlight: lessonTitle,
      });
    }

    const actorKey = String(body.userId || '').trim() || ip;
    const normalizedQ = normalizeArabicQuestion(message);
    const qaKey = buildQaKey({ gradeId, subjectId, gradeName, subjectName, question: message });

    // L1 & L2 Shared Scientific Q&A Bank lookup for text/voice questions (0 AI cost & DOES NOT deduct quota!)
    if (!hasImage && normalizedQ.length >= 4 && !PII_CHECK_RE.test(message)) {
      if (QA_MEM_CACHE.has(qaKey)) {
        const hit = QA_MEM_CACHE.get(qaKey);
        return res.status(200).json({
          ok: true,
          qaCached: true,
          engine: 'qa-bank-memory',
          dailyQuota: peekDailyChatQuota(actorKey),
          reply: hit.answer_text,
          boardHighlight: lessonTitle,
        });
      }

      const dbQa = await findCachedQaInSupabase({
        qaKey,
        gradeId: gradeId || gradeName,
        subjectId: subjectId || subjectName,
        lessonTitle,
        normalizedQ,
      });
      if (dbQa?.answer_text) {
        if (QA_MEM_CACHE.size >= MAX_MEM_QA) {
          QA_MEM_CACHE.delete(QA_MEM_CACHE.keys().next().value);
        }
        QA_MEM_CACHE.set(qaKey, dbQa);
        incrementQaAskCount(dbQa);
        return res.status(200).json({
          ok: true,
          qaCached: true,
          engine: 'qa-bank-supabase',
          dailyQuota: peekDailyChatQuota(actorKey),
          reply: dbQa.answer_text,
          boardHighlight: lessonTitle,
        });
      }
    }

    const dailyQuota = checkDailyChatQuota(actorKey);

    if (!dailyQuota.allowed) {
      const pilot = buildPilotReply({ message, lessonTitle, subjectName, lessonFacts });
      return res.status(200).json({
        ok: true,
        engine: 'daily-quota-pilot',
        quotaExhausted: true,
        dailyQuota,
        reply: `استفدت بـ ${DAILY_CHAT_LIMIT} سؤالًا مباشرًا اليوم يا بطل 🌟 تتجدد حصتك تلقائيًا غدًا! وإليك مساعدة سريعة من مرجع الدرس: ${pilot.reply}`,
        boardHighlight: pilot.boardHighlight,
      });
    }

    const aiRes = await callGeminiTutor({
      gradeId,
      gradeName,
      subjectId,
      subjectName,
      lessonTitle,
      message,
      history: body.history,
      lessonFacts,
      imageBase64: hasImage ? rawImage : '',
      imageMimeType,
    });

    if (aiRes?.text) {
      // Persist verified text/voice Q&A permanently in Supabase (NEVER store student images for minors' privacy!)
      if (!hasImage && normalizedQ.length >= 4 && !PII_CHECK_RE.test(message) && !PII_CHECK_RE.test(aiRes.text)) {
        if (QA_MEM_CACHE.size >= MAX_MEM_QA) {
          QA_MEM_CACHE.delete(QA_MEM_CACHE.keys().next().value);
        }
        QA_MEM_CACHE.set(qaKey, { question_text: message, answer_text: aiRes.text });
        await saveQaToSupabase({
          qaKey,
          gradeId: gradeId || gradeName,
          subjectId: subjectId || subjectName,
          lessonTitle,
          questionText: message,
          answerText: aiRes.text,
          engine: aiRes.model || 'gemini-verified',
        });
      }

      return res.status(200).json({
        ok: true,
        qaSaved: true,
        engine: aiRes.model || 'gemini-flash',
        dailyQuota,
        reply: aiRes.text,
        boardHighlight: lessonTitle,
      });
    }

    const pilot = buildPilotReply({ message, lessonTitle, subjectName, lessonFacts });
    return res.status(200).json({
      ok: true,
      engine: 'curriculum-pilot',
      dailyQuota,
      aiStatus: aiRes?.status || 'fallback',
      reply: pilot.reply,
      boardHighlight: pilot.boardHighlight,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'حدث خطأ مؤقت في المعلم الذكي.' });
  }
}

module.exports = handler;
module.exports.buildPilotSegments = buildPilotSegments;
module.exports.buildPilotUnitReview = buildPilotUnitReview;
module.exports.buildPilotReply = buildPilotReply;
module.exports.buildLessonKey = buildLessonKey;
module.exports.getSubjectPlaybook = getSubjectPlaybook;
module.exports.checkDailyChatQuota = checkDailyChatQuota;
module.exports.DAILY_CHAT_LIMIT = DAILY_CHAT_LIMIT;
module.exports.normalizeArabicQuestion = normalizeArabicQuestion;
module.exports.buildQaKey = buildQaKey;
