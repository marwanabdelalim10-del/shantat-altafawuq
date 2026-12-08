// Post-export script for Expo SDK 58 Metro Web (non-Expo-Router):
// Sets Arabic RTL document attributes and injects Open Graph / Twitter Card meta tags into dist/index.html.
const fs = require('fs');
const path = require('path');

const distHtmlPath = path.join(process.cwd(), 'dist', 'index.html');
if (!fs.existsSync(distHtmlPath)) {
  console.error('dist/index.html not found. Run `npx expo export --platform web` first.');
  process.exit(1);
}

const SITE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://shantat-altafawuq.vercel.app';
const TITLE = 'شنطة التفوق — مذاكرتك لعبة وتحدّيك للمجموع النهائي';
const DESCRIPTION =
  'منصة تعليمية تفاعلية لطلاب الإعدادي والثانوية العامة والبكالوريا في مصر: أسئلة كتب الوزارة الرسمية، خريطة دروس متدرجة، غرف تحدّي خاصة مع أصدقائك، ومتابعة الالتزام اليومي.';
const OG_IMAGE = `${SITE_URL}/og-cover.png`;

const META_BLOCK = `
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/favicon.png" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="شنطة التفوق" />
    <meta name="description" content="${DESCRIPTION}" />
    <meta name="theme-color" content="#0F172A" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ar_EG" />
    <meta property="og:site_name" content="شنطة التفوق" />
    <meta property="og:url" content="${SITE_URL}" />
    <meta property="og:title" content="${TITLE}" />
    <meta property="og:description" content="${DESCRIPTION}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${TITLE}" />
    <meta name="twitter:description" content="${DESCRIPTION}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <style>
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus {
        -webkit-text-fill-color: inherit;
        transition: background-color 9999s ease-in-out 0s;
      }
    </style>`;

const SW_REGISTER_SCRIPT = `
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
      }
    </script>`;

let html = fs.readFileSync(distHtmlPath, 'utf8');
html = html.replace(/<html\s+lang="[^"]*">/i, '<html lang="ar" dir="rtl">');
if (!html.includes('property="og:title"')) {
  html = html.replace('</head>', `${META_BLOCK}\n  </head>`);
}
if (!html.includes("serviceWorker.register('/sw.js')")) {
  html = html.replace('</body>', `${SW_REGISTER_SCRIPT}\n  </body>`);
}
fs.writeFileSync(distHtmlPath, html, 'utf8');
console.log('Injected Arabic RTL + Open Graph & Twitter meta tags into dist/index.html');
