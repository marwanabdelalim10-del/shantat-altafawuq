// Pure Style 2 ("استوديو اللافندر الفاخر" — Layered Glassbook Magazine) branded PDF HTML generator.
// Zero React/RN imports so unit tests can run directly in Node. All dynamic values are HTML-escaped.

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const DEFAULT_MASCOT_SRC = '/mascot-3d.png';

export function escapeHtml(raw = '') {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseStyles() {
  return `
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Cairo", "Segoe UI", Tahoma, Arial, sans-serif;
      background: #FFFFFF;
      color: #181336;
      direction: rtl;
    }
    .sheet { position: relative; max-width: 794px; margin: 0 auto; background: #FFFFFF; overflow: hidden; }
    .watermark {
      position: fixed;
      inset: 0;
      pointer-events: none;
      opacity: 0.035;
      display: flex;
      flex-wrap: wrap;
      align-content: space-around;
      justify-content: space-around;
      transform: rotate(-22deg) scale(1.2);
      z-index: 0;
      font-size: 26px;
      font-weight: 900;
      color: #7C3AED;
    }
    .content { position: relative; z-index: 1; }
    .mag-hero {
      background:
        radial-gradient(circle at 18% 25%, rgba(34, 211, 238, 0.42), transparent 44%),
        radial-gradient(circle at 86% 18%, rgba(167, 139, 250, 0.45), transparent 48%),
        linear-gradient(128deg, #1E1145 0%, #4C1D95 52%, #0E7490 100%);
      color: #FFFFFF;
      padding: 20px 24px;
      border-radius: 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 16px;
    }
    .badge {
      display: inline-block;
      background: rgba(255,255,255,0.2);
      border: 1px solid rgba(255,255,255,0.35);
      border-radius: 999px;
      padding: 3px 11px;
      font-size: 11px;
      font-weight: 800;
      margin-left: 6px;
    }
    .badge-cyan { background: rgba(34,211,238,0.24); border-color: rgba(165,243,252,0.5); }
    .hero-title { margin: 8px 0 4px; font-size: 22px; font-weight: 900; line-height: 1.3; }
    .hero-sub { margin: 0; font-size: 12px; color: #EDE9FE; font-weight: 600; }
    .mascot-stage {
      position: relative;
      width: 112px;
      text-align: center;
      flex-shrink: 0;
    }
    .mag-halo {
      position: absolute;
      inset: -6px;
      border-radius: 999px;
      background: radial-gradient(circle, rgba(167,139,250,0.55) 0%, rgba(34,211,238,0.25) 52%, transparent 72%);
    }
    .mascot-img {
      position: relative;
      z-index: 1;
      width: 96px;
      height: 96px;
      object-fit: contain;
      filter: drop-shadow(0 8px 14px rgba(15, 10, 40, 0.35));
    }
    .mascot-pill {
      position: relative;
      z-index: 2;
      margin-top: 2px;
      background: rgba(255,255,255,0.95);
      color: #4C1D95;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 10px;
      font-weight: 900;
      display: inline-block;
    }
    .mag-chalk {
      background:
        radial-gradient(circle at 80% 10%, rgba(124, 58, 237, 0.32), transparent 50%),
        linear-gradient(145deg, #121536 0%, #0A0D24 100%);
      color: #FFFFFF;
      border-radius: 16px;
      padding: 14px 18px;
      border: 1px solid rgba(167, 139, 250, 0.38);
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .chalk-title { font-size: 13px; font-weight: 900; color: #67E8F9; margin: 0 0 8px; }
    .chalk-list { margin: 0; padding-right: 18px; font-size: 12.5px; line-height: 1.75; }
    .card {
      background: #FFFFFF;
      border: 1px solid #DDD6FE;
      border-radius: 14px;
      padding: 12px 14px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .card-soft { background: #F5F3FF; border-color: #C4B5FD; }
    .card-ok { background: #ECFDF5; border-color: #6EE7B7; }
    .card-err { background: #FFF1F2; border-color: #FDA4AF; }
    .card-trap { background: #FFFBEB; border: 1.5px solid #FCD34D; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .meta-box {
      background: #F5F3FF;
      border: 1px solid #DDD6FE;
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 11.5px;
      font-weight: 800;
      color: #2D1B69;
    }
    .q-title { font-size: 13px; font-weight: 900; color: #1E1145; margin: 0 0 8px; line-height: 1.5; }
    .opts-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 12px; }
    .opt-row { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 700; color: #334155; }
    .bubble {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: 1.6px solid #7C3AED;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 900;
      color: #4C1D95;
      background: #FFFFFF;
      flex-shrink: 0;
    }
    .bubble-ok { background: #10B981; border-color: #059669; color: #FFFFFF; }
    .bubble-err { background: #E11D48; border-color: #BE123C; color: #FFFFFF; }
    .score-pill {
      background: #FFFFFF;
      color: #047857;
      border-radius: 14px;
      padding: 8px 14px;
      text-align: center;
      font-weight: 900;
      min-width: 78px;
    }
    .score-pill .big { font-size: 22px; line-height: 1.1; }
    .score-pill .sm { font-size: 11px; }
    .hint-box {
      margin-top: 7px;
      background: #FFFFFF;
      border-radius: 9px;
      border: 1px solid #E2E8F0;
      padding: 6px 10px;
      font-size: 11.5px;
      font-weight: 600;
      color: #334155;
      line-height: 1.55;
    }
    .kw-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 8px; }
    .kw-item { background: #ECFEFF; border: 1px solid #A5F3FC; border-radius: 10px; padding: 7px 10px; font-size: 11.5px; }
    .formula-ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }
    .footer {
      margin-top: 14px;
      background: #1E1145;
      color: #EDE9FE;
      border-radius: 12px;
      padding: 9px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 800;
      page-break-inside: avoid;
    }
  `;
}

function wrapDocument({ title, badgeA, badgeB, heroTitle, heroSub, mascotCaption, mascotSrc, rightExtraHtml = '', bodyHtml, footerRight }) {
  const safeMascot = escapeHtml(mascotSrc || DEFAULT_MASCOT_SRC);
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>${getBaseStyles()}</style>
</head>
<body>
  <div class="sheet">
    <div class="watermark">
      <span>شنطة التفوق • سَند AI</span><span>شنطة التفوق • سَند AI</span>
      <span>شنطة التفوق • سَند AI</span><span>شنطة التفوق • سَند AI</span>
      <span>شنطة التفوق • سَند AI</span><span>شنطة التفوق • سَند AI</span>
    </div>
    <div class="content">
      <header class="mag-hero">
        <div style="flex:1;min-width:0;">
          <div>
            <span class="badge">${escapeHtml(badgeA)}</span>
            ${badgeB ? `<span class="badge badge-cyan">${escapeHtml(badgeB)}</span>` : ''}
          </div>
          <h1 class="hero-title">${escapeHtml(heroTitle)}</h1>
          <p class="hero-sub">${escapeHtml(heroSub)}</p>
        </div>
        ${rightExtraHtml}
        <div class="mascot-stage">
          <div class="mag-halo"></div>
          <img class="mascot-img" src="${safeMascot}" alt="بروفيسور شنطة" onerror="this.style.display='none'" />
          <div class="mascot-pill">${escapeHtml(mascotCaption)}</div>
        </div>
      </header>
      ${bodyHtml}
      <footer class="footer">
        <span>شنطة التفوق • استوديو اللافندر الفاخر</span>
        <span style="color:#67E8F9;">${escapeHtml(footerRight)}</span>
      </footer>
    </div>
  </div>
</body>
</html>`;
}

function modeLabelAr(mode) {
  if (mode === 'fun') return 'مرح 😄';
  if (mode === 'strict') return 'حازم 🔥';
  return 'هادي 🧘';
}

export function buildLessonPdfHtml({
  gradeName = 'الثانوية العامة',
  subjectName = 'المادة',
  unitTitle = '',
  lessonTitle = 'الدرس',
  tutorMode = 'calm',
  openingText = null,
  segments = [],
  mascotSrc = DEFAULT_MASCOT_SRC,
}) {
  const openingHtml = openingText
    ? openingText.kind === 'poetry' && Array.isArray(openingText.verses)
      ? `<section class="card card-soft" style="margin-bottom:14px;">
           <div style="font-size:13px;font-weight:900;color:#4C1D95;margin-bottom:8px;">📖 ${escapeHtml(openingText.title || lessonTitle)}</div>
           ${openingText.verses
             .map(
               (v) =>
                 `<div style="display:flex;justify-content:space-around;gap:14px;padding:5px 0;border-bottom:1px solid #DDD6FE;font-size:13px;font-weight:800;color:#1E1145;">
                    <span>${escapeHtml(v.first || '')}</span>
                    <span>${escapeHtml(v.second || '')}</span>
                  </div>`
             )
             .join('')}
         </section>`
      : `<section class="card card-soft" style="margin-bottom:14px;">
           <div style="font-size:13px;font-weight:900;color:#4C1D95;margin-bottom:6px;">📖 ${escapeHtml(openingText.title || lessonTitle)}</div>
           <p style="margin:0;font-size:12.5px;line-height:1.9;font-weight:700;color:#1E1145;">${escapeHtml(openingText.body || '')}</p>
         </section>`
    : '';

  const segsHtml = (Array.isArray(segments) ? segments : [])
    .map((seg, idx) => {
      const beats = Array.isArray(seg?.beatExplanations) ? seg.beatExplanations : [];
      const points = (Array.isArray(seg?.boardPoints) ? seg.boardPoints : [])
        .map((p, pi) => {
          const note = beats[pi]
            ? `<div style="margin-top:4px;padding:5px 9px;border-radius:8px;background:rgba(251,146,60,0.14);border-right:3px solid #FB923C;font-size:11.5px;color:#FEF3C7;line-height:1.65;"><strong>توضيح سَند:</strong> ${escapeHtml(beats[pi])}</div>`
            : '';
          return `<li style="margin-bottom:8px;">${escapeHtml(p)}${note}</li>`;
        })
        .join('');
      const kws = (Array.isArray(seg?.examKeywords) ? seg.examKeywords : [])
        .map((k) => `<div class="kw-item"><strong>${escapeHtml(k.clue)}:</strong> ${escapeHtml(k.action)}</div>`)
        .join('');
      const trap =
        seg?.trapWrong && seg?.trapRight
          ? `<div class="card card-trap">
               <div style="font-size:12px;font-weight:900;color:#B45309;margin-bottom:4px;">💎 لمحة المتفوقين وتفرقة الـ 10 ثواني</div>
               <div style="font-size:11.5px;color:#9F1239;font-weight:700;">✕ تشتت شائع لتجنبه: ${escapeHtml(seg.trapWrong)}</div>
               <div style="font-size:11.5px;color:#047857;font-weight:800;margin-top:3px;">✓ مفتاح الدرجة النهائية: ${escapeHtml(seg.trapRight)}</div>
             </div>`
          : '';
      return `
        <section class="mag-chalk">
          <div class="chalk-title">${idx + 1}. ${escapeHtml(seg?.boardTitle || seg?.title || `فقرة ${idx + 1}`)}</div>
          <ul class="chalk-list">${points}</ul>
        </section>
        ${kws ? `<div class="kw-grid">${kws}</div>` : ''}
        ${trap}
      `;
    })
    .join('');

  return wrapDocument({
    title: `السبورة الشاملة لدرس ${lessonTitle} — شنطة التفوق`,
    badgeA: 'السبورة الشاملة PDF',
    badgeB: `${subjectName} • ${gradeName}`,
    heroTitle: lessonTitle,
    heroSub: `${unitTitle ? `${unitTitle} • ` : ''}أسلوب الشرح: ${modeLabelAr(tutorMode)}`,
    mascotCaption: 'السبورة الكاملة معك!',
    mascotSrc,
    bodyHtml: (openingHtml + segsHtml) || `<div class="card card-soft">لم يتم تحميل فقرات الدرس بعد.</div>`,
    footerRight: 'نسخة الطالب المعتمدة • سَند AI',
  });
}

function renderBlankQuestionsHtml(questions = []) {
  return (Array.isArray(questions) ? questions : [])
    .map((q, idx) => {
      const opts = (Array.isArray(q?.options) ? q.options : [])
        .map((opt, oi) => `<div class="opt-row"><span class="bubble">${LETTERS[oi] || oi + 1}</span><span>${escapeHtml(opt)}</span></div>`)
        .join('');
      return `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <p class="q-title">${idx + 1}. ${escapeHtml(q?.question || '')}</p>
            ${q?.difficulty ? `<span style="font-size:10.5px;font-weight:800;color:#5B21B6;background:#EDE9FE;border-radius:999px;padding:2px 8px;white-space:nowrap;">${escapeHtml(q.difficulty)}</span>` : ''}
          </div>
          <div class="opts-grid">${opts}</div>
        </div>
      `;
    })
    .join('');
}

export function buildHomeworkBeforePdfHtml({
  studentName = '',
  gradeName = 'الثانوية العامة',
  subjectName = 'المادة',
  lessonTitle = 'الدرس',
  questions = [],
  mascotSrc = DEFAULT_MASCOT_SRC,
}) {
  const count = Array.isArray(questions) ? questions.length : 0;
  const metaHtml = `
    <div class="meta-grid">
      <div class="meta-box">اسم الطالب: ${escapeHtml(studentName || '........................')}</div>
      <div class="meta-box">التاريخ: ...... / ...... / 2026</div>
      <div class="meta-box">الدرجة: _____ / ${count}</div>
    </div>
  `;
  return wrapDocument({
    title: `واجب ${lessonTitle} (قبل الحل) — شنطة التفوق`,
    badgeA: `واجب الدرس (قبل الحل) • ${count} سؤال`,
    badgeB: `${subjectName} • ${gradeName}`,
    heroTitle: `واجب: ${lessonTitle}`,
    heroSub: 'حل الأسئلة بهدوء، ثم سلّم الواجب على المنصة للحصول على نموذج الإجابة وتحليل الثغرات فورًا.',
    mascotCaption: 'بالتوفيق يا بطل!',
    mascotSrc,
    bodyHtml: `${metaHtml}${renderBlankQuestionsHtml(questions)}`,
    footerRight: `ورقة تدريب غير محلولة • ${count} سؤال`,
  });
}

export function buildExamPdfHtml({
  studentName = '',
  gradeName = 'الثانوية العامة',
  subjectName = 'المادة',
  lessonTitle = 'الدرس',
  questions = [],
  passPercent = 70,
  mascotSrc = DEFAULT_MASCOT_SRC,
}) {
  const count = Array.isArray(questions) ? questions.length : 0;
  const metaHtml = `
    <div class="meta-grid">
      <div class="meta-box">اسم الطالب: ${escapeHtml(studentName || '........................')}</div>
      <div class="meta-box">شرط النجاح: ${Number(passPercent) || 70}% فأعلى</div>
      <div class="meta-box">الدرجة: _____ / ${count}</div>
    </div>
  `;
  return wrapDocument({
    title: `امتحان ${lessonTitle} — شنطة التفوق`,
    badgeA: `امتحان الانتقال الرسمي • ${count} أسئلة`,
    badgeB: `${subjectName} • ${gradeName}`,
    heroTitle: `امتحان: ${lessonTitle}`,
    heroSub: 'اقرأ رأس السؤال للنهاية وحدّد الوحدات أو العلامات قبل تظليل الإجابة الصحيحة.',
    mascotCaption: 'ركّز في كل كلمة!',
    mascotSrc,
    bodyHtml: `${metaHtml}${renderBlankQuestionsHtml(questions)}`,
    footerRight: `امتحان الانتقال • نجاح ${Number(passPercent) || 70}%`,
  });
}

export function buildAssessmentAfterPdfHtml({
  studentName = '',
  gradeName = 'الثانوية العامة',
  subjectName = 'المادة',
  lessonTitle = 'الدرس',
  questions = [],
  answers = {},
  analysis = null,
  mascotSrc = DEFAULT_MASCOT_SRC,
}) {
  const scorePct = Number(analysis?.scorePercent || 0);
  const correct = Number(analysis?.correctCount || 0);
  const total = Number(analysis?.totalCount || questions.length || 0);
  const scoreBadge = `
    <div class="score-pill">
      <div class="big">${scorePct}%</div>
      <div class="sm">${correct} / ${total}</div>
    </div>
  `;
  const summaryHtml = `
    <div class="card ${analysis?.passed === false ? 'card-trap' : 'card-ok'}">
      <div style="font-size:13.5px;font-weight:900;margin-bottom:4px;">${escapeHtml(analysis?.headline || 'تحليل مستواك')}</div>
      <div style="font-size:12px;font-weight:600;line-height:1.6;">${escapeHtml(analysis?.supportiveNote || '')}</div>
      ${studentName ? `<div style="font-size:11px;font-weight:800;margin-top:5px;color:#334155;">الطالب: ${escapeHtml(studentName)}</div>` : ''}
    </div>
  `;

  const itemsHtml = (Array.isArray(questions) ? questions : [])
    .map((q, idx) => {
      const picked = answers && idx in answers ? answers[idx] : null;
      const isOk = picked === q.correctIndex;
      const opts = (Array.isArray(q?.options) ? q.options : [])
        .map((opt, oi) => {
          const cls = oi === q.correctIndex ? 'bubble bubble-ok' : oi === picked ? 'bubble bubble-err' : 'bubble';
          return `<div class="opt-row"><span class="${cls}">${LETTERS[oi] || oi + 1}</span><span>${escapeHtml(opt)}</span></div>`;
        })
        .join('');
      return `
        <div class="card ${isOk ? 'card-ok' : 'card-err'}">
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <p class="q-title">${idx + 1}. ${escapeHtml(q?.question || '')}</p>
            <span style="font-size:11px;font-weight:900;color:${isOk ? '#047857' : '#BE123C'};white-space:nowrap;">${isOk ? 'صح ✓' : 'مراجعة'}</span>
          </div>
          <div class="opts-grid">${opts}</div>
          <div class="hint-box">💡 <strong>الشرح:</strong> ${escapeHtml(q?.hint || 'راجع القاعدة الأساسية للدرس.')}</div>
        </div>
      `;
    })
    .join('');

  return wrapDocument({
    title: `نموذج إجابة ${lessonTitle} — شنطة التفوق`,
    badgeA: 'نموذج الإجابة وتحليل المستوى (بعد التسليم)',
    badgeB: `${subjectName} • ${gradeName}`,
    heroTitle: lessonTitle,
    heroSub: analysis?.mode === 'exam' ? 'تقرير امتحان الانتقال مع الشرح التفصيلي' : 'تقرير الواجب المصحّح وتحليل الثغرات الداعم',
    mascotCaption: analysis?.passed === false ? 'قرّبت توصل!' : 'فخور بيك!',
    mascotSrc,
    rightExtraHtml: scoreBadge,
    bodyHtml: `${summaryHtml}${itemsHtml}`,
    footerRight: `نموذج إجابة رسمي • ${scorePct}%`,
  });
}

/**
 * Generates a Luxury Lavender Branded Readiness & Exam Report PDF for the 4-Part Mastery Review Camp
 * (combines BOTH MCQ marks and Essay marks + Essay Grade Anatomy + Personal Missed Tricks Recap).
 */
export function buildCampReadinessPdfHtml({
  gradeName = 'الصف الأول الثانوي',
  subjectName = 'العلوم المتكاملة',
  examTitle = 'محاكي امتحان آخر الترم الرسمي',
  studentName = '',
  earnedMarks = 0,
  totalMarks = 24,
  mcqEarned = 0,
  mcqMax = 16,
  essayEarned = 0,
  essayMax = 8,
  completedPartsCount = 0,
  totalPartsCount = 4,
  missedTricks = [],
  questions = [],
  mcqAnswers = {},
  essayAnswers = {},
  essayGradings = {},
  mascotSrc = DEFAULT_MASCOT_SRC,
} = {}) {
  const pct = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;
  const readinessHeadline =
    pct >= 85
      ? 'جاهزية ممتازة للدرجة النهائية في امتحان آخر الترم'
      : pct >= 65
        ? 'جاهزية قوية — راجع النقاط البرتقالية في المقالي للوصول للدرجة الكاملة'
        : 'خطوة بداية جيدة — راجع خلاصة التريكات بالأسفل وأعد المحاولة لتثبيت التمكّن';

  const scoreBadge = `
    <div class="score-pill">
      <div class="big">${escapeHtml(String(earnedMarks))}/${escapeHtml(String(totalMarks))}</div>
      <div class="sm">${pct}% جاهزية</div>
    </div>
  `;

  const metaHtml = `
    <div class="meta-grid">
      <div class="meta-box">درجة الاختياري: ${escapeHtml(String(mcqEarned))} / ${escapeHtml(String(mcqMax))}</div>
      <div class="meta-box">درجة المقالي المصحّح: ${escapeHtml(String(essayEarned))} / ${escapeHtml(String(essayMax))}</div>
      <div class="meta-box">أجزاء المعسكر المنجزة: ${escapeHtml(String(completedPartsCount))} / ${escapeHtml(String(totalPartsCount))}</div>
    </div>
    <div class="card ${pct >= 75 ? 'card-ok' : 'card-trap'}">
      <div style="font-size:13.5px;font-weight:900;margin-bottom:4px;">${escapeHtml(readinessHeadline)}</div>
      ${studentName ? `<div style="font-size:11.5px;font-weight:800;color:#334155;">اسم الطالب: ${escapeHtml(studentName)}</div>` : ''}
    </div>
  `;

  const tricksHtml =
    Array.isArray(missedTricks) && missedTricks.length > 0
      ? `
      <div class="mag-chalk">
        <div class="chalk-title">خلاصة تريكاتك الشخصية للمراجعة السريعة قبل اللجنة</div>
        <ul class="chalk-list">
          ${missedTricks
            .slice(0, 8)
            .map((t) => `<li>${escapeHtml(typeof t === 'string' ? t : t?.label || '')}</li>`)
            .join('')}
        </ul>
      </div>
    `
      : '';

  const questionsHtml = (Array.isArray(questions) ? questions : [])
    .map((q, idx) => {
      if (q?.type === 'essay') {
        const stuText = String(essayAnswers?.[q.id] || '').trim();
        const g = essayGradings?.[q.id] || { earnedMarks: 0, maxMarks: q.marks || 2, matchedPoints: [], missingPoints: [] };
        const isFull = g.earnedMarks >= (q.marks || 2);
        const matchedHtml = (g.matchedPoints || [])
          .map((pt) => `<div style="color:#047857;font-size:11.5px;font-weight:700;">✔ ${escapeHtml(pt)}</div>`)
          .join('');
        const missingHtml = (g.missingPoints || [])
          .map((pt) => `<div style="color:#C2410C;font-size:11.5px;font-weight:700;">⚠ عنصر ناقص: ${escapeHtml(pt)}</div>`)
          .join('');
        return `
          <div class="card ${isFull ? 'card-ok' : g.earnedMarks > 0 ? 'card-trap' : 'card-err'}">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <p class="q-title">${idx + 1}. [مقالي — ${escapeHtml(String(q.marks || 2))} درجات] ${escapeHtml(q.question || '')}</p>
              <span style="font-size:11.5px;font-weight:900;color:${isFull ? '#047857' : '#B45309'};white-space:nowrap;">${escapeHtml(String(g.earnedMarks))} / ${escapeHtml(String(q.marks || 2))}</span>
            </div>
            <div class="hint-box"><strong>إجابتك:</strong> ${escapeHtml(stuText || 'لم تُكتب إجابة')}</div>
            ${matchedHtml || missingHtml ? `<div class="hint-box">${matchedHtml}${missingHtml}</div>` : ''}
            <div class="hint-box" style="border-color:#C4B5FD;background:#F5F3FF;"><strong>📘 نموذج الإجابة الرسمي:</strong> ${escapeHtml(q.modelAnswer || '')}</div>
          </div>
        `;
      }

      const picked = mcqAnswers && q.id in mcqAnswers ? mcqAnswers[q.id] : null;
      const isOk = picked === q.correctIndex;
      const opts = (Array.isArray(q?.options) ? q.options : [])
        .map((opt, oi) => {
          const cls = oi === q.correctIndex ? 'bubble bubble-ok' : oi === picked ? 'bubble bubble-err' : 'bubble';
          return `<div class="opt-row"><span class="${cls}">${LETTERS[oi] || oi + 1}</span><span>${escapeHtml(opt)}</span></div>`;
        })
        .join('');
      return `
        <div class="card ${isOk ? 'card-ok' : 'card-err'}">
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <p class="q-title">${idx + 1}. [اختياري — 1 درجة] ${escapeHtml(q?.question || '')}</p>
            <span style="font-size:11.5px;font-weight:900;color:${isOk ? '#047857' : '#BE123C'};white-space:nowrap;">${isOk ? '1 / 1 ✓' : '0 / 1'}</span>
          </div>
          <div class="opts-grid">${opts}</div>
          <div class="hint-box">💡 <strong>التفسير العلمي:</strong> ${escapeHtml(q?.explanation || q?.hint || '')}</div>
        </div>
      `;
    })
    .join('');

  return wrapDocument({
    title: `تقرير جاهزية معسكر ${subjectName} — شنطة التفوق`,
    badgeA: 'تقرير معسكر المراجعة وتصحيح الاختياري والمقالي',
    badgeB: `${subjectName} • ${gradeName}`,
    heroTitle: examTitle,
    heroSub: 'تصحيح مزدوج (اختياري + مقالي بتوزيعة درجات اللجنة الرسمية) — شنطة التفوق • سَند AI',
    mascotCaption: pct >= 80 ? 'بطل اللجنة!' : 'معاك للدرجة النهائية!',
    mascotSrc,
    rightExtraHtml: scoreBadge,
    bodyHtml: `${metaHtml}${tricksHtml}${questionsHtml}`,
    footerRight: `معسكر التمكّن • الدرجة الكلية ${earnedMarks}/${totalMarks} (${pct}%)`,
  });
}

/**
 * Triggers a clean A4 print/Save-as-PDF preview on web using a new window or hidden iframe fallback.
 */
export function exportBrandedPdf({ html }) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ok: false, reason: 'web_only' };
  }
  try {
    const popup = window.open('', '_blank', 'width=900,height=780');
    if (popup && popup.document) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      setTimeout(() => {
        try {
          popup.focus();
          popup.print();
        } catch {}
      }, 350);
      return { ok: true, method: 'window' };
    }
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return { ok: false, reason: 'no_print_context' };
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {}
      setTimeout(() => iframe.remove(), 1200);
    }, 350);
    return { ok: true, method: 'iframe' };
  } catch {
    return { ok: false, reason: 'print_failed' };
  }
}
