// Server-side Hybrid Essay Grader helper inside api/_lib/tutor/ (preserves 3 top-level api/*.js files).
// Grounds Gemini strictly on the official Ministry `modelAnswer` and rubric pillars at temperature 0.1.

function normalizeText(s = '') {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function roundHalf(val, maxMarks) {
  const clamped = Math.max(0, Math.min(maxMarks, Number(val) || 0));
  return Math.round(clamped * 2) / 2;
}

function deterministicFallback({ studentAnswer, modelAnswer, rubricPoints = [], maxMarks = 2 }) {
  const safeMax = Number(maxMarks) > 0 ? Number(maxMarks) : 2;
  const studentNorm = normalizeText(studentAnswer);
  const rawPillars =
    Array.isArray(rubricPoints) && rubricPoints.length > 0
      ? rubricPoints.map((p) => (typeof p === 'string' ? { label: p, keywords: [p] } : p))
      : String(modelAnswer || '')
          .split(/[؛.\n]/)
          .map((c) => c.trim())
          .filter((c) => c.length >= 6)
          .slice(0, 4)
          .map((c) => ({ label: c, keywords: c.split(/\s+/).filter((w) => w.length >= 4).slice(0, 5) }));

  if (!studentNorm || studentNorm.length < 3 || rawPillars.length === 0) {
    return {
      earnedMarks: 0,
      maxMarks: safeMax,
      scoreRatio: 0,
      status: 'wrong',
      engine: 'server-deterministic',
      matchedPoints: [],
      missingPoints: rawPillars.map((p) => p.label).filter(Boolean),
      coachFeedback: 'راجع عناصر الإجابة النموذجية بالأسفل واكتب السبب العلمي والنتيجة بوضوح.',
    };
  }

  const matchedPoints = [];
  const missingPoints = [];
  for (const p of rawPillars) {
    const antonyms = Array.isArray(p.antonyms) ? p.antonyms : [];
    const hitAntonym = antonyms.some((ant) => {
      const a = normalizeText(ant);
      return a && studentNorm.includes(a);
    });
    if (hitAntonym) {
      if (p.label) missingPoints.push(p.label);
      continue;
    }

    const anyOfList = Array.isArray(p.anyOf) ? p.anyOf : [];
    const kwList = Array.isArray(p.keywords) ? p.keywords : [];
    const matchedAnyOf = anyOfList.some((cand) => {
      const k = normalizeText(cand);
      return k && studentNorm.includes(k);
    });
    const kwHits = kwList.filter((kw) => {
      const k = normalizeText(kw);
      return k && studentNorm.includes(k);
    }).length;
    const reqRatio = typeof p.requiredRatio === 'number' ? p.requiredRatio : 0.5;
    const matchedKw = kwList.length > 0 && kwHits / kwList.length >= reqRatio;

    if (matchedAnyOf || matchedKw) {
      if (p.label) matchedPoints.push(p.label);
    } else if (p.label) {
      missingPoints.push(p.label);
    }
  }

  const ratio = rawPillars.length > 0 ? matchedPoints.length / rawPillars.length : 0;
  const earnedMarks = roundHalf(ratio * safeMax, safeMax);
  const status = earnedMarks >= safeMax ? 'full' : earnedMarks > 0 ? 'partial' : 'wrong';

  return {
    earnedMarks,
    maxMarks: safeMax,
    scoreRatio: safeMax > 0 ? Number((earnedMarks / safeMax).toFixed(2)) : 0,
    status,
    engine: 'server-deterministic',
    matchedPoints,
    missingPoints,
    coachFeedback:
      status === 'full'
        ? 'إجابة علمية مكتملة تستحق الدرجة النهائية!'
        : status === 'partial'
          ? `أحسنت في جزء من الإجابة (${earnedMarks}/${safeMax}) — انتبه للنقطة البرتقالية الناقصة.`
          : 'قارن إجابتك بالنموذج الرسمي بالأسفل لتثبيت الفكرة قبل اللجنة.',
  };
}

async function gradeEssayWithGemini({
  subjectName = 'العلوم المتكاملة',
  gradeName = 'الصف الأول الثانوي',
  questionText = '',
  studentAnswer = '',
  modelAnswer = '',
  rubricPoints = [],
  maxMarks = 2,
} = {}) {
  const safeMax = Math.min(10, Math.max(1, Number(maxMarks) || 2));
  const cleanQ = String(questionText || '').trim().slice(0, 600);
  const cleanS = String(studentAnswer || '').trim().slice(0, 900);
  const cleanM = String(modelAnswer || '').trim().slice(0, 900);
  const fallback = deterministicFallback({
    studentAnswer: cleanS,
    modelAnswer: cleanM,
    rubricPoints,
    maxMarks: safeMax,
  });

  if (!cleanQ || !cleanS || !cleanM) return fallback;

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return fallback;

  const pillarLines = (Array.isArray(rubricPoints) ? rubricPoints : [])
    .slice(0, 5)
    .map((p, idx) => `${idx + 1}) ${typeof p === 'string' ? p : p?.label || ''}`)
    .filter(Boolean)
    .join('\n');

  const prompt = [
    `أنت مصحح رسمي خبير في لجان امتحانات وزارة التربية والتعليم المصرية لمادة «${subjectName}» (${gradeName}).`,
    `صحّح إجابة الطالب المقالية التالية بدقة علمية وعدالة تامة استنادًا إلى نموذج الإجابة الرسمي فقط (الدرجة العظمى: ${safeMax}):`,
    `السؤال: ${cleanQ}`,
    `نموذج الإجابة الرسمي المعتمد: ${cleanM}`,
    pillarLines ? `عناصر توزيع الدرجة:\n${pillarLines}` : '',
    `إجابة الطالب: ${cleanS}`,
    '',
    'قواعد التصحيح الصارمة:',
    '1. اقبل صياغة الطالب بأسلوبه طالما المعنى العلمي صحيح ومطابق لنموذج الإجابة ولا يحتوي على تناقض علمي.',
    '2. إذا نسي الطالب عنصرًا جوهريًا أو وحدة قياس أو علاقة سببية مطلوبة في النموذج، اخصم نصف درجة أو درجة حسب وزن العنصر الناقص وحدده بوضوح في missingPoints.',
    `3. الدرجة الممنوحة earnedMarks رقم من مضاعفات 0.5 بين 0 و ${safeMax}.`,
    'أعد JSON فقط بدون أي نص خارجه بالشكل التالي:',
    `{"earnedMarks":0,"matchedPoints":["عنصر صحيح كتبه الطالب"],"missingPoints":["عنصر ناقص أو خطأ علمي"],"coachFeedback":"تعليق تشجيعي مصري دقيق في جملة واحدة يوضح سبب الدرجة"}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5800);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 512,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = await res.json();
    const rawText = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!rawText) return fallback;
    const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim());
    const earnedMarks = roundHalf(parsed.earnedMarks, safeMax);
    const status = earnedMarks >= safeMax ? 'full' : earnedMarks > 0 ? 'partial' : 'wrong';
    return {
      earnedMarks,
      maxMarks: safeMax,
      scoreRatio: Number((earnedMarks / safeMax).toFixed(2)),
      status,
      engine: 'gemini-rubric-v1',
      matchedPoints: Array.isArray(parsed.matchedPoints) ? parsed.matchedPoints.map(String).slice(0, 5) : fallback.matchedPoints,
      missingPoints: Array.isArray(parsed.missingPoints) ? parsed.missingPoints.map(String).slice(0, 5) : fallback.missingPoints,
      coachFeedback: String(parsed.coachFeedback || fallback.coachFeedback).slice(0, 260),
    };
  } catch {
    return fallback;
  }
}

module.exports = {
  gradeEssayWithGemini,
  deterministicFallback,
};
