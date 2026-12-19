// PII Scrubber for Minors Privacy (Egypt Law 151/2020).
// Strips student emails, Egyptian mobile numbers, national IDs, device IDs, and personal tokens
// before Q&A content is cached in Redis/Supabase or exposed to forum views.

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Matches Egyptian mobile numbers (010/011/012/015 + 8 digits), optional +20 / 0020 prefix and separators
const EGYPT_MOBILE_RE = /(?:\+?20|0020)?[\s\-()]*0?1[0125](?:[\s\-()]*\d){8}\b/g;
// Matches Egyptian 14-digit National ID (starts with 2 or 3)
const NATIONAL_ID_RE = /\b[23]\d{13}\b/g;
// Matches app device IDs (dev_...) and generic long numeric phone strings
const DEVICE_ID_RE = /\bdev_[a-zA-Z0-9_]{6,}\b/gi;
const GENERIC_PHONE_RE = /(?:\+?\d[\d\s\-()]{9,}\d)/g;

function normalizeDigitsForScan(raw = '') {
  return String(raw || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Return true if text contains any detectable PII pattern (supports Arabic-Indic digits).
 * @param {string} text
 * @returns {boolean}
 */
function containsPii(text = '') {
  const normalized = normalizeDigitsForScan(text);
  if (!normalized) return false;
  EMAIL_RE.lastIndex = 0;
  EGYPT_MOBILE_RE.lastIndex = 0;
  NATIONAL_ID_RE.lastIndex = 0;
  DEVICE_ID_RE.lastIndex = 0;
  GENERIC_PHONE_RE.lastIndex = 0;
  return (
    EMAIL_RE.test(normalized) ||
    NATIONAL_ID_RE.test(normalized) ||
    EGYPT_MOBILE_RE.test(normalized) ||
    DEVICE_ID_RE.test(normalized) ||
    GENERIC_PHONE_RE.test(normalized)
  );
}

/**
 * Scrub student PII from text before caching or publishing.
 * Returns both cleaned text and whether redactions were applied.
 * @param {string} text
 * @returns {{ text: string, redacted: boolean, canPublishToForum: boolean }}
 */
function scrubPii(text = '') {
  const normalized = normalizeDigitsForScan(text);
  if (!normalized) {
    return { text: '', redacted: false, canPublishToForum: true };
  }

  let redacted = false;
  const mark = (replacement) => () => {
    redacted = true;
    return replacement;
  };

  const cleaned = normalized
    .replace(EMAIL_RE, mark('[بريد محذوف]'))
    .replace(DEVICE_ID_RE, mark('[معرف محذوف]'))
    .replace(NATIONAL_ID_RE, mark('[رقم قومي محذوف]'))
    .replace(EGYPT_MOBILE_RE, mark('[رقم هاتف محذوف]'))
    .replace(GENERIC_PHONE_RE, mark('[رقم محذوف]'))
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    text: cleaned,
    redacted,
    // Refuse automatic public forum publishing whenever student input originally contained PII
    canPublishToForum: !redacted,
  };
}

module.exports = {
  containsPii,
  scrubPii,
  normalizeDigitsForScan,
};
