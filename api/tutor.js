// AI Weekly Lesson Tutor API for Shantat Al-Tafawuq (Pilot)
// - Privacy-first (Minors Law 151/2020): zero PII sent to AI; only grade, subject, lesson, and study question.
// - Hybrid Engine:
//     * Uses Gemini Flash when GEMINI_API_KEY is configured in Vercel env.
//     * Uses built-in Curriculum Pilot Engine ($0 cost) grounded in verified MOE questions when no key is set.

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 30;
const tutorRateMap = globalThis.__SHANTAT_TUTOR_RL__ || {};
globalThis.__SHANTAT_TUTOR_RL__ = tutorRateMap;

const OFF_TOPIC_RE = /(?:كلمة مرور|باسورد|رقم تليفون|موبايل|واتساب|فيسبوك|اختراق|هكر|سياسة|عنف|انتحار|أغنية|فيلم)/i;

function checkTutorRate(ip) {
  const now = Date.now();
  const key = String(ip || 'unknown').slice(0, 64);
  const entry = tutorRateMap[key];
  if (!entry || now > entry.resetAt) {
    tutorRateMap[key] = { count: 1, resetAt: now + RATE_WINDOW_MS };
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_MAX;
}

function buildPilotSegments({ subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 4) : [];
  const seg1 = {
    title: `1. مدخل الدرس: ${lessonTitle}`,
    boardTitle: lessonTitle,
    boardPoints: [
      `المادة: ${subjectName}`,
      unitTitle ? `الوحدة: ${unitTitle}` : 'أساسيات المنهج المصري',
      'الهدف: فهم الفكرة الأساسية قبل حل الأسئلة',
    ],
    speechText: `أهلاً بك يا بطل في حصة الأسبوع لمادة ${subjectName}. النهاردة هنفهم مع بعض درس ${lessonTitle} ببساطة ومن غير حفظ. ركّز معايا في السبورة، أول خطوة إننا نعرف الفكرة الأساسية اللي بيدور حواليها الدرس.`,
  };

  const seg2 = {
    title: '2. الفكرة والقانون الأساسي',
    boardTitle: 'أهم نقطة في الدرس',
    boardPoints: facts.length
      ? facts.slice(0, 2).map((f) => f.hint || f.question)
      : [
          `اربط عنوان «${lessonTitle}» بالمثال التطبيقي المباشر.`,
          'حدّد المعطيات المطلوبة قبل اختيار الإجابة.',
        ],
    speechText: facts[0]?.hint
      ? `في الجزء ده أهم قاعدة لازم تثبتها هي: ${facts[0].hint}. دي الفكرة اللي بيتبني عليها معظم أسئلة الامتحان في الدرس ده.`
      : `في الجزء ده بنربط المفهوم بالتطبيق العملي، وخلي بالك دايماً تقرأ السؤال للآخر عشان تعرف إيه المطلوب بالظبط.`,
  };

  const seg3 = {
    title: '3. تطبيق سريع وأشهر فخ في الامتحان',
    boardTitle: 'فخ الامتحان وإزاي تتجنبه',
    boardPoints: facts[1]?.hint
      ? [facts[1].hint, 'اقرأ الاختيارات الأربعة واستبعد الإجابة غير المنطقية أولاً.']
      : ['قارن بين الاختيارات الأربعة.', 'راجع الوحدات أو الإعراب أو الصيغة بدقة قبل التثبيت.'],
    speechText: facts[1]?.hint
      ? `تاني نقطة مهمة وبتيجي في الامتحانات: ${facts[1].hint}. لو ركزت في التفاصيل الصغيرة دي هتضمن الدرجة كاملة.`
      : `قبل ما تختار الإجابة في أسئلة ${lessonTitle}، استبعد الاختيارات البعيدة الأول وبعدين قارن بين أقرب إجابتين. يلا ننتقل للمناقشة أو نحل مع بعض!`,
  };

  return [seg1, seg2, seg3];
}

function buildPilotReply({ message, lessonTitle, subjectName, lessonFacts = [] }) {
  const cleanMsg = String(message || '').trim();
  if (OFF_TOPIC_RE.test(cleanMsg)) {
    return {
      reply: `أنا معلمك الذكي لمادة ${subjectName}، ودوري أساعدك تفهم درس «${lessonTitle}» وتحل أسئلته بس. اسألني أي سؤال في الدرس وأنا معاك!`,
      boardHighlight: lessonTitle,
    };
  }

  const facts = Array.isArray(lessonFacts) ? lessonFacts : [];
  const words = cleanMsg
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  let matched = null;
  let bestScore = 0;
  for (const f of facts) {
    const hay = `${f.question || ''} ${f.hint || ''} ${f.answer || ''}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (hay.includes(w.toLowerCase())) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      matched = f;
    }
  }

  if (matched) {
    return {
      reply: `سؤال ممتاز يا بطل! بخصوص سؤالك في «${lessonTitle}»: ${matched.hint || ''}${matched.answer ? ` — والإجابة النموذجية هنا هي: ${matched.answer}.` : ''} تحب نجرب سؤال تاني عليها؟`,
      boardHighlight: matched.hint || matched.answer || lessonTitle,
    };
  }

  if (/مثال|تطبيق|سؤال/.test(cleanMsg) && facts[0]) {
    return {
      reply: `خد المثال ده من ${lessonTitle}: ${facts[0].question} — فكرة حله: ${facts[0].hint}. جرّب تحل في تبويب «حل مع المدرّس» وهصححلك خطوة بخطوة!`,
      boardHighlight: facts[0].question,
    };
  }

  if (/ملخص|لخص|ببساطة|افهم/.test(cleanMsg)) {
    const summaryPoints = facts.slice(0, 2).map((f) => f.hint).filter(Boolean).join('، و');
    return {
      reply: summaryPoints
        ? `ملخص درس «${lessonTitle}» في كلمتين: ${summaryPoints}. ركّز على النقطتين دول وهتحل أي سؤال اختر بثقة.`
        : `درس «${lessonTitle}» بيركّز على فهم القاعدة الأساسية وتطبيقها خطوة بخطوة. ابدأ بحل الأسئلة التدريبية في التبويب التالت وأنا هشرحلك كل سؤال!`,
      boardHighlight: summaryPoints || lessonTitle,
    };
  }

  return {
    reply: `فاهم سؤالك عن «${lessonTitle}». في المنهج المصري، أفضل طريقة تفهم بيها الجزئية دي إنك تربط القاعدة بسؤال تطبيقي${facts[0]?.hint ? `: تذكّر إن ${facts[0].hint}` : ''}. اضغط على «حل مع المدرّس» أو اسألني عن نقطة محددة في الدرس!`,
    boardHighlight: facts[0]?.hint || lessonTitle,
  };
}

async function callGeminiTutor({ gradeName, subjectName, lessonTitle, message, history = [], lessonFacts = [] }) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { text: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [])
    .map((f, i) => `${i + 1}) ${f.question} -> الصح: ${f.answer || ''} | الشرح: ${f.hint || ''}`)
    .join('\n');

  const systemPrompt = [
    `أنت "معلّم شنطة التفوق الذكي"، مدرّس مصري صبور وودود لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `المادة: ${subjectName}. الدرس الحالي: ${lessonTitle}.`,
    'القواعد الصارمة:',
    '- اشرح بالعربية المصرية المبسطة الواضحة في 2 إلى 4 جمل مركزة مناسبة للقراءة الصوتية.',
    '- التزم فقط بالمنهج المصري ولا تخرج عن الموضوع الدراسي.',
    '- إذا سأل الطالب عن مسألة أو اختيار، وجّهه بخطوات التفكير مع الشرح المختصر.',
    factsText ? `مرجع أسئلة الدرس:\n${factsText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const contents = [];
  for (const h of Array.isArray(history) ? history.slice(-4) : []) {
    if (!h?.text) continue;
    contents.push({
      role: h.role === 'tutor' ? 'model' : 'user',
      parts: [{ text: String(h.text).slice(0, 400) }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: String(message || '').slice(0, 500) }] });

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastStatus = 'error';

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const genConfig = { temperature: 0.4, maxOutputTokens: 450 };
      if (model.startsWith('gemini-2.5')) {
        genConfig.thinkingConfig = { thinkingBudget: 0 };
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: genConfig,
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        lastStatus = `${model}:${res.status}`;
        continue;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.map((p) => p.text || '').join('').trim();
      if (text) return { text, model, status: 'ok' };
      lastStatus = `${model}:empty`;
    } catch (e) {
      lastStatus = `${model}:${e?.name || 'fetch_err'}`;
    }
  }
  return { text: null, status: lastStatus };
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const ip = req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req?.socket?.remoteAddress || 'unknown';
    if (!checkTutorRate(ip)) {
      return res.status(429).json({
        ok: false,
        error: 'وصلت للحد الأقصى المؤقت للرسائل — خُد استراحة قصيرة وكمل بعد دقائق.',
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const mode = body.mode === 'chat' ? 'chat' : 'lesson_intro';
    const subjectName = String(body.subjectName || 'المادة').slice(0, 60);
    const gradeName = String(body.gradeName || 'الثانوية العامة').slice(0, 60);
    const unitTitle = String(body.unitTitle || '').slice(0, 80);
    const lessonTitle = String(body.lessonTitle || 'الدرس الأول').slice(0, 80);
    const lessonFacts = Array.isArray(body.lessonFacts) ? body.lessonFacts.slice(0, 6) : [];

    if (mode === 'lesson_intro') {
      const segments = buildPilotSegments({ subjectName, unitTitle, lessonTitle, lessonFacts });
      return res.status(200).json({
        ok: true,
        engine: process.env.GEMINI_API_KEY ? 'gemini+curriculum' : 'curriculum-pilot',
        segments,
      });
    }

    const message = String(body.message || '').trim();
    if (!message) {
      return res.status(400).json({ ok: false, error: 'اكتب سؤالك أولاً.' });
    }

    if (OFF_TOPIC_RE.test(message)) {
      return res.status(200).json({
        ok: true,
        engine: 'safety-guard',
        reply: `أنا معلمك الذكي لمادة ${subjectName}، ودوري أساعدك تفهم درس «${lessonTitle}» وتحل أسئلته فقط.`,
        boardHighlight: lessonTitle,
      });
    }

    const aiRes = await callGeminiTutor({
      gradeName,
      subjectName,
      lessonTitle,
      message,
      history: body.history,
      lessonFacts,
    });

    if (aiRes?.text) {
      return res.status(200).json({
        ok: true,
        engine: aiRes.model || 'gemini-flash',
        reply: aiRes.text,
        boardHighlight: lessonTitle,
      });
    }

    const pilot = buildPilotReply({ message, lessonTitle, subjectName, lessonFacts });
    return res.status(200).json({
      ok: true,
      engine: 'curriculum-pilot',
      aiStatus: aiRes?.status || 'fallback',
      reply: pilot.reply,
      boardHighlight: pilot.boardHighlight,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'حدث خطأ مؤقت في المعلم الذكي.' });
  }
}

module.exports = handler;
module.exports.buildPilotSegments = buildPilotSegments;
module.exports.buildPilotReply = buildPilotReply;
