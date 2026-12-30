// Client service for live Supabase content bank tables via hardened /api/sync proxy.
// Tables: question_bank (49,840), lesson_arrow_maps (1,181), official_exams (41), reading_passages (96).
// Includes bounded in-memory session caching for instant tab switching.

import { PUBLIC_APP_URL, getAuthToken } from './appBackend';

const SYNC_URL = `${PUBLIC_APP_URL}/api/sync`;
const MAX_CLIENT_CACHE = 80;
const clientCache = new Map();

function rememberCache(key, value) {
  if (clientCache.size >= MAX_CLIENT_CACHE) {
    const firstKey = clientCache.keys().next().value;
    if (firstKey !== undefined) clientCache.delete(firstKey);
  }
  clientCache.set(key, value);
}

async function callContentApi(action, payload = {}, timeoutMs = 9000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    let token = null;
    try {
      token = await getAuthToken();
    } catch {
      token = null;
    }
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(SYNC_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, ...payload }),
      signal: controller ? controller.signal : undefined,
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return { ok: false, status: res.status };
    const data = await res.json();
    return data && typeof data === 'object' ? data : { ok: false };
  } catch {
    if (timer) clearTimeout(timer);
    return { ok: false, networkError: true };
  }
}

/**
 * Normalize a Supabase question_bank row into the UI question shape.
 * STRICTLY keeps `hint` mapped ONLY to `hint_egyptian` so the full explanation is NEVER spoiled.
 */
export function normalizeSupabaseQuestion(row) {
  if (!row || typeof row !== 'object') return null;
  const isMcq = row.question_type === 'mcq';
  return {
    id: row.question_code,
    questionCode: row.question_code,
    lessonSlug: row.lesson_slug || '',
    unitCode: row.unit_code || '',
    grade: row.grade || '',
    subjectCode: row.subject_code || '',
    type: isMcq ? 'mcq' : 'essay',
    difficulty: row.difficulty || 'medium',
    question: row.question_text || '',
    svgCode: row.svg_code || null,
    explanationSvgCode: row.explanation_svg_code || null,
    options: Array.isArray(row.options) ? row.options : [],
    correctIndex: typeof row.correct_index === 'number' ? row.correct_index : 0,
    distractorsAnalysis: Array.isArray(row.distractors_analysis) ? row.distractors_analysis : [],
    modelAnswer: row.model_answer || '',
    hint: row.hint_egyptian || 'ركّز في المعطيات والمطلوب وراجع القانون الأساسي للدرس.',
    explanation: row.explanation_egyptian || row.explanation_academic || '',
    explanationAcademic: row.explanation_academic || '',
    passageId: row.passage_id || null,
    passage: row.passage || null,
    source: row.exam_source || row.idea_origin || '',
    skillTag: row.skill_tag || '',
    commonMistakeTag: row.common_mistake_tag || '',
    estimatedSeconds: Number(row.estimated_seconds) || 60,
  };
}

/**
 * Map app grade ids ('1sec','2sec','3sec') to Supabase grade codes ('g10','g11','g12').
 */
export function mapGradeToSupabase(gradeId = '') {
  const g = String(gradeId || '').toLowerCase();
  if (g === '1sec' || g === '1bac' || g === 'g10') return 'g10';
  if (g === '2sec' || g === '2bac' || g === 'g11') return 'g11';
  if (g === '3sec' || g === '3bac' || g === 'g12') return 'g12';
  return g;
}

const SUBJECT_TO_CODE = {
  arabic: 'ARAB',
  english: 'ENGL',
  french: 'FREN',
  german: 'GERM',
  italian: 'ITAL',
  spanish: 'SPAN',
  physics: 'PHYS',
  chemistry: 'CHEM',
  biology: 'BIOL',
  math: 'MATH',
  applied_math: 'AMAT',
  statistics: 'STAT',
  history: 'HIST',
  geography: 'GEOG',
  philosophy: 'PHIL',
  psychology: 'PSYC',
  integrated_science: 'SCIE',
  science: 'SCIE',
  ict: 'PROG',
  programming_ai: 'PROG',
  islamic_religion: 'RELI',
};

const CODE_TO_SUBJECT_AR = {
  ARAB: 'اللغة العربية',
  ENGL: 'اللغة الإنجليزية',
  FREN: 'اللغة الفرنسية',
  GERM: 'اللغة الألمانية',
  ITAL: 'اللغة الإيطالية',
  SPAN: 'اللغة الإسبانية',
  PHYS: 'الفيزياء',
  CHEM: 'الكيمياء',
  BIOL: 'الأحياء',
  MATH: 'الرياضيات البحتة',
  AMAT: 'الرياضيات التطبيقية',
  STAT: 'الإحصاء',
  HIST: 'التاريخ',
  GEOG: 'الجغرافيا',
  PHIL: 'الفلسفة والمنطق',
  PSYC: 'علم النفس والاجتماع',
  SCIE: 'العلوم المتكاملة',
  PROG: 'البرمجة والذكاء الاصطناعي',
  ACCT: 'المحاسبة',
  BUSI: 'إدارة الأعمال',
  EHIS: 'التاريخ المصري',
};

