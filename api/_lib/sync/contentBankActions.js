// Read-only, cached, strictly filtered access to live Supabase content bank tables:
//   - public.question_bank (49,840 unique questions w/ svg_code, explanation_svg_code, passage_id, hint_egyptian)
//   - public.lesson_arrow_maps (1,181 maps linked 100% by lesson_slug)
//   - public.official_exams (41 timed exams: official_moe_2026 & spec_2027)
//   - public.reading_passages (96 Arabic/English reading passages)
//
// Queried server-side via SUPABASE_SERVICE_ROLE_KEY so RLS policies remain hardened.

const { cacheGet, cacheSet, DEFAULT_MAX_BYTES } = require('../cache');
const { consumeRateLimit, getClientIp } = require('../rateLimit');

const RATE_WINDOW_SEC = 60;
const RATE_MAX_REQUESTS = 90;
const FETCH_TIMEOUT_MS = 6500;
const QUESTIONS_CACHE_TTL = 10 * 60;
const MAPS_CACHE_TTL = 30 * 60;
const EXAMS_CACHE_TTL = 30 * 60;
const PASSAGE_CACHE_TTL = 60 * 60;

const QUESTION_SELECT_COLUMNS = [
  'question_code',
  'system',
  'grade',
  'track',
  'subject_code',
  'unit_code',
  'lesson_slug',
  'subtopic',
  'question_type',
  'difficulty',
  'idea_origin',
  'exam_source',
  'bloom_level',
  'question_text',
  'svg_code',
  'explanation_svg_code',
  'options',
  'correct_index',
  'model_answer',
  'hint_egyptian',
  'explanation_academic',
  'explanation_egyptian',
  'skill_tag',
  'common_mistake_tag',
  'estimated_seconds',
  'passage_id',
].join(',');

function getSupabaseConfig() {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !serviceKey) return null;
  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
  };
  if (!serviceKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return { baseUrl, headers };
}

