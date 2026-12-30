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
import {
  PROGRAMMING_AI_1SEC_TERM1_CAMP,
  CURATED_PROG_1SEC_BANK_QUESTIONS,
} from './curatedProgrammingAI1SecCamp.js';
import {
  ISLAMIC_RELIGION_1SEC_TERM1_CAMP,
  CURATED_RELI_1SEC_BANK_QUESTIONS,
} from './curatedIslamicReligion1SecCamp.js';
import {
  PHYSICS_2SEC_TERM1_CAMP,
  CURATED_PHYS_2SEC_BANK_QUESTIONS,
} from './curatedPhysics2SecCamp.js';
import {
  CHEMISTRY_2SEC_TERM1_CAMP,
  CURATED_CHEM_2SEC_BANK_QUESTIONS,
} from './curatedChemistry2SecCamp.js';
import {
  MATH_2SEC_TERM1_CAMP,
  CURATED_MATH_2SEC_BANK_QUESTIONS,
} from './curatedMath2SecCamp.js';
import {
  ARABIC_2SEC_TERM1_CAMP,
  CURATED_ARAB_2SEC_BANK_QUESTIONS,
} from './curatedArabic2SecCamp.js';
import {
  ENGLISH_2SEC_TERM1_CAMP,
  CURATED_ENGL_2SEC_BANK_QUESTIONS,
} from './curatedEnglish2SecCamp.js';
import {
  BIOLOGY_2SEC_TERM1_CAMP,
  CURATED_BIOL_2SEC_BANK_QUESTIONS,
} from './curatedBiology2SecCamp.js';
import {
  HISTORY_2SEC_TERM1_CAMP,
  CURATED_HIST_2SEC_BANK_QUESTIONS,
} from './curatedHistory2SecCamp.js';
import {
  GEOGRAPHY_2SEC_TERM1_CAMP,
  CURATED_GEOG_2SEC_BANK_QUESTIONS,
} from './curatedGeography2SecCamp.js';
import {
  PSYCHOLOGY_2SEC_TERM1_CAMP,
  CURATED_PSYC_2SEC_BANK_QUESTIONS,
} from './curatedPsychology2SecCamp.js';

export const ALL_MASTERY_CAMPS = [
  INTEGRATED_SCIENCE_TERM1_CAMP,
  HISTORY_1SEC_TERM1_CAMP,
  PHILOSOPHY_1SEC_TERM1_CAMP,
  MATH_1SEC_TERM1_CAMP,
  ARABIC_1SEC_TERM1_CAMP,
  ENGLISH_1SEC_TERM1_CAMP,
  PROGRAMMING_AI_1SEC_TERM1_CAMP,
  ISLAMIC_RELIGION_1SEC_TERM1_CAMP,
  PHYSICS_2SEC_TERM1_CAMP,
  CHEMISTRY_2SEC_TERM1_CAMP,
  MATH_2SEC_TERM1_CAMP,
  ARABIC_2SEC_TERM1_CAMP,
  ENGLISH_2SEC_TERM1_CAMP,
  BIOLOGY_2SEC_TERM1_CAMP,
  HISTORY_2SEC_TERM1_CAMP,
  GEOGRAPHY_2SEC_TERM1_CAMP,
  PSYCHOLOGY_2SEC_TERM1_CAMP,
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
  programming_ai: 'programming_ai',
  prog: 'programming_ai',
  cs: 'programming_ai',
  islamic_religion: 'islamic_religion',
  religion: 'islamic_religion',
  reli: 'islamic_religion',
  physics: 'physics',
  phys: 'physics',
  chemistry: 'chemistry',
  chem: 'chemistry',
  biology: 'biology',
  biol: 'biology',
  geography: 'geography',
  geog: 'geography',
  psychology: 'psychology',
  psyc: 'psychology',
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
  if (campId === PROGRAMMING_AI_1SEC_TERM1_CAMP.campId) {
    return CURATED_PROG_1SEC_BANK_QUESTIONS;
  }
  if (campId === ISLAMIC_RELIGION_1SEC_TERM1_CAMP.campId) {
    return CURATED_RELI_1SEC_BANK_QUESTIONS;
  }
  if (campId === PHYSICS_2SEC_TERM1_CAMP.campId) {
    return CURATED_PHYS_2SEC_BANK_QUESTIONS;
  }
  if (campId === CHEMISTRY_2SEC_TERM1_CAMP.campId) {
    return CURATED_CHEM_2SEC_BANK_QUESTIONS;
  }
  if (campId === MATH_2SEC_TERM1_CAMP.campId) {
    return CURATED_MATH_2SEC_BANK_QUESTIONS;
  }
  if (campId === ARABIC_2SEC_TERM1_CAMP.campId) {
    return CURATED_ARAB_2SEC_BANK_QUESTIONS;
  }
  if (campId === ENGLISH_2SEC_TERM1_CAMP.campId) {
    return CURATED_ENGL_2SEC_BANK_QUESTIONS;
  }
  if (campId === BIOLOGY_2SEC_TERM1_CAMP.campId) {
    return CURATED_BIOL_2SEC_BANK_QUESTIONS;
  }
  if (campId === HISTORY_2SEC_TERM1_CAMP.campId) {
    return CURATED_HIST_2SEC_BANK_QUESTIONS;
  }
  if (campId === GEOGRAPHY_2SEC_TERM1_CAMP.campId) {
    return CURATED_GEOG_2SEC_BANK_QUESTIONS;
  }
  if (campId === PSYCHOLOGY_2SEC_TERM1_CAMP.campId) {
    return CURATED_PSYC_2SEC_BANK_QUESTIONS;
  }
  if (campId === INTEGRATED_SCIENCE_TERM1_CAMP.campId) {
    return CURATED_2027_BOOKLET_QUESTIONS;
  }
  return [];
}
