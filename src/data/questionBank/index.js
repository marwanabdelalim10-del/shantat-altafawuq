// Auto-generated index of all official MOE Preparatory & Secondary Textbook Question Banks
import catalog from './catalog.json';
import prep1_arabic from './prep1_arabic_full.json';
import prep1_english from './prep1_english_full.json';
import prep1_ict from './prep1_ict_full.json';
import prep1_math from './prep1_math_full.json';
import prep1_science from './prep1_science_full.json';
import prep1_social from './prep1_social_full.json';
import prep2_arabic from './prep2_arabic_full.json';
import prep2_english from './prep2_english_full.json';
import prep2_ict from './prep2_ict_full.json';
import prep2_math from './prep2_math_full.json';
import prep2_science from './prep2_science_full.json';
import prep2_social from './prep2_social_full.json';
import prep3_arabic from './prep3_arabic_full.json';
import prep3_english from './prep3_english_full.json';
import prep3_ict from './prep3_ict_full.json';
import prep3_math from './prep3_math_full.json';
import prep3_science from './prep3_science_full.json';
import prep3_social from './prep3_social_full.json';
import sec1_arabic from './sec1_arabic_full.json';
import sec1_english from './sec1_english_full.json';
import sec1_history from './sec1_history_full.json';
import sec1_integrated_science from './sec1_integrated_science_full.json';
import sec1_math from './sec1_math_full.json';
import sec1_philosophy from './sec1_philosophy_full.json';
import sec2_arabic from './sec2_arabic_full.json';
import sec2_chemistry from './sec2_chemistry_full.json';
import sec2_english from './sec2_english_full.json';
import sec2_geography from './sec2_geography_full.json';
import sec2_history from './sec2_history_full.json';
import sec2_math from './sec2_math_full.json';
import sec2_physics from './sec2_physics_full.json';
import sec2_psychology from './sec2_psychology_full.json';
import sec3_arabic from './sec3_arabic_full.json';
import sec3_biology from './sec3_biology_full.json';
import sec3_chemistry from './sec3_chemistry_full.json';
import sec3_english from './sec3_english_full.json';
import sec3_geography from './sec3_geography_full.json';
import sec3_history from './sec3_history_full.json';
import sec3_math from './sec3_math_full.json';
import sec3_physics from './sec3_physics_full.json';

export const MOE_CATALOG = catalog;
export const FULL_TEXTBOOK_BANKS = {
  '1prep_arabic': prep1_arabic,
  '1prep_english': prep1_english,
  '1prep_ict': prep1_ict,
  '1prep_math': prep1_math,
  '1prep_science': prep1_science,
  '1prep_social': prep1_social,
  '2prep_arabic': prep2_arabic,
  '2prep_english': prep2_english,
  '2prep_ict': prep2_ict,
  '2prep_math': prep2_math,
  '2prep_science': prep2_science,
  '2prep_social': prep2_social,
  '3prep_arabic': prep3_arabic,
  '3prep_english': prep3_english,
  '3prep_ict': prep3_ict,
  '3prep_math': prep3_math,
  '3prep_science': prep3_science,
  '3prep_social': prep3_social,
  '1sec_arabic': sec1_arabic,
  '1sec_english': sec1_english,
  '1sec_history': sec1_history,
  '1sec_integrated_science': sec1_integrated_science,
  '1sec_math': sec1_math,
  '1sec_philosophy': sec1_philosophy,
  '2sec_arabic': sec2_arabic,
  '2sec_chemistry': sec2_chemistry,
  '2sec_english': sec2_english,
  '2sec_geography': sec2_geography,
  '2sec_history': sec2_history,
  '2sec_math': sec2_math,
  '2sec_physics': sec2_physics,
  '2sec_psychology': sec2_psychology,
  '3sec_arabic': sec3_arabic,
  '3sec_biology': sec3_biology,
  '3sec_chemistry': sec3_chemistry,
  '3sec_english': sec3_english,
  '3sec_geography': sec3_geography,
  '3sec_history': sec3_history,
  '3sec_math': sec3_math,
  '3sec_physics': sec3_physics,
};

export function getTextbookBank(grade, subject) {
  return FULL_TEXTBOOK_BANKS[`${grade}_${subject}`] || null;
}