export function mapSubjectToSupabase(subjectId = '') {
  const s = String(subjectId || '').trim().toLowerCase();
  return SUBJECT_TO_CODE[s] || s.toUpperCase();
}

export function getSubjectNameArFromCode(code = '') {
  const c = String(code || '').trim().toUpperCase();
  return CODE_TO_SUBJECT_AR[c] || 'المادة الدراسية';
}

/**
 * Fetch strictly filtered questions by lessonSlug and/or unitCode from live Supabase.
 */
export async function fetchQuestionsFromSupabase({
  lessonSlug = '',
  unitCode = '',
  grade = '',
  subjectCode = '',
  questionType = '',
  difficulty = '',
  limit = 30,
  offset = 0,
} = {}) {
  const mappedGrade = mapGradeToSupabase(grade);
  const key = `qb|${lessonSlug}|${unitCode}|${mappedGrade}|${subjectCode}|${questionType}|${difficulty}|${limit}|${offset}`;
  if (clientCache.has(key)) return { ok: true, cached: true, questions: clientCache.get(key) };

  const res = await callContentApi('content_get_questions', {
    lessonSlug,
    unitCode,
    grade: mappedGrade,
    subjectCode,
    questionType,
    difficulty,
    limit,
    offset,
  });
  if (!res?.ok || !Array.isArray(res.questions)) {
    return { ok: false, questions: [], error: res?.error || 'unavailable' };
  }
  const normalized = res.questions.map(normalizeSupabaseQuestion).filter(Boolean);
  rememberCache(key, normalized);
  return { ok: true, cached: Boolean(res.cached), questions: normalized };
}

/**
 * Fetch one lesson arrow map by exact lesson_slug.
 */
export async function fetchArrowMapFromSupabase(lessonSlug) {
  if (!lessonSlug) return { ok: false, map: null };
  const key = `amap|${lessonSlug}`;
  if (clientCache.has(key)) return { ok: true, cached: true, map: clientCache.get(key) };

  const res = await callContentApi('content_get_arrow_map', { lessonSlug });
  if (!res?.ok) return { ok: false, map: null };
  if (res.map) rememberCache(key, res.map);
  return { ok: true, map: res.map || null };
}

/**
 * List lesson arrow maps (units & lessons) for a given (grade, subjectCode).
 */
export async function fetchSubjectArrowMaps({ grade, subjectCode } = {}) {
  const mappedGrade = mapGradeToSupabase(grade);
  if (!mappedGrade || !subjectCode) return { ok: false, maps: [] };
  const key = `amaps|${mappedGrade}|${subjectCode}`;
  if (clientCache.has(key)) return { ok: true, cached: true, maps: clientCache.get(key) };

  const res = await callContentApi('content_get_arrow_map', {
    grade: mappedGrade,
    subjectCode,
  });
  if (!res?.ok || !Array.isArray(res.maps)) return { ok: false, maps: [] };
  rememberCache(key, res.maps);
  return { ok: true, maps: res.maps };
}

/**
 * List official timed exams (metadata) or fetch one complete exam by examId.
 */
export async function fetchOfficialExams({ grade = '', subjectCode = '', examCategory = '' } = {}) {
  const mappedGrade = mapGradeToSupabase(grade);
  const key = `exams|${mappedGrade}|${subjectCode}|${examCategory}`;
  if (clientCache.has(key)) return { ok: true, cached: true, exams: clientCache.get(key) };

  const res = await callContentApi('content_get_official_exams', {
    grade: mappedGrade,
    subjectCode,
    examCategory,
  });
  if (!res?.ok || !Array.isArray(res.exams)) return { ok: false, exams: [] };
  rememberCache(key, res.exams);
  return { ok: true, exams: res.exams };
}

export async function fetchOfficialExamById(examId) {
  if (!examId) return { ok: false, exam: null };
  const key = `exam|${examId}`;
  if (clientCache.has(key)) return { ok: true, cached: true, exam: clientCache.get(key) };

  const res = await callContentApi('content_get_official_exams', { examId });
  if (!res?.ok) return { ok: false, exam: null };
  if (res.exam) rememberCache(key, res.exam);
  return { ok: true, exam: res.exam || null };
}

export async function fetchReadingPassage(passageId) {
  if (!passageId) return { ok: false, passage: null };
  const key = `passage|${passageId}`;
  if (clientCache.has(key)) return { ok: true, cached: true, passage: clientCache.get(key) };

  const res = await callContentApi('content_get_passage', { passageId });
  if (!res?.ok) return { ok: false, passage: null };
  if (res.passage) rememberCache(key, res.passage);
  return { ok: true, passage: res.passage || null };
}

export function clearSupabaseContentCache() {
  clientCache.clear();
}
