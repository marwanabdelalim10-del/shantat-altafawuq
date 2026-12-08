// Lazy-loaded index of all official MOE Preparatory & Secondary Textbook Question Banks
// Only catalog.json (~5 KB) is imported eagerly; each grade/subject JSON is loaded on demand via dynamic import().
import catalog from './catalog.json';

export const MOE_CATALOG = catalog;

// Runtime cache populated lazily per `${grade}_${subject}` key
export const FULL_TEXTBOOK_BANKS = {};

const pendingLoads = {};

const TEXTBOOK_LOADERS = {
  '1prep_arabic': () => import('./prep1_arabic_full.json'),
  '1prep_english': () => import('./prep1_english_full.json'),
  '1prep_ict': () => import('./prep1_ict_full.json'),
  '1prep_math': () => import('./prep1_math_full.json'),
  '1prep_science': () => import('./prep1_science_full.json'),
  '1prep_social': () => import('./prep1_social_full.json'),
  '2prep_arabic': () => import('./prep2_arabic_full.json'),
  '2prep_english': () => import('./prep2_english_full.json'),
  '2prep_ict': () => import('./prep2_ict_full.json'),
  '2prep_math': () => import('./prep2_math_full.json'),
  '2prep_science': () => import('./prep2_science_full.json'),
  '2prep_social': () => import('./prep2_social_full.json'),
  '3prep_arabic': () => import('./prep3_arabic_full.json'),
  '3prep_english': () => import('./prep3_english_full.json'),
  '3prep_ict': () => import('./prep3_ict_full.json'),
  '3prep_math': () => import('./prep3_math_full.json'),
  '3prep_science': () => import('./prep3_science_full.json'),
  '3prep_social': () => import('./prep3_social_full.json'),
  '1sec_arabic': () => import('./sec1_arabic_full.json'),
  '1sec_english': () => import('./sec1_english_full.json'),
  '1sec_history': () => import('./sec1_history_full.json'),
  '1sec_integrated_science': () => import('./sec1_integrated_science_full.json'),
  '1sec_math': () => import('./sec1_math_full.json'),
  '1sec_philosophy': () => import('./sec1_philosophy_full.json'),
  '2sec_arabic': () => import('./sec2_arabic_full.json'),
  '2sec_chemistry': () => import('./sec2_chemistry_full.json'),
  '2sec_english': () => import('./sec2_english_full.json'),
  '2sec_geography': () => import('./sec2_geography_full.json'),
  '2sec_history': () => import('./sec2_history_full.json'),
  '2sec_math': () => import('./sec2_math_full.json'),
  '2sec_physics': () => import('./sec2_physics_full.json'),
  '2sec_psychology': () => import('./sec2_psychology_full.json'),
  '3sec_arabic': () => import('./sec3_arabic_full.json'),
  '3sec_biology': () => import('./sec3_biology_full.json'),
  '3sec_chemistry': () => import('./sec3_chemistry_full.json'),
  '3sec_english': () => import('./sec3_english_full.json'),
  '3sec_geography': () => import('./sec3_geography_full.json'),
  '3sec_history': () => import('./sec3_history_full.json'),
  '3sec_math': () => import('./sec3_math_full.json'),
  '3sec_physics': () => import('./sec3_physics_full.json'),
};

export function hasTextbookBank(grade, subject) {
  return Boolean(TEXTBOOK_LOADERS[`${grade}_${subject}`]);
}

export function isTextbookBankLoaded(grade, subject) {
  const key = `${grade}_${subject}`;
  return Boolean(FULL_TEXTBOOK_BANKS[key]) || !TEXTBOOK_LOADERS[key];
}

export async function loadTextbookBank(grade, subject) {
  const key = `${grade}_${subject}`;
  if (FULL_TEXTBOOK_BANKS[key]) return FULL_TEXTBOOK_BANKS[key];
  const loader = TEXTBOOK_LOADERS[key];
  if (!loader) return null;
  if (!pendingLoads[key]) {
    pendingLoads[key] = loader()
      .then((mod) => {
        const data = mod?.default || mod;
        FULL_TEXTBOOK_BANKS[key] = data;
        delete pendingLoads[key];
        return data;
      })
      .catch(() => {
        delete pendingLoads[key];
        return null;
      });
  }
  return pendingLoads[key];
}

export function getTextbookBank(grade, subject) {
  return FULL_TEXTBOOK_BANKS[`${grade}_${subject}`] || null;
}
