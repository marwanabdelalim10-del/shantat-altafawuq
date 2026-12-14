// AI Weekly Lesson Tutor API for Shantat Al-Tafawuq (Master-Teacher Canonical Engine)
// - Privacy-first (Minors Law 151/2020): zero PII sent to AI; only grade, subject, lesson, and study question.
// - Canonical "Generate Once -> Serve Forever" Architecture:
//     * Each (gradeId, subjectId, lessonTitle) has ONE canonical full master-teacher lesson
//       stored permanently in Supabase `public.tutor_lessons` + L1 memory cache.
//     * Every student receives the exact same thorough, high-quality explanation (zero drift, near-$0 cost).
//     * Live Q&A (`mode: 'chat'`) remains interactive via Gemini Flash with curriculum fallback.

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 30;
const tutorRateMap = globalThis.__SHANTAT_TUTOR_RL__ || {};
globalThis.__SHANTAT_TUTOR_RL__ = tutorRateMap;

const LESSON_MEM_CACHE = globalThis.__SHANTAT_LESSON_CACHE__ || new Map();
globalThis.__SHANTAT_LESSON_CACHE__ = LESSON_MEM_CACHE;
const MAX_MEM_LESSONS = 80;
const LESSON_SCHEMA_VERSION = 1;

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

function buildLessonKey({ gradeId = '', subjectId = '', gradeName = '', subjectName = '', lessonTitle = '' }) {
  const norm = (s) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .slice(0, 80);
  const g = norm(gradeId || gradeName || 'general');
  const s = norm(subjectId || subjectName || 'subject');
  const l = norm(lessonTitle || 'lesson');
  return `${g}::${s}::${l}`;
}

