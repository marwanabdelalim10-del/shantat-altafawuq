// Strict CORS allowlist helper shared across Vercel serverless API handlers.
// Never emits `Access-Control-Allow-Origin: *`.

const DEV_LOCAL_ORIGINS = [
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function normalizeOrigin(raw = '') {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

function isProductionEnv() {
  return String(process.env.VERCEL_ENV || '').trim().toLowerCase() === 'production';
}

/**
 * Build the explicit CORS origin allowlist from environment configuration.
 * Localhost and preview origins are allowed ONLY outside production.
 * @returns {Set<string>}
 */
function getAllowedOrigins() {
  const allow = new Set();

  const publicUrl = normalizeOrigin(process.env.PUBLIC_APP_URL);
  if (publicUrl) allow.add(publicUrl);

  const prodVercelUrl = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  if (prodVercelUrl) {
    const normalizedProd = normalizeOrigin(
      prodVercelUrl.startsWith('http://') || prodVercelUrl.startsWith('https://')
        ? prodVercelUrl
        : `https://${prodVercelUrl}`
    );
    if (normalizedProd) allow.add(normalizedProd);
  }
  allow.add('https://shantat-altafawuq.vercel.app');

  const extra = String(process.env.ALLOWED_ORIGINS || '').split(',');
  for (const item of extra) {
    const normalized = normalizeOrigin(item);
    if (normalized) allow.add(normalized);
  }

  if (!isProductionEnv()) {
    for (const devOrigin of DEV_LOCAL_ORIGINS) {
      allow.add(devOrigin);
    }
    const previewEnvUrls = [
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      'https://shantat-altafawuq-git-preview-v2-release-marwanabdelalim10-3937.vercel.app',
    ];
    for (const rawPreview of previewEnvUrls) {
      const val = String(rawPreview || '').trim();
      if (!val) continue;
      const normalizedPreview = normalizeOrigin(
        val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`
      );
      if (normalizedPreview) allow.add(normalizedPreview);
    }
  }

  return allow;
}

/**
 * Apply strict CORS headers and reject disallowed origins with HTTP 403.
 * Returns `true` when the request may continue, or `false` if the response was already ended.
 * @param {object} req
 * @param {object} res
 * @param {{ methods?: string, headers?: string }} [options]
 * @returns {boolean}
 */
function applyCors(req, res, options = {}) {
  const methods = options.methods || 'POST, OPTIONS';
  const headers = options.headers || 'Content-Type, Authorization';

  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', headers);

  const originHeader = String(req?.headers?.origin || '').trim();
  const isPreflight = String(req?.method || '').toUpperCase() === 'OPTIONS';

  if (!originHeader) {
    // Same-origin or server-to-server requests do not include an Origin header.
    if (isPreflight) {
      res.status(204).end();
      return false;
    }
    return true;
  }

  const normalized = normalizeOrigin(originHeader);
  const allowlist = getAllowedOrigins();
  const reqHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').trim().toLowerCase();
  const sameHostOrigin = reqHost ? normalizeOrigin(`https://${reqHost}`) : '';
  const isSamePreviewHost = !isProductionEnv() && Boolean(sameHostOrigin && normalized === sameHostOrigin);
  if (!normalized || (!allowlist.has(normalized) && !isSamePreviewHost)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return false;
  }

  res.setHeader('Access-Control-Allow-Origin', normalized);
  if (isPreflight) {
    res.status(204).end();
    return false;
  }
  return true;
}

module.exports = {
  applyCors,
  getAllowedOrigins,
  normalizeOrigin,
  isProductionEnv,
};