function cleanFilterValue(raw, maxLen = 120) {
  return String(raw || '')
    .trim()
    .replace(/[\s,()"'\\;]/g, '')
    .slice(0, maxLen);
}

async function supabaseGetJson(cfg, pathAndQuery) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/rest/v1/${pathAndQuery}`, {
      method: 'GET',
      headers: cfg.headers,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0, data: null };
  }
}

async function enforceContentRateLimit(req, res, bucket) {
  const ip = getClientIp(req);
  const rl = await consumeRateLimit(`shantat:content:${bucket}:${ip}`, {
    windowSec: RATE_WINDOW_SEC,
    max: RATE_MAX_REQUESTS,
  });
  if (!rl.allowed) {
    res.status(429).json({ ok: false, error: 'طلبات كثيرة جدًا — انتظر لحظة وجرّب تاني.' });
    return false;
  }
  return true;
}

/**
 * Fetch questions strictly filtered by lesson_slug and/or unit_code (and optional grade/subject/type).
 * Automatically hydrates reading passages for any returned question with passage_id.
 */
async function handleContentGetQuestions({ req, res, body }) {
  if (!(await enforceContentRateLimit(req, res, 'qb'))) return;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(503).json({ ok: false, error: 'قاعدة البيانات غير مهيّأة حاليًا.', source: 'unavailable' });
  }

  const lessonSlug = cleanFilterValue(body.lessonSlug || body.lesson_slug, 140);
  const unitCode = cleanFilterValue(body.unitCode || body.unit_code, 80);
  const grade = cleanFilterValue(body.grade, 16);
  const isGrade12Req =
    grade.toLowerCase() === 'g12' ||
    grade.toLowerCase() === '3sec' ||
    grade.toLowerCase() === '3bac' ||
    /^(?:th|bc)-g12-/i.test(lessonSlug);
  if (isGrade12Req && String(process.env.ENABLE_GRADE12_QUESTION_BANK || '').toLowerCase() !== 'true') {
    return res.status(403).json({
      ok: false,
      error: 'بنك أسئلة الصف الثالث الثانوي قيد التجهيز وغير متاح حاليًا.',
    });
  }
  const subjectCode = cleanFilterValue(body.subjectCode || body.subject_code, 16).toUpperCase();
  const questionType = cleanFilterValue(body.questionType || body.question_type, 16).toLowerCase();
  const difficulty = cleanFilterValue(body.difficulty, 24).toLowerCase();
  const includePassage = body.includePassage !== false;
  const limit = Math.max(1, Math.min(100, Number(body.limit) || 30));
  const offset = Math.max(0, Math.min(5000, Number(body.offset) || 0));

  if (!lessonSlug && !unitCode && !(grade && subjectCode)) {
    return res.status(400).json({
      ok: false,
      error: 'يجب تحديد lessonSlug أو unitCode أو (grade + subjectCode) لمنع خلط الفصول.',
    });
  }

  const cacheKey = `shantat:qb:${lessonSlug}|${unitCode}|${grade}|${subjectCode}|${questionType}|${difficulty}|${limit}|${offset}`;
  const cached = await cacheGet(cacheKey);
  if (cached) {
    return res.status(200).json({ ok: true, cached: true, source: 'supabase', ...cached });
  }

  const params = [`select=${encodeURIComponent(QUESTION_SELECT_COLUMNS)}`];
  params.push(`qa_status=in.(APPROVED,APPROVED_WITH_FIXES)`);
  if (lessonSlug) params.push(`lesson_slug=eq.${encodeURIComponent(lessonSlug)}`);
  if (unitCode) params.push(`unit_code=eq.${encodeURIComponent(unitCode)}`);
  if (grade) params.push(`grade=eq.${encodeURIComponent(grade)}`);
  if (subjectCode) params.push(`subject_code=eq.${encodeURIComponent(subjectCode)}`);
  if (questionType === 'mcq' || questionType === 'essay') {
    params.push(`question_type=eq.${encodeURIComponent(questionType)}`);
  }
  if (difficulty) params.push(`difficulty=eq.${encodeURIComponent(difficulty)}`);
  params.push('order=difficulty.asc,question_code.asc');
  params.push(`limit=${limit}`);
  params.push(`offset=${offset}`);

  const result = await supabaseGetJson(cfg, `question_bank?${params.join('&')}`);
  if (!result.ok || !Array.isArray(result.data)) {
    return res.status(502).json({ ok: false, error: 'تعذّر تحميل الأسئلة من قاعدة البيانات.' });
  }

  let questions = result.data;

  // Hydrate reading passages when linked by passage_id
  if (includePassage) {
    const passageIds = Array.from(
      new Set(questions.map((q) => cleanFilterValue(q.passage_id, 100)).filter(Boolean))
    );
    if (passageIds.length > 0) {
      const inList = passageIds.map((id) => encodeURIComponent(id)).join(',');
      const pRes = await supabaseGetJson(
        cfg,
        `reading_passages?passage_id=in.(${inList})&select=passage_id,title,passage_text,passage_meta`
      );
      if (pRes.ok && Array.isArray(pRes.data)) {
        const pMap = new Map(pRes.data.map((p) => [p.passage_id, p]));
        questions = questions.map((q) =>
          q.passage_id && pMap.has(q.passage_id) ? { ...q, passage: pMap.get(q.passage_id) } : q
        );
      }
    }
  }

  const payload = {
    count: questions.length,
    limit,
    offset,
    filters: { lessonSlug, unitCode, grade, subjectCode, questionType, difficulty },
    questions,
  };
  await cacheSet(cacheKey, payload, { ttlSec: QUESTIONS_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });

  return res.status(200).json({ ok: true, cached: false, source: 'supabase', ...payload });
}

/**
 * Fetch one lesson arrow map by exact lesson_slug, OR list maps for a (grade, subjectCode).
 */
async function handleContentGetArrowMap({ req, res, body }) {
  if (!(await enforceContentRateLimit(req, res, 'amap'))) return;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(503).json({ ok: false, error: 'قاعدة البيانات غير مهيّأة حاليًا.', source: 'unavailable' });
  }

  const lessonSlug = cleanFilterValue(body.lessonSlug || body.lesson_slug, 140);
  const grade = cleanFilterValue(body.grade, 16);
  const subjectCode = cleanFilterValue(body.subjectCode || body.subject_code, 16).toUpperCase();

  if (lessonSlug) {
    const cacheKey = `shantat:amap:one:${lessonSlug}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.status(200).json({ ok: true, cached: true, map: cached });

    const r = await supabaseGetJson(
      cfg,
      `lesson_arrow_maps?lesson_slug=eq.${encodeURIComponent(lessonSlug)}&select=*&limit=1`
    );
    if (!r.ok) return res.status(502).json({ ok: false, error: 'تعذّر تحميل خريطة الدرس.' });
    const map = Array.isArray(r.data) ? r.data[0] || null : null;
    if (map) await cacheSet(cacheKey, map, { ttlSec: MAPS_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });
    return res.status(200).json({ ok: true, cached: false, map });
  }

  if (!grade || !subjectCode) {
    return res.status(400).json({ ok: false, error: 'يجب تحديد lessonSlug أو (grade + subjectCode).' });
  }

  const cacheKey = `shantat:amap:list:${grade}:${subjectCode}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.status(200).json({ ok: true, cached: true, maps: cached });

  const listCols = 'lesson_slug,system,grade,track,subject_code,unit_code,lesson_code,lesson_title,nodes_count,bank_ref';
  const r = await supabaseGetJson(
    cfg,
    `lesson_arrow_maps?grade=eq.${encodeURIComponent(grade)}&subject_code=eq.${encodeURIComponent(subjectCode)}&select=${encodeURIComponent(listCols)}&order=unit_code.asc,lesson_code.asc&limit=300`
  );
  if (!r.ok || !Array.isArray(r.data)) {
    return res.status(502).json({ ok: false, error: 'تعذّر تحميل قائمة الدروس.' });
  }
  await cacheSet(cacheKey, r.data, { ttlSec: MAPS_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });
  return res.status(200).json({ ok: true, cached: false, maps: r.data });
}

/**
 * List official timed exams (metadata only) OR fetch one full exam by examId.
 */
async function handleContentGetOfficialExams({ req, res, body }) {
  if (String(process.env.ENABLE_OFFICIAL_EXAMS || '').toLowerCase() !== 'true') {
    return res.status(403).json({
      ok: false,
      error: 'الامتحانات الرسمية متوقفة مؤقتًا حاليًا.',
    });
  }
  if (!(await enforceContentRateLimit(req, res, 'exams'))) return;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(503).json({ ok: false, error: 'قاعدة البيانات غير مهيّأة حاليًا.', source: 'unavailable' });
  }

  const examId = cleanFilterValue(body.examId || body.exam_id, 120);
  if (examId) {
    const cacheKey = `shantat:exam:one:${examId}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.status(200).json({ ok: true, cached: true, exam: cached });

    const r = await supabaseGetJson(
      cfg,
      `official_exams?exam_id=eq.${encodeURIComponent(examId)}&select=*&limit=1`
    );
    if (!r.ok) return res.status(502).json({ ok: false, error: 'تعذّر تحميل الامتحان الرسمي.' });
    const exam = Array.isArray(r.data) ? r.data[0] || null : null;
    if (exam) await cacheSet(cacheKey, exam, { ttlSec: EXAMS_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });
    return res.status(200).json({ ok: true, cached: false, exam });
  }

  const grade = cleanFilterValue(body.grade, 16);
  const subjectCode = cleanFilterValue(body.subjectCode || body.subject_code, 16).toUpperCase();
  const examCategory = cleanFilterValue(body.examCategory || body.exam_category, 40);

  const cacheKey = `shantat:exam:list:${grade}|${subjectCode}|${examCategory}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.status(200).json({ ok: true, cached: true, exams: cached });

  const metaCols = 'exam_id,exam_category,system,grade,track,subject_code,source,duration_minutes,total_marks,questions_count,specs_note,exam_meta';
  const params = [`select=${encodeURIComponent(metaCols)}`];
  if (grade) params.push(`grade=eq.${encodeURIComponent(grade)}`);
  if (subjectCode) params.push(`subject_code=eq.${encodeURIComponent(subjectCode)}`);
  if (examCategory) params.push(`exam_category=eq.${encodeURIComponent(examCategory)}`);
  params.push('order=grade.desc,subject_code.asc,exam_id.asc');
  params.push('limit=100');

  const r = await supabaseGetJson(cfg, `official_exams?${params.join('&')}`);
  if (!r.ok || !Array.isArray(r.data)) {
    return res.status(502).json({ ok: false, error: 'تعذّر تحميل قائمة الامتحانات الرسمية.' });
  }
  await cacheSet(cacheKey, r.data, { ttlSec: EXAMS_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });
  return res.status(200).json({ ok: true, cached: false, exams: r.data });
}

/**
 * Fetch one reading passage by passage_id.
 */
async function handleContentGetPassage({ req, res, body }) {
  if (!(await enforceContentRateLimit(req, res, 'passage'))) return;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(503).json({ ok: false, error: 'قاعدة البيانات غير مهيّأة حاليًا.', source: 'unavailable' });
  }

  const passageId = cleanFilterValue(body.passageId || body.passage_id, 100);
  if (!passageId) {
    return res.status(400).json({ ok: false, error: 'معرّف القطعة passageId مطلوب.' });
  }

  const cacheKey = `shantat:passage:${passageId}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.status(200).json({ ok: true, cached: true, passage: cached });

  const r = await supabaseGetJson(
    cfg,
    `reading_passages?passage_id=eq.${encodeURIComponent(passageId)}&select=*&limit=1`
  );
  if (!r.ok) return res.status(502).json({ ok: false, error: 'تعذّر تحميل قطعة القراءة.' });
  const passage = Array.isArray(r.data) ? r.data[0] || null : null;
  if (passage) await cacheSet(cacheKey, passage, { ttlSec: PASSAGE_CACHE_TTL, maxBytes: DEFAULT_MAX_BYTES });
  return res.status(200).json({ ok: true, cached: false, passage });
}

module.exports = {
  handleContentGetQuestions,
  handleContentGetArrowMap,
  handleContentGetOfficialExams,
  handleContentGetPassage,
};