function cleanSpeechText(text = '') {
  return String(text || '')
    .replace(/[*#_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSupabaseHeaders(extra = {}) {
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    ...extra,
  };
  if (key && !key.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchCachedLessonFromSupabase(lessonKey) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `${baseUrl}/rest/v1/tutor_lessons?lesson_key=eq.${encodeURIComponent(lessonKey)}&select=lesson_key,version,engine,segments&limit=1`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getSupabaseHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = await res.json();
    if (Array.isArray(rows) && rows[0] && Array.isArray(rows[0].segments) && rows[0].segments.length >= 3) {
      return rows[0];
    }
  } catch {
    // Non-blocking fallback
  }
  return null;
}

async function saveCanonicalLessonToSupabase({
  lessonKey,
  gradeId,
  subjectId,
  unitTitle,
  lessonTitle,
  engine,
  segments,
}) {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !key) return false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${baseUrl}/rest/v1/tutor_lessons?on_conflict=lesson_key`, {
      method: 'POST',
      headers: getSupabaseHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        lesson_key: lessonKey,
        grade_id: String(gradeId || 'general').slice(0, 60),
        subject_id: String(subjectId || 'subject').slice(0, 60),
        unit_title: String(unitTitle || '').slice(0, 120),
        lesson_title: String(lessonTitle || '').slice(0, 120),
        version: LESSON_SCHEMA_VERSION,
        engine: String(engine || 'gemini-master').slice(0, 60),
        segments,
        updated_at: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function sanitizeSegments(raw) {
  if (!Array.isArray(raw)) return null;
  const cleaned = raw
    .slice(0, 6)
    .map((seg, i) => {
      const title = String(seg?.title || `فقرة ${i + 1}`).trim().slice(0, 120);
      const boardTitle = String(seg?.boardTitle || title).trim().slice(0, 120);
      const boardPoints = (Array.isArray(seg?.boardPoints) ? seg.boardPoints : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 6);
      const speechText = cleanSpeechText(seg?.speechText || '');
      if (!speechText || boardPoints.length === 0) return null;
      return { title, boardTitle, boardPoints, speechText };
    })
    .filter(Boolean);
  return cleaned.length >= 3 ? cleaned : null;
}

async function generateMasterLessonWithGemini({ gradeName, subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { segments: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');

  const prompt = [
    `أنت أستاذ مصري مشهور ومحبوب جدًا في التدريس (مثل أسلوب كبار مدرسي الثانوية والإعدادية في مصر: شرح وافي، عميق، مبسّط، منظّم على السبورة، بروح مرحة وحماسية تشجّع الطالب وتركّز على تريكات الامتحان).`,
    `المطلوب: إعداد حصة شرح كاملة وموحّدة وثابتة لدرس «${lessonTitle}» في مادة «${subjectName}» للصف «${gradeName}»${unitTitle ? ` (الوحدة: ${unitTitle})` : ''} وفق المنهج المصري الرسمي.`,
    factsText ? `نقاط وأسئلة حقيقية من منهج هذا الدرس للاستناد إليها:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي كلام خارج الـ JSON، على الشكل التالي بالضبط:',
    '{"segments":[{"title":"...","boardTitle":"...","boardPoints":["...","...","..."],"speechText":"..."}]}',
    '',
    'الشروط الصارمة:',
    '1. يجب أن يحتوي مصفوفة segments على 5 فقرات متكاملة تغطي الدرس بالكامل من البداية للنهاية:',
    '   - الفقرة 1: التمهيد وخريطة الدرس (ليه الدرس ده مهم وإزاي نفهمه بسهولة).',
    '   - الفقرة 2: الشرح التفصيلي والمفاهيم الأساسية (قلب الدرس بالتفصيل).',
    '   - الفقرة 3: القوانين أو القواعد والتفاصيل الدقيقة والمقارنات المهمة.',
    '   - الفقرة 4: أمثلة محلولة خطوة بخطوة على السبورة (مثالان واضحان بالحل الكامل).',
    '   - الفقرة 5: تريكات الامتحان وأشهر الأخطاء + الزيتونة (ملخص ذهبي للدرس).',
    '2. في كل فقرة:',
    '   - boardPoints: من 3 إلى 5 نقاط قوية ومرتبة تُكتب على السبورة (قوانين، قواعد، خطوات حل، تريكات).',
    '   - speechText: شرح صوتي كامل وطبيعي بالعامية المصرية المهذبة الواضحة (من 75 إلى 110 كلمة لكل فقرة) كأنك واقف أمام الطالب تشرح له على السبورة، وبدون أي رموز مثل * أو # أو نقاط مرقمة معقدة لتكون القراءة الصوتية سلسة 100%.',
    '3. التزم بالدقة العلمية 100% وفق المنهج المصري ولا تذكر أسماء أشخاص حقيقيين.',
  ]
    .filter(Boolean)
    .join('\n');

  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 24000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 2800,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        statuses.push(`${model}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const rawText = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();
      if (!rawText) {
        statuses.push(`${model}:empty`);
        continue;
      }
      const jsonStr = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(jsonStr);
      const validSegments = sanitizeSegments(parsed?.segments);
      if (validSegments) {
        return { segments: validSegments, model, status: 'ok' };
      }
      statuses.push(`${model}:invalid_schema`);
    } catch (e) {
      statuses.push(`${model}:${e?.name || 'err'}`);
    }
  }

  return { segments: null, status: statuses.join(',') || 'error' };
}

function buildPilotSegments({ subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [];
  const seg1 = {
    title: `1. التمهيد وخريطة الدرس: ${lessonTitle}`,
    boardTitle: `خريطة درس: ${lessonTitle}`,
    boardPoints: [
      `المادة: ${subjectName}`,
      unitTitle ? `الوحدة: ${unitTitle}` : 'المنهج المصري الرسمي',
      'هدف الحصة: فهم كامل للدرس + أمثلة محلولة + تريكات الامتحان',
    ],
    speechText: `أهلاً بك يا بطل في حصة الأسبوع لمادة ${subjectName}. النهاردة هنمسك درس ${lessonTitle} من أوله لآخره ونفهمه ببساطة ومن غير حفظ أعمى. ركّز معايا على السبورة عشان هنمشي خطوة بخطوة لحد ما تضمن الدرجة النهائية.`,
  };

  const seg2 = {
    title: '2. الشرح التفصيلي والمفهوم الأساسي',
    boardTitle: 'قلب الدرس والفكرة الأساسية',
    boardPoints: facts.length
      ? facts.slice(0, 2).map((f) => f.hint || f.question)
      : [
          `اربط عنوان «${lessonTitle}» بالقاعدة الأساسية والمثال المباشر.`,
          'حدّد المعطيات المطلوبة بدقة قبل البدء في الحل.',
        ],
    speechText: facts[0]?.hint
      ? `ندخل في قلب الدرس يا بطل. أهم قاعدة لازم تثبّتها في دماغك كويس هي: ${facts[0].hint}. دي الركيزة الأساسية اللي بيتبني عليها معظم أفكار وأسئلة الامتحان في درس ${lessonTitle}.`
      : `ندخل في قلب الدرس يا بطل. في درس ${lessonTitle} بنربط المفهوم الأساسي بالتطبيق العملي المباشر، ولازم تفهم السبب ورا كل خطوة عشان متتلخبطش في أي سؤال.`,
  };

  const seg3 = {
    title: '3. القواعد والتفاصيل الدقيقة',
    boardTitle: 'تفاصيل وقوانين لازم تاخد بالك منها',
    boardPoints: facts[1]?.hint
      ? [facts[1].hint, facts[2]?.hint || 'فرّق بين الحالات العامة والحالات الخاصة في السؤال.']
      : ['فرّق بين المفهوم العام والحالات الخاصة.', 'راجع الوحدات أو الإعراب أو الصيغة بدقة.'],
    speechText: facts[1]?.hint
      ? `تاني تفصيلة مهمة جدًا وكتير من الطلبة بتغفل عنها: ${facts[1].hint}. خد بالك منها كويس لأنها بتفرق بين الطالب الشاطر والطالب المتفوق.`
      : `خلي بالك دايمًا من التفاصيل الصغيرة والوحدات أو علامات الإعراب، لأن أغلب أسئلة الاختيار من متعدد بتلعب على النقطة دي بالذات.`,
  };

  const seg4 = {
    title: '4. مثال تطبيقي محلول خطوة بخطوة',
    boardTitle: 'إزاي نحل سؤال امتحان على السبورة',
    boardPoints: facts[0]
      ? [
          `السؤال: ${facts[0].question}`,
          `الإجابة الصحيحة: ${facts[0].answer || 'وفق القاعدة الأساسية'}`,
          `طريقة الحل: ${facts[0].hint || 'طبّق القاعدة خطوة بخطوة'}`,
        ]
      : [
          'الخطوة 1: اقرأ رأس السؤال وحدّد الكلمة المفتاحية.',
          'الخطوة 2: استبعد اختيارين بعيدين فورًا.',
          'الخطوة 3: طبّق القاعدة وتأكد من الإجابة النهائية.',
        ],
    speechText: facts[0]
      ? `يلا نطبّق عملي على السبورة! لو جالك سؤال بيقول: ${facts[0].question}. نفكّر إزاي؟ ${facts[0].hint || 'نرجع للقاعدة الأساسية'}. وبالتالي الإجابة الصح على طول هي ${facts[0].answer || 'الاختيار المطابق للقاعدة'}.`
      : `لما تحل أي سؤال على درس ${lessonTitle}، ابدأ بتحديد الكلمة المفتاحية في السؤال، وبعدين استبعد الاختيارات غير المنطقية، وطبق القاعدة اللي شرحناها هتلاقي الإجابة واضحة قدامك.`,
  };

  const seg5 = {
    title: '5. تريكات الامتحان والزيتونة',
    boardTitle: 'الزيتونة — ملخص الدرس في دقيقة',
    boardPoints: [
      facts[0]?.hint || `راجع المفهوم الأساسي لدرس ${lessonTitle}.`,
      facts[1]?.hint || 'اقرأ الاختيارات الأربعة كاملة قبل التثبيت.',
      'تدرّب الآن على أسئلة التبويب التالت لتثبيت الفهم 100%.',
    ],
    speechText: `وبكده نكون لمّينا زيتونة درس ${lessonTitle} بالكامل! اقرأ السؤال للآخر، وخد بالك من التريكات اللي على السبورة، ودلوقتي يلا ندخل على تبويب حل مع المدرّس عشان نثبّت الشرح عملي.`,
  };

  return [seg1, seg2, seg3, seg4, seg5];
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
    `أنت "معلّم شنطة التفوق الذكي"، مدرّس مصري صبور وودود وشاطر جدًا لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `المادة: ${subjectName}. الدرس الحالي: ${lessonTitle}.`,
    'القواعد الصارمة:',
    '- اشرح بالعربية المصرية المبسطة الواضحة في 3 إلى 5 جمل مركزة ومفيدة مناسبة للقراءة الصوتية بدون رموز ماركداون (* أو #).',
    '- التزم فقط بالمنهج المصري ولا تخرج عن الموضوع الدراسي.',
    '- إذا سأل الطالب عن مسألة أو اختيار، وجّهه بخطوات التفكير مع الشرح الواضح ومثال قصير.',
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

  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.35, maxOutputTokens: 550 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        statuses.push(`${model}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = cleanSpeechText(parts.map((p) => p.text || '').join(''));
      if (text) return { text, model, status: 'ok' };
      statuses.push(`${model}:empty`);
    } catch (e) {
      statuses.push(`${model}:${e?.name || 'fetch_err'}`);
    }
  }
  return { text: null, status: statuses.join(',') || 'error' };
}

function setMemCache(lessonKey, payload) {
  if (LESSON_MEM_CACHE.size >= MAX_MEM_LESSONS) {
    const oldest = LESSON_MEM_CACHE.keys().next().value;
    LESSON_MEM_CACHE.delete(oldest);
  }
  LESSON_MEM_CACHE.set(lessonKey, payload);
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
    const gradeId = String(body.gradeId || '').slice(0, 60);
    const subjectId = String(body.subjectId || '').slice(0, 60);
    const subjectName = String(body.subjectName || 'المادة').slice(0, 60);
    const gradeName = String(body.gradeName || 'الثانوية العامة').slice(0, 60);
    const unitTitle = String(body.unitTitle || '').slice(0, 80);
    const lessonTitle = String(body.lessonTitle || 'الدرس الأول').slice(0, 80);
    const lessonFacts = Array.isArray(body.lessonFacts) ? body.lessonFacts.slice(0, 6) : [];

    if (mode === 'lesson_intro') {
      const lessonKey = buildLessonKey({ gradeId, subjectId, gradeName, subjectName, lessonTitle });

      // L1: Fast In-Memory Cache (instant, 0 DB/AI calls)
      if (LESSON_MEM_CACHE.has(lessonKey)) {
        const hit = LESSON_MEM_CACHE.get(lessonKey);
        return res.status(200).json({
          ok: true,
          canonical: true,
          cached: 'memory',
          lessonKey,
          engine: hit.engine,
          segments: hit.segments,
        });
      }

      // L2: Permanent Supabase Canonical Lesson Bank (100% identical for all students forever)
      const dbRow = await fetchCachedLessonFromSupabase(lessonKey);
      if (dbRow?.segments) {
        const payload = { engine: dbRow.engine || 'supabase-canonical', segments: dbRow.segments };
        setMemCache(lessonKey, payload);
        return res.status(200).json({
          ok: true,
          canonical: true,
          cached: 'supabase',
          lessonKey,
          engine: payload.engine,
          segments: payload.segments,
        });
      }

      // First-time generation: Generate ONCE with Master-Teacher Gemini Prompt -> persist permanently
      const generated = await generateMasterLessonWithGemini({
        gradeName,
        subjectName,
        unitTitle,
        lessonTitle,
        lessonFacts,
      });

      if (generated?.segments) {
        const engineTag = `${generated.model}-master`;
        setMemCache(lessonKey, { engine: engineTag, segments: generated.segments });
        await saveCanonicalLessonToSupabase({
          lessonKey,
          gradeId: gradeId || gradeName,
          subjectId: subjectId || subjectName,
          unitTitle,
          lessonTitle,
          engine: engineTag,
          segments: generated.segments,
        });
        return res.status(200).json({
          ok: true,
          canonical: true,
          cached: 'generated_and_saved',
          lessonKey,
          engine: engineTag,
          segments: generated.segments,
        });
      }

      // Fallback when offline or GEMINI_API_KEY not configured
      const segments = buildPilotSegments({ subjectName, unitTitle, lessonTitle, lessonFacts });
      return res.status(200).json({
        ok: true,
        canonical: false,
        cached: 'pilot',
        lessonKey,
        engine: 'curriculum-pilot',
        aiStatus: generated?.status || 'fallback',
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
module.exports.buildLessonKey = buildLessonKey;
