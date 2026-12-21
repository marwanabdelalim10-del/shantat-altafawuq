// Isolates Left-to-Right mathematical equations, Greek/scientific symbols, chemical formulas,
// subscripted identifiers (R_eq, V_B), and English hyphenated terms (P-type, N-type) inside Arabic RTL text
// using Unicode Bidirectional Isolation characters (LRI U+2066 ... PDI U+2069).

const LRI = '\u2066';
const PDI = '\u2069';

const SYM = 'A-Za-z0-9ρΔΣΩπλμθστωαβγδεζηκνξφψχ()²³⁴⁵⁶⁷⁸⁹⁰₁₂₃₄₅₆₇₈₉₀_./';

// Matches:
// 1. Equations/expressions with operators (e.g., R = ρe × (L / A), R_eq = R / n = 12 / 3 = 4)
// 2. Hyphenated English scientific terms (e.g., P-type, N-type, sp3-hybrid)
// 3. Chemical formulas & subscripted identifiers (e.g., H₂SO₄, V_B, Fe₂O₃)
const FORMULA_RE = new RegExp(
  `(?:[${SYM}]+(?:\\s*[=+\\-×÷*/^→⇌<>≤≥·]\\s*[${SYM}]+)+)` +
    `|(?:[A-Za-z]+-[A-Za-z0-9]+)` +
    `|(?:[A-Z][a-z]?(?:[₀-₉0-9]+|_[A-Za-z0-9]+|[A-Z][a-z]?[₀-₉0-9]*)+)`,
  'g'
);

function formatFormulaText(input) {
  if (typeof input !== 'string' || !input) return input || '';
  // Skip if already isolated or pure LTR (no Arabic characters)
  if (input.includes(LRI) || !/[\u0600-\u06FF]/.test(input)) return input;
  return input.replace(FORMULA_RE, (match) => `${LRI}${match}${PDI}`);
}

module.exports = {
  LRI,
  PDI,
  formatFormulaText,
};
