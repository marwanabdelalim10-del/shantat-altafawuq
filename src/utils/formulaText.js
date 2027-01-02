// Converts raw LaTeX expressions ($...$, \frac, \sqrt, Greek symbols, ^, _) into clean
// readable Unicode math AND isolates Left-to-Right equations, formulas, and hyphenated
// terms (Cr-24, P-type, N-type, V_B, R = ρe × (L / A)) inside Arabic RTL text
// using Unicode Bidirectional Isolation characters (LRI U+2066 ... PDI U+2069).

const LRI = '\u2066';
const PDI = '\u2069';

const SUP_MAP = {
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻',
};
const SUB_MAP = {
  0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉',
};

const FRAC_PRETTY = {
  '1/2': '½',
  '1/3': '⅓',
  '2/3': '⅔',
  '1/4': '¼',
  '3/4': '¾',
};

function toSup(str) {
  return String(str || '').replace(/[0-9+-]/g, (c) => SUP_MAP[c] || c);
}

function toSub(str) {
  return String(str || '').replace(/[0-9]/g, (c) => SUB_MAP[c] || c);
}

/**
 * Clean raw LaTeX ($...$, \frac, \sqrt, Greek commands, ^, _) into crisp Unicode math.
 */
function cleanLatexToUnicode(input) {
  if (typeof input !== 'string' || !input) return '';
  let s = input;

  // Strip $...$, $$...$$, \(...\), \[...\] wrappers while keeping inner math
  s = s.replace(/\$\$([^$]+)\$\$/g, '$1').replace(/\$([^$]+)\$/g, '$1');
  s = s.replace(/\\\(([^)]+)\\\)/g, '$1').replace(/\\\[([^\]]+)\\\]/g, '$1');

  // Strip raw unit/internal tags if accidentally left in student text (e.g. "U01 + U02")
  s = s.replace(/\bU0[1-9]\s*(?:\+\s*U0[1-9]\s*)*/g, '').replace(/\\\s+([A-Za-z])/g, ' $1');

  // Fractions: \frac{a}{b} and shorthand \frac12
  s = s.replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, (_, a, b) => {
    const key = `${a.trim()}/${b.trim()}`;
    return FRAC_PRETTY[key] || `(${a.trim()} / ${b.trim()})`;
  });
  s = s.replace(/\\d?frac\s*([0-9A-Za-z])\s*([0-9A-Za-z])/g, (_, a, b) => {
    const key = `${a}/${b}`;
    return FRAC_PRETTY[key] || `(${a} / ${b})`;
  });

  // Roots & common commands
  s = s
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)')
    .replace(/\\sqrt\s*([0-9A-Za-z])/g, '√$1')
    .replace(/\\+times\b/g, '×')
    .replace(/\\+cdot\b/g, '·')
    .replace(/\\+div\b/g, '÷')
    .replace(/\\+pm\b/g, '±')
    .replace(/\\+leq?\b/g, '≤')
    .replace(/\\+geq?\b/g, '≥')
    .replace(/\\+neq?\b/g, '≠')
    .replace(/\\+approx\b/g, '≈')
    .replace(/\\+infty\b/g, '∞')
    .replace(/\\+rightleftharpoons\b/g, '⇌')
    .replace(/\\+(?:rightarrow|to)\b/g, '→')
    .replace(/\\+leftarrow\b/g, '←')
    .replace(/\\+pi\b/g, 'π')
    .replace(/\\+Omega\b/g, 'Ω')
    .replace(/\\+omega\b/g, 'ω')
    .replace(/\\+rho\b/g, 'ρ')
    .replace(/\\+Delta\b/g, 'Δ')
    .replace(/\\+Sigma\b/g, 'Σ')
    .replace(/\\+theta\b/g, 'θ')
    .replace(/\\+alpha\b/g, 'α')
    .replace(/\\+beta\b/g, 'β')
    .replace(/\\+gamma\b/g, 'γ')
    .replace(/\\+lambda\b/g, 'λ')
    .replace(/\\+mu\b/g, 'μ')
    .replace(/\\+circ\b/g, '°')
    .replace(/\\+text\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\+mathrm\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\+(?:left|right|quad|qquad|,|;|!)\b/g, ' ')
    .replace(/\\\s+/g, ' ')
    .replace(/\\+(kg|cm|mm|km|mg|mL|mol|atm|Hz|Pa|kJ|eV|g|m|L|s|N|J|W|V|A|C|K)\b/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\^°\s*([CFK]?)/g, '°$1');

  // Superscripts & subscripts (braced, unbraced numeric, and clean Arabic/Latin labels like v_rms / T_سطح)
  s = s.replace(/\^\{([0-9+-]+)\}/g, (_, g) => toSup(g));
  s = s.replace(/\^([0-9+-])/g, (_, g) => toSup(g));
  s = s.replace(/_\{([0-9]+)\}/g, (_, g) => toSub(g));
  s = s.replace(/_([0-9]+)/g, (_, g) => toSub(g));
  s = s.replace(/\bv_rms\b/gi, 'v(rms)');
  s = s.replace(/\bv_esc\b/gi, 'v(esc)');
  s = s.replace(/\bv_e\b/g, 'v(إفلات)');
  s = s.replace(/\bT_surface\b/g, 'T(سطح)');
  s = s.replace(/\bT_h\b/g, 'T(h)');
  s = s.replace(/\bh_km\b/g, 'h(km)');
  s = s.replace(/\bΔT_K\b/g, 'ΔT(K)');
  s = s.replace(/\bΔt_C\b/g, 'Δt(°C)');
  s = s.replace(/\bΔt_F\b/g, 'Δt(°F)');
  s = s.replace(/\bT_K\b/g, 'T(K)');
  s = s.replace(/\bt_C\b/g, 't(°C)');
  s = s.replace(/\bt_F\b/g, 't(°F)');
  s = s.replace(/\bt_f\b/g, 't(نهائية)');
  s = s.replace(/_\{([A-Za-z]+)\}/g, '_$1');
  s = s.replace(/_\{([^}]+)\}/g, '($1)');
  s = s.replace(/([A-Za-zρΔ])_([\u0600-\u06FF]+)/g, '$1 ($2)');
  s = s.replace(/\s{2,}/g, ' ');

  return s;
}

