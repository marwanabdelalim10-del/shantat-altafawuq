// Isolates Left-to-Right mathematical equations and chemical formulas inside Arabic RTL text
// using Unicode Bidirectional Isolation characters (LRI U+2066 ... PDI U+2069)
// so expressions like "F = m × a", "H₂SO₄", "x² + 2x = 0", or "10 m/s²" never invert in RTL.

const LRI = '\u2066';
const PDI = '\u2069';

// Matches formulas containing Latin variables/chemical symbols with operators, digits, or subscripts/superscripts
const FORMULA_RE =
  /(?:[A-Za-z0-9²³⁴⁵⁶⁷⁸⁹⁰₁₂₃₄₅₆₇₈₉₀]+(?:\s*[=+\-×÷*/^→⇌<>≤≥]\s*[A-Za-z0-9()²³⁴⁵⁶⁷⁸⁹⁰₁₂₃₄₅₆₇₈₉₀./]+)+)|(?:[A-Z][a-z]?(?:[₀-₉0-9]+|[A-Z][a-z]?[₀-₉0-9]*)+)/g;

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
