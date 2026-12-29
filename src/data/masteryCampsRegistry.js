// Unified Registry for 4-Part Mastery Review Camps across all grades & subjects
// Pure JS (Zero JSX) so Node tests & runtime screens import cleanly.

import { INTEGRATED_SCIENCE_TERM1_CAMP } from './curatedIntegratedScienceCamp.js';
import { CURATED_2027_BOOKLET_QUESTIONS } from './scie150BankHelper.js';
import {
  HISTORY_1SEC_TERM1_CAMP,
  CURATED_HIST_1SEC_BANK_QUESTIONS,
} from './curatedHistory1SecCamp.js';
import {
  PHILOSOPHY_1SEC_TERM1_CAMP,
  CURATED_PHIL_1SEC_BANK_QUESTIONS,
} from './curatedPhilosophy1SecCamp.js';
import {
  MATH_1SEC_TERM1_CAMP,
  CURATED_MATH_1SEC_BANK_QUESTIONS,
} from './curatedMath1SecCamp.js';
import {
  ARABIC_1SEC_TERM1_CAMP,
  CURATED_ARAB_1SEC_BANK_QUESTIONS,
} from './curatedArabic1SecCamp.js';
import {
  ENGLISH_1SEC_TERM1_CAMP,
  CURATED_ENGL_1SEC_BANK_QUESTIONS,
} from './curatedEnglish1SecCamp.js';

export const ALL_MASTERY_CAMPS = [
  INTEGRATED_SCIENCE_TERM1_CAMP,
  HISTORY_1SEC_TERM1_CAMP,
  PHILOSOPHY_1SEC_TERM1_CAMP,
  MATH_1SEC_TERM1_CAMP,
  ARABIC_1SEC_TERM1_CAMP,
  ENGLISH_1SEC_TERM1_CAMP,
];

const NORMALIZE_SUBJ_MAP = {
  integrated_science: 'integrated_science',
  science: 'integrated_science',
  scie: 'integrated_science',
  history: 'history',
  hist: 'history',
  philosophy: 'philosophy',
  phil: 'philosophy',
  math: 'math',
  arabic: 'arabic',
  arab: 'arabic',
  english: 'english',
  engl: 'english',
};

export function getMasteryCampForSubject(gradeId = '', subjectId = '') {
  const g = String(gradeId || '').toLowerCase().trim();
  const rawS = String(subjectId || '').toLowerCase().trim();
  const s = NORMALIZE_SUBJ_MAP[rawS] || rawS;
  if (!g || !s) return null;

  for (const camp of ALL_MASTERY_CAMPS) {
    const gradeMatch = (camp.gradeIds || []).some((gid) => g === gid || g.includes(gid));
    if (gradeMatch && camp.subjectId === s) {
      return camp;
    }
  }
  return null;
}

export function getCuratedBankQuestionsForCamp(campId = '') {
  if (campId === HISTORY_1SEC_TERM1_CAMP.campId) {
    return CURATED_HIST_1SEC_BANK_QUESTIONS;
  }
  if (campId === PHILOSOPHY_1SEC_TERM1_CAMP.campId) {
    return CURATED_PHIL_1SEC_BANK_QUESTIONS;
  }
  if (campId === MATH_1SEC_TERM1_CAMP.campId) {
    return CURATED_MATH_1SEC_BANK_QUESTIONS;
  }
  if (campId === ARABIC_1SEC_TERM1_CAMP.campId) {
    return CURATED_ARAB_1SEC_BANK_QUESTIONS;
  }
  if (campId === ENGLISH_1SEC_TERM1_CAMP.campId) {
    return CURATED_ENGL_1SEC_BANK_QUESTIONS;
  }
  if (campId === INTEGRATED_SCIENCE_TERM1_CAMP.campId) {
    return CURATED_2027_BOOKLET_QUESTIONS;
  }
  return [];
}
