// Pure helper utilities for Stage D pre-seeded lesson and question-bank CLI tooling.
// Never prints or logs secret values from `.env.local`.

const fs = require('node:fs');
const path = require('node:path');
const { buildLessonKey } = require('../../api/_lib/tutor/constants');
const { normalizeTutorMode } = require('../../api/_lib/tutor/personas');

function loadLocalEnvSafe(envPath = path.join(process.cwd(), '.env.local')) {
  if (!fs.existsSync(envPath)) return 0;
  const raw = fs.readFileSync(envPath, 'utf8');
  let loaded = 0;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
      loaded += 1;
    }
  }
  return loaded;
}

function normalizeLessonEntry(raw = {}, defaults = {}) {
  const gradeId = String(raw.gradeId || defaults.gradeId || '3sec').trim();
  const gradeName = String(raw.gradeName || defaults.gradeName || gradeId).trim();
  const subjectId = String(raw.subjectId || defaults.subjectId || 'general').trim();
  const subjectName = String(raw.subjectName || defaults.subjectName || subjectId).trim();
  const unitTitle = String(raw.unitTitle || defaults.unitTitle || '').trim();
  const lessonTitle = String(raw.lessonTitle || raw.title || '').trim();
  const lessonFacts = (Array.isArray(raw.lessonFacts) ? raw.lessonFacts : [])
    .map((f) => {
      if (typeof f === 'string') return { question: f.trim(), answer: '', hint: f.trim() };
      return {
        question: String(f?.question || '').trim(),
        answer: String(f?.answer || '').trim(),
        hint: String(f?.hint || '').trim(),
      };
    })
    .filter((f) => f.question || f.hint)
    .slice(0, 8);

  if (!lessonTitle) return null;
  return { gradeId, gradeName, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts };
}

function parseMarkdownCurriculum(markdownText = '', defaults = {}) {
  const lines = String(markdownText || '').split(/\r?\n/);
  const lessons = [];
  let currentUnit = String(defaults.unitTitle || '').trim();
  let currentLesson = null;

  const flushLesson = () => {
    if (!currentLesson) return;
    const normalized = normalizeLessonEntry(currentLesson, defaults);
    if (normalized) lessons.push(normalized);
    currentLesson = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('## ')) {
      flushLesson();
      currentLesson = {
        unitTitle: currentUnit,
        lessonTitle: trimmed.slice(3).trim(),
        lessonFacts: [],
      };
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushLesson();
      currentUnit = trimmed.slice(2).trim();
      continue;
    }
    if (currentLesson && /^[-*•]\s+/.test(trimmed)) {
      const bullet = trimmed.replace(/^[-*•]\s+/, '').trim();
      if (bullet) {
        currentLesson.lessonFacts.push({ question: bullet, answer: '', hint: bullet });
      }
    }
  }
  flushLesson();
  return lessons;
}

function parseSeedInputFile(filePath, defaults = {}) {
  const ext = path.extname(filePath).toLowerCase();
  const raw = fs.readFileSync(filePath, 'utf8');

  if (ext === '.md' || ext === '.markdown') {
    return {
      lessons: parseMarkdownCurriculum(raw, defaults),
      questions: [],
    };
  }

  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) {
    return {
      lessons: parsed.map((item) => normalizeLessonEntry(item, defaults)).filter(Boolean),
      questions: [],
    };
  }

  const fileDefaults = {
    gradeId: parsed.gradeId || defaults.gradeId,
    gradeName: parsed.gradeName || defaults.gradeName,
    subjectId: parsed.subjectId || defaults.subjectId,
    subjectName: parsed.subjectName || defaults.subjectName,
    unitTitle: parsed.unitTitle || defaults.unitTitle,
  };
  const lessons = (Array.isArray(parsed.lessons) ? parsed.lessons : [])
    .map((item) => normalizeLessonEntry(item, fileDefaults))
    .filter(Boolean);
  const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
  return { lessons, questions };
}

function buildSeedJobList({ lessons = [], modes = ['calm', 'fun', 'strict'] }) {
  const cleanModes = Array.from(
    new Set((Array.isArray(modes) && modes.length ? modes : ['calm']).map((m) => normalizeTutorMode(m)))
  );
  const jobs = [];
  const seenKeys = new Set();

  for (const lesson of Array.isArray(lessons) ? lessons : []) {
    if (!lesson?.lessonTitle) continue;
    for (const tutorMode of cleanModes) {
      const lessonKey = buildLessonKey({
        gradeId: lesson.gradeId,
        subjectId: lesson.subjectId,
        gradeName: lesson.gradeName,
        subjectName: lesson.subjectName,
        lessonTitle: lesson.lessonTitle,
        tutorMode,
      });
      if (seenKeys.has(lessonKey)) continue;
      seenKeys.add(lessonKey);
      jobs.push({ ...lesson, tutorMode, lessonKey });
    }
  }
  return jobs;
}

function validateSeedQuestionBank(questions = []) {
  const valid = [];
  const errors = [];
  (Array.isArray(questions) ? questions : []).forEach((q, idx) => {
    const label = `question[${idx}]`;
    if (!q || typeof q !== 'object') {
      errors.push(`${label}: invalid object`);
      return;
    }
    if (q.type !== 'choice') {
      errors.push(`${label}: type must be "choice"`);
      return;
    }
    if (typeof q.question !== 'string' || q.question.trim().length < 5) {
      errors.push(`${label}: missing or too short question text`);
      return;
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      errors.push(`${label}: options must have >= 2 choices`);
      return;
    }
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      errors.push(`${label}: invalid correctIndex`);
      return;
    }
    if (typeof q.hint !== 'string' || q.hint.trim().length < 5) {
      errors.push(`${label}: missing explanation/hint`);
      return;
    }
    valid.push(q);
  });
  return { valid, errors };
}

module.exports = {
  loadLocalEnvSafe,
  normalizeLessonEntry,
  parseMarkdownCurriculum,
  parseSeedInputFile,
  buildSeedJobList,
  validateSeedQuestionBank,
};