const SYM = 'A-Za-z0-9ρΔΣΩπλμθστωαβγδεζηκνξφψχ√½⅓⅔¼¾°()²³⁴⁵⁶⁷⁸⁹⁰¹⁺⁻₁₂₃₄₅₆₇₈₉₀_./';

// Matches:
// 1. Equations/expressions with operators (R = ρe × (L / A), R_eq = R / n = 12 / 3 = 4)
// 2. Hyphenated English/chemical tokens (Cr-24, Fe-26, P-type, N-type)
// 3. Chemical formulas & subscripted identifiers (H₂SO₄, V_B, Fe₂O₃)
const FORMULA_RE = new RegExp(
  `(?:[${SYM}]+(?:\\s*[=+\\-×÷*/^→⇌<>≤≥·≈±]\\s*[${SYM}]+)+)` +
    `|(?:[A-Za-z]+-[A-Za-z0-9]+)` +
    `|(?:[A-Z][a-z]?(?:[₀-₉0-9]+|_[A-Za-z0-9]+|[A-Z][a-z]?[₀-₉0-9]*)+)`,
  'g'
);

function formatFormulaText(input) {
  if (typeof input !== 'string' || !input) return input || '';
  const cleaned = cleanLatexToUnicode(input);
  // Skip BiDi wrapping if already isolated or pure LTR (no Arabic characters)
  if (cleaned.includes(LRI) || !/[\u0600-\u06FF]/.test(cleaned)) return cleaned;
  return cleaned.replace(FORMULA_RE, (match) => `${LRI}${match}${PDI}`);
}

module.exports = {
  LRI,
  PDI,
  cleanLatexToUnicode,
  formatFormulaText,
};
