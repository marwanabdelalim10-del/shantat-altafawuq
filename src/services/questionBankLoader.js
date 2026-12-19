// On-demand Question Bank Loader with in-memory session cache and V1 stage isolation.
// Uses explicit static `() => import(...)` entries so Metro/Expo can statically analyze chunks.
// Preparatory JSON files remain on disk for V2 but are intentionally excluded from V1 static imports.

import featureFlagsMod from '../config/featureFlags.js';

const FEATURE_FLAGS = featureFlagsMod?.FEATURE_FLAGS || featureFlagsMod || {};

const SECONDARY_TEXTBOOK_LOADERS = {
  '1sec_arabic': () => import('../data/questionBank/sec1_arabic_full.json'),
  '1sec_english': () => import('../data/questionBank/sec1_english_full.json'),
  '1sec_history': () => import('../data/questionBank/sec1_history_full.json'),
  '1sec_integrated_science': () => import('../data/questionBank/sec1_integrated_science_full.json'),
  '1sec_math': () => import('../data/questionBank/sec1_math_full.json'),
  '1sec_philosophy': () => import('../data/questionBank/sec1_philosophy_full.json'),
  '2sec_arabic': () => import('../data/questionBank/sec2_arabic_full.json'),
  '2sec_chemistry': () => import('../data/questionBank/sec2_chemistry_full.json'),
  '2sec_english': () => import('../data/questionBank/sec2_english_full.json'),
  '2sec_geography': () => import('../data/questionBank/sec2_geography_full.json'),
  '2sec_history': () => import('../data/questionBank/sec2_history_full.json'),
  '2sec_math': () => import('../data/questionBank/sec2_math_full.json'),
  '2sec_physics': () => import('../data/questionBank/sec2_physics_full.json'),
  '2sec_psychology': () => import('../data/questionBank/sec2_psychology_full.json'),
  '3sec_arabic': () => import('../data/questionBank/sec3_arabic_full.json'),
  '3sec_biology': () => import('../data/questionBank/sec3_biology_full.json'),
  '3sec_chemistry': () => import('../data/questionBank/sec3_chemistry_full.json'),
  '3sec_english': () => import('../data/questionBank/sec3_english_full.json'),
  '3sec_geography': () => import('../data/questionBank/sec3_geography_full.json'),
  '3sec_history': () => import('../data/questionBank/sec3_history_full.json'),
  '3sec_math': () => import('../data/questionBank/sec3_math_full.json'),
  '3sec_physics': () => import('../data/questionBank/sec3_physics_full.json'),
};

const sessionCache = Object.create(null);
const pendingLoads = new Map();
let verifiedSecondaryCache = null;
let verifiedSecondaryPending = null;

/**
 * Check whether a grade identifier belongs to the Preparatory stage.
 * @param {string} grade
 * @returns {boolean}
 */
export function isPrepGrade(grade) {
  return String(grade || '').trim().toLowerCase().endsWith('prep');
}

/**
 * Build canonical cache key for a grade + subject pair.
 * @param {string} grade
 * @param {string} subject
 * @returns {string}
 */
export function buildBankKey(grade, subject) {
  return `${String(grade || '').trim()}_${String(subject || '').trim()}`;
}

/**
 * Return list of active V1 question bank keys available in this bundle.
 * @returns {string[]}
 */
export function getSupportedBankKeys() {
  return Object.keys(SECONDARY_TEXTBOOK_LOADERS);
}

/**
 * Return whether a lazy loader exists for the requested grade/subject in the active stage.
 * @param {string} grade
 * @param {string} subject
 * @returns {boolean}
 */
export function hasQuestionBank(grade, subject) {
  if (isPrepGrade(grade) && !FEATURE_FLAGS.ENABLE_PREP_STAGE) return false;
  return Boolean(SECONDARY_TEXTBOOK_LOADERS[buildBankKey(grade, subject)]);
}

/**
 * Return whether the requested bank is already cached (or has no bank to load).
 * @param {string} grade
 * @param {string} subject
 * @returns {boolean}
 */
export function isQuestionBankLoaded(grade, subject) {
  if (isPrepGrade(grade) && !FEATURE_FLAGS.ENABLE_PREP_STAGE) return true;
  const key = buildBankKey(grade, subject);
  return Boolean(sessionCache[key]) || !SECONDARY_TEXTBOOK_LOADERS[key];
}

/**
 * Synchronously read an already-loaded bank from the client session cache.
 * @param {string} grade
 * @param {string} subject
 * @returns {object|Array|null}
 */
export function getCachedQuestionBank(grade, subject) {
  if (isPrepGrade(grade) && !FEATURE_FLAGS.ENABLE_PREP_STAGE) return null;
  return sessionCache[buildBankKey(grade, subject)] || null;
}

/**
 * Lazily load a single (grade, subject) textbook question bank with request deduplication.
 * Accepts an optional `customLoaders` map for unit testing.
 * @param {string} grade
 * @param {string} subject
 * @param {{ customLoaders?: Record<string, () => Promise<any>> }} [options]
 * @returns {Promise<object|Array|null>}
 */
export async function loadQuestionBank(grade, subject, options = {}) {
  if (isPrepGrade(grade) && !FEATURE_FLAGS.ENABLE_PREP_STAGE) return null;
  const key = buildBankKey(grade, subject);
  if (sessionCache[key]) return sessionCache[key];

  const loaders = options.customLoaders || SECONDARY_TEXTBOOK_LOADERS;
  const loader = loaders[key];
  if (!loader) return null;

  if (!pendingLoads.has(key)) {
    const task = Promise.resolve()
      .then(() => loader())
      .then((mod) => {
        const data = mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod;
        if (data !== null && data !== undefined) {
          sessionCache[key] = data;
        }
        return data || null;
      })
      .catch(() => null)
      .finally(() => {
        pendingLoads.delete(key);
      });
    pendingLoads.set(key, task);
  }

  return pendingLoads.get(key);
}

/**
 * Lazily load the verified Secondary MCQ bank once per session.
 * @returns {Promise<object|null>}
 */
export async function loadVerifiedSecondaryBank() {
  if (verifiedSecondaryCache) return verifiedSecondaryCache;
  if (!verifiedSecondaryPending) {
    verifiedSecondaryPending = import('../data/questionBank/verified_secondary.json')
      .then((mod) => {
        const data = mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod;
        verifiedSecondaryCache = data && typeof data === 'object' ? data : {};
        return verifiedSecondaryCache;
      })
      .catch(() => {
        verifiedSecondaryCache = {};
        return verifiedSecondaryCache;
      })
      .finally(() => {
        verifiedSecondaryPending = null;
      });
  }
  return verifiedSecondaryPending;
}

/**
 * Clear in-memory caches (useful for tests or memory pressure relief).
 */
export function clearQuestionBankCache() {
  for (const key of Object.keys(sessionCache)) {
    delete sessionCache[key];
  }
  pendingLoads.clear();
  verifiedSecondaryCache = null;
  verifiedSecondaryPending = null;
}

export { sessionCache as QUESTION_BANK_CACHE };
