// Shared Redis/Supabase persistence helpers for canonical tutor lessons and the Q&A knowledge bank.

const { cacheSet, DEFAULT_MAX_BYTES } = require('../cache');
const { scrubPii } = require('../piiScrubber');
const { LESSON_CACHE_TTL_SEC, LESSON_SCHEMA_VERSION, normalizeArabicQuestion } = require('./constants');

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
  const qScrub = scrubPii(questionText);
  const aScrub = scrubPii(answerText);
  if (!qScrub.text || !aScrub.text) return false;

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
        question_text: qScrub.text.slice(0, 400),
        answer_text: aScrub.text.slice(0, 1200),
        verified_status: 'auto_verified',
        publish_to_forum: qScrub.canPublishToForum && aScrub.canPublishToForum,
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

function lessonCacheKey(lessonKey) {
  return `shantat:lesson:${String(lessonKey || '').slice(0, 160)}`;
}

function qaCacheKey(qaKey) {
  return `shantat:qa:${String(qaKey || '').slice(0, 180)}`;
}

async function setLessonCache(lessonKey, payload) {
  await cacheSet(lessonCacheKey(lessonKey), payload, {
    ttlSec: LESSON_CACHE_TTL_SEC,
    maxBytes: DEFAULT_MAX_BYTES,
  });
}

async function fetchLessonRagContext({ lessonSlug = '', lessonTitle = '', subjectId = '' }) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key || (!lessonSlug && !lessonTitle)) return { arrowMap: null, questions: [] };

  const headers = getSupabaseHeaders();
  const out = { arrowMap: null, questions: [] };

  const slug = String(lessonSlug || '').trim();
  const title = String(lessonTitle || '').trim();

  try {
    const mapFilter = slug
      ? `lesson_slug=eq.${encodeURIComponent(slug)}`
      : `lesson_title=eq.${encodeURIComponent(title)}`;
    const c1 = new AbortController();
    const t1 = setTimeout(() => c1.abort(), 3500);
    const mapRes = await fetch(
      `${baseUrl}/rest/v1/lesson_arrow_maps?${mapFilter}&select=lesson_title,center,nodes,flow,try_question&limit=1`,
      { method: 'GET', headers, signal: c1.signal }
    );
    clearTimeout(t1);
    if (mapRes.ok) {
      const rows = await mapRes.json();
      if (Array.isArray(rows) && rows[0]) out.arrowMap = rows[0];
    }
  } catch {
    // Non-blocking RAG lookup
  }

  try {
    if (slug) {
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 3500);
      const qRes = await fetch(
        `${baseUrl}/rest/v1/question_bank?lesson_slug=eq.${encodeURIComponent(slug)}&select=question_text,options,correct_index,hint_egyptian,difficulty,explanation&limit=8`,
        { method: 'GET', headers, signal: c2.signal }
      );
      clearTimeout(t2);
      if (qRes.ok) {
        const qRows = await qRes.json();
        if (Array.isArray(qRows)) {
          out.questions = qRows.map((q) => ({
            question: String(q.question_text || '').slice(0, 260),
            answer: Array.isArray(q.options) ? String(q.options[q.correct_index] || '').slice(0, 140) : '',
            hint: String(q.hint_egyptian || q.explanation || '').slice(0, 260),
            difficulty: q.difficulty || 'medium',
          })).filter((q) => q.question);
        }
      }
    }
  } catch {
    // Non-blocking RAG lookup
  }

  // Keep subject context clean
  if (subjectId) out.subjectId = String(subjectId).slice(0, 40);
  return out;
}

module.exports = {
  getSupabaseHeaders,
  fetchCachedLessonFromSupabase,
  saveCanonicalLessonToSupabase,
  listLessonsFromSupabase,
  deleteLessonFromSupabase,
  findCachedQaInSupabase,
  incrementQaAskCount,
  saveQaToSupabase,
  listForumQaFromSupabase,
  fetchLessonRagContext,
  lessonCacheKey,
  qaCacheKey,
  setLessonCache,
};
