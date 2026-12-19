// Lazy-loaded index of official MOE Question Banks for V1.
// Only catalog.json (~5 KB) is imported eagerly; each active (grade, subject) JSON is loaded
// on demand through src/services/questionBankLoader.js.
// Preparatory JSON files remain on disk for V2 and are excluded from V1 static imports.
import catalog from './catalog.json';
import {
  QUESTION_BANK_CACHE,
  hasQuestionBank,
  isQuestionBankLoaded,
  loadQuestionBank,
  getCachedQuestionBank,
} from '../../services/questionBankLoader';

export const MOE_CATALOG = catalog;
export const FULL_TEXTBOOK_BANKS = QUESTION_BANK_CACHE;

export function hasTextbookBank(grade, subject) {
  return hasQuestionBank(grade, subject);
}

export function isTextbookBankLoaded(grade, subject) {
  return isQuestionBankLoaded(grade, subject);
}

export async function loadTextbookBank(grade, subject) {
  return loadQuestionBank(grade, subject);
}

export function getTextbookBank(grade, subject) {
  return getCachedQuestionBank(grade, subject);
}
