// AI Weekly Lesson Tutor API for Shantat Al-Tafawuq (Canonical Pedagogical Engine v2)
// - Privacy-first (Minors Law 151/2020): zero PII sent to AI; only grade, subject, lesson, and study question.
// - 100% Original Shantat Al-Tafawuq Identity: zero references to external teachers, channels, or third-party brands.
// - Canonical "Generate Once -> Serve Forever" Architecture:
//     * Each (gradeId, subjectId, lessonTitle) has ONE canonical v2 pedagogical lesson
//       stored permanently in Supabase `public.tutor_lessons` + L1 memory cache.
//     * Pedagogical Flow (I Do -> We Do -> You Do + Micro-Chunking):
//         1) Hook & Lesson Roadmap  2) Core Idea + Instant Worked Example
//         3) Precision Rules/Formulas + Worked Example  4) New-System Exam Thinking Aloud
//         5) Exam Traps (Wrong vs Right) + Golden Summary

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 30;
const tutorRateMap = globalThis.__SHANTAT_TUTOR_RL__ || {};
globalThis.__SHANTAT_TUTOR_RL__ = tutorRateMap;

const LESSON_MEM_CACHE = globalThis.__SHANTAT_LESSON_CACHE__ || new Map();
globalThis.__SHANTAT_LESSON_CACHE__ = LESSON_MEM_CACHE;
const MAX_MEM_LESSONS = 80;
const LESSON_SCHEMA_VERSION = 2;

const OFF_TOPIC_RE = /(?:كلمة مرور|باسورد|رقم تليفون|موبايل|واتساب|فيسبوك|اختراق|هكر|سياسة|عنف|انتحار|أغنية|فيلم)/i;

// Purely pedagogical, subject-specific teaching playbooks (100% original curriculum methodology)
const SUBJECT_PLAYBOOKS = {
  arabic:
    'أسلوب تدريس اللغة العربية: ركّز على مفاتيح الإعراب السريعة والبلاغة المبسّطة، اعرض جُملًا تطبيقية مشكّلة بوضوح على السبورة، وفرّق بين القواعد المتشابهة في مقارنة قصيرة مع تنبيه على الجُمل الخادعة في الامتحان.',
  physics:
    'أسلوب تدريس الفيزياء: ابدأ بتشبيه بسيط من الحياة اليومية، ثم اكتب القانون ووحدات القياس بدقة، واحرص في الأمثلة على خطوات ثابتة (المعطيات -> التحويل -> القانون -> التعويض -> الوحدة) مع الإشارة للعلاقات البيانية الطردية والعكسية.',
  chemistry:
    'أسلوب تدريس الكيمياء: اربط التفاعلات والمعادلات كسلسلة منطقية مترابطة، وضّح شروط التفاعل ووزن المعادلة وألوان الرواسب أو الغازات عند وجودها، ونبّه على تريكات التمييز العملي بين المركبات.',
  biology:
    'أسلوب تدريس الأحياء: بسّط العمليات الحيوية بالربط بين التركيب والوظيفة، وركّز على العلاقات الطردية والعكسية والرسومات البيانية وتفاصيل المقارنات الدقيقة في المنهج المصري.',
  science:
    'أسلوب تدريس العلوم: اشرح الظاهرة بمثال يومي ملموس، ولخّص التعريفات والمقارنات في نقاط قصيرة منظمة، وحل المسائل أو المعادلات بخطوات سهلة وواضحة.',
  integrated_science:
    'أسلوب تدريس العلوم المتكاملة: اربط بين الفيزياء والكيمياء والأحياء في الظاهرة الواحدة بمثال من البيئة المصرية، ووضّح الأسباب والنتائج العلمية بدقة وبساطة.',
  math:
    'أسلوب تدريس الرياضيات: تدرّج من الفكرة التأسيسية السهلة إلى فكرة الامتحان، واكتب خطوات الحل مرتبة رقميًا على السبورة، ونبّه بوضوح على أخطاء الإشارات والاختصارات وطرق التحقق السريع في أسئلة الاختيار من متعدد.',
  english:
    'أسلوب تدريس اللغة الإنجليزية: اشرح القاعدة بالمصرية الواضحة، واعرض الصيغة الأساسية (Form) والكلمات الدالة (Keywords)، وميّز بين الكلمات المتشابهة مع مثالين واضحين وتريكة اختيار من متعدد.',
  history:
    'أسلوب تدريس التاريخ: استخدم السرد القصصي الشيق الذي يربط الأحداث ببعضها (الأسباب -> الحدث -> النتائج)، وركّز على المفاتيح التحليلية والاستنتاجية لأسئلة النظام الجديد بدل الحفظ الصم.',
  geography:
    'أسلوب تدريس الجغرافيا: اربط المفاهيم الجغرافية بالخريطة والواقع المعاصر، ووضّح العوامل المؤثرة والنتائج المترتبة، واعطِ الطالب مفاتيح لفظية للتمييز بين الاختيارات المتقاربة.',
  social:
    'أسلوب تدريس الدراسات الاجتماعية: احكِ الأحداث التاريخية بأسلوب قصصي مشوّق واربط الجغرافيا بالخريطة والموقع، مع تلخيص «بم تفسر» و«ما النتائج المترتبة» في نقاط واضحة.',
  philosophy:
    'أسلوب تدريس الفلسفة والمنطق: قرّب الفكرة الفلسفية بموقف حياتي يومي واضح، واعرض مفاتيح التفريق بين المذاهب أو الفلاسفة والحدود المنطقية لحل أسئلة المواقف في النظام الجديد.',
  psychology:
    'أسلوب تدريس علم النفس والاجتماع: اربط كل نظرية أو ظاهرة بمثال واقعي يعيشه الطالب، ووضّح الفروق الدقيقة بين المفاهيم المتقاربة بمفاتيح لفظية مباشرة.',
  ict:
    'أسلوب تدريس تكنولوجيا المعلومات: اشرح المفهوم التقني بمثال يومي من الموبايل والإنترنت، وركّز على الاستخدام العملي الآمن والخطوات المرتبة.',
};

function getSubjectPlaybook(subjectId = '') {
  const key = String(subjectId || '').trim().toLowerCase();
  return SUBJECT_PLAYBOOKS[key] || SUBJECT_PLAYBOOKS.science;
}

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
    const row = Array.isArray(rows) ? rows[0] : null;
    if (
      row &&
      Number(row.version || 1) >= LESSON_SCHEMA_VERSION &&
      Array.isArray(row.segments) &&
      row.segments.length >= 3
    ) {
      return row;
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
        engine: String(engine || 'gemini-master-v2').slice(0, 60),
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

const VALID_BLOCK_TYPES = new Set(['hook', 'concept', 'formula', 'example', 'trap', 'summary']);

function sanitizeSegments(raw) {
  if (!Array.isArray(raw)) return null;
  const defaultTypes = ['hook', 'concept', 'formula', 'example', 'trap'];
  const cleaned = raw
    .slice(0, 6)
    .map((seg, i) => {
      const title = String(seg?.title || `فقرة ${i + 1}`).trim().slice(0, 120);
      const boardTitle = String(seg?.boardTitle || title).trim().slice(0, 120);
      const rawType = String(seg?.blockType || defaultTypes[i] || 'concept').trim().toLowerCase();
      const blockType = VALID_BLOCK_TYPES.has(rawType) ? rawType : defaultTypes[i] || 'concept';
      const boardPoints = (Array.isArray(seg?.boardPoints) ? seg.boardPoints : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 6);
      const speechText = cleanSpeechText(seg?.speechText || '');
      const trapWrong = seg?.trapWrong ? String(seg.trapWrong).trim().slice(0, 180) : '';
      const trapRight = seg?.trapRight ? String(seg.trapRight).trim().slice(0, 180) : '';
      if (!speechText || boardPoints.length === 0) return null;
      const out = { title, blockType, boardTitle, boardPoints, speechText };
      if (trapWrong && trapRight) {
        out.trapWrong = trapWrong;
        out.trapRight = trapRight;
      }
      return out;
    })
    .filter(Boolean);
  return cleaned.length >= 3 ? cleaned : null;
}

async function generateMasterLessonWithGemini({
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { segments: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');

  const playbook = getSubjectPlaybook(subjectId);

  const prompt = [
    `أنت «معلّم شنطة التفوق»، أستاذ مصري خبير حاصل على دكتوراه في المناهج وأساليب التدريس، ومحبوب جدًا من الطلاب لأسلوبه الشيق والمبسّط والعميق.`,
    `المطلوب: إعداد حصة شرح كاملة وموحّدة وثابتة لدرس «${lessonTitle}» في مادة «${subjectName}» للصف «${gradeName}»${unitTitle ? ` (الوحدة: ${unitTitle})` : ''} وفق المنهج المصري الرسمي.`,
    playbook,
    factsText ? `نقاط وأسئلة حقيقية من منهج هذا الدرس للاستناد إليها:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON، على الشكل التالي بالضبط:',
    '{"segments":[{"title":"...","blockType":"hook|concept|formula|example|trap","boardTitle":"...","boardPoints":["...","...","..."],"speechText":"...","trapWrong":"(اختياري للفقرة 5)","trapRight":"(اختياري للفقرة 5)"}]}',
    '',
    'خطة الحصة التربوية الإلزامية (5 فقرات بالضبط — لا تفصل الشرح عن المثال!):',
    '1. الفقرة 1 (blockType: "hook"): الخطّاف وخريطة الدرس — ابدأ بسؤال أو موقف حياتي شيّق يشد انتباه الطالب، وطمّنه بخريطة من 3 أفكار تلخّص الدرس كله.',
    '2. الفقرة 2 (blockType: "concept"): الفكرة الأولى + تشبيه مصري مبسّط + مثال محلول فورًا على السبورة لترسيخ الفهم.',
    '3. الفقرة 3 (blockType: "formula"): القوانين أو القواعد الدقيقة والتفاصيل/المقارنات المهمة + مثال تطبيقي مباشر عليها.',
    '4. الفقرة 4 (blockType: "example"): سؤال مستوى امتحان (نظام جديد) محلول خطوة بخطوة بطريقة «إزاي دماغك تفكّر بصوت عالٍ» (المعطيات -> الفكرة -> الحل -> الناتج).',
    '5. الفقرة 5 (blockType: "trap"): ركن أفخاخ وتريكات الامتحان + الزيتونة الذهبية في 3 نقاط — مع تعبئة الحقلين trapWrong (الغلط الشائع) و trapRight (الصح).',
    '',
    'شروط صارمة:',
    '- boardPoints: من 3 إلى 5 نقاط قوية ومرتبة تُكتب سطرًا بسطر على السبورة.',
    '- speechText: شرح صوتي كامل وطبيعي بالعامية المصرية المهذبة الواضحة (من 80 إلى 115 كلمة لكل فقرة) كأنك تشرح أمام الطالب على السبورة، بدون أي رموز ماركداون (* أو # أو _) لتكون القراءة الصوتية سلسة 100%.',
    '- التزم بالدقة العلمية 100% وفق المنهج المصري، وممنوع تمامًا ذكر أسماء أي مدرسين حقيقيين أو قنوات أو منصات خارجية.',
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
              maxOutputTokens: 3000,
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
    title: `1. الخطّاف وخريطة الدرس: ${lessonTitle}`,
    blockType: 'hook',
    boardTitle: `خريطة درس: ${lessonTitle}`,
    boardPoints: [
      `المادة: ${subjectName}${unitTitle ? ` • ${unitTitle}` : ''}`,
      'الدرس كله 3 أفكار رئيسية فقط لو فهمتهم ضمنت درجته بالكامل.',
      'سنمشي بنظام: فكرة ← مثال محلول فورًا ← تريكات الامتحان.',
    ],
    speechText: `أهلاً بك يا بطل في حصة الأسبوع لمادة ${subjectName}. درس ${lessonTitle} شكله كبير في الكتاب، بس في الحقيقة هو تلات أفكار سهلة جدًا لو مسكتهم هتضمن درجته بالكامل. ركّز معايا على السبورة عشان هنشرح كل فكرة ونحل عليها مثال فورًا.`,
  };

  const seg2 = {
    title: '2. الفكرة الأساسية + مثالها الفوري',
    blockType: 'concept',
    boardTitle: 'قلب الدرس والتطبيق المباشر',
    boardPoints: facts.length
      ? [
          facts[0]?.hint || facts[0]?.question,
          facts[0]?.answer ? `تطبيق مباشر: الإجابة الصحيحة هي «${facts[0].answer}»` : 'اربط القاعدة بالمثال العملي فورًا.',
        ]
      : [
          `اربط عنوان «${lessonTitle}» بالقاعدة الأساسية والمثال المباشر.`,
          'حدّد المعطيات المطلوبة بدقة قبل البدء في الحل.',
        ],
    speechText: facts[0]?.hint
      ? `ندخل في أول وأهم فكرة في الدرس يا بطل: ${facts[0].hint}. وعشان الفكرة تثبت فورًا، خد المثال المباشر ده على السبورة وهتلاقي التطبيق سهل وواضح جدًا.`
      : `ندخل في أول فكرة في درس ${lessonTitle}. دايمًا اربط المفهوم الأساسي بمثال من الواقع عشان تفهم السبب ورا كل خطوة من غير حفظ.`,
  };

  const seg3 = {
    title: '3. القوانين والقواعد الدقيقة',
    blockType: 'formula',
    boardTitle: 'القواعد والتفاصيل اللي بتفرق في الامتحان',
    boardPoints: facts[1]?.hint
      ? [facts[1].hint, facts[2]?.hint || 'فرّق بدقة بين الحالة العامة والحالات الخاصة في السؤال.']
      : ['فرّق بين القاعدة العامة والحالات الخاصة.', 'راجع الوحدات أو علامات الإعراب أو الصيغة بدقة.'],
    speechText: facts[1]?.hint
      ? `ننقل للتفصيلة الدقيقة اللي بتفرّق بين الطالب الشاطر والطالب المتفوق: ${facts[1].hint}. ركّز في النقطة دي كويس عشان بتتكرر كتير في أسئلة النظام الجديد.`
      : `خلي بالك دايمًا من التفاصيل الدقيقة والوحدات أو علامات الإعراب، لأن أغلب أسئلة الاختيار من متعدد بتقيس انتباهك للنقطة دي.`,
  };

  const seg4 = {
    title: '4. سؤال امتحان — إزاي تفكّر بصوت عالٍ',
    blockType: 'example',
    boardTitle: 'خطوات الحل النموذجي على السبورة',
    boardPoints: facts[0]
      ? [
          `السؤال: ${facts[0].question}`,
          `خطوة التفكير: ${facts[0].hint || 'حدّد الكلمة المفتاحية وطبّق القاعدة الأساسية'}`,
          `الناتج الصحيح: ${facts[0].answer || 'الاختيار المطابق للقاعدة'}`,
        ]
      : [
          'خطوة 1: اقرأ رأس السؤال وحدّد الكلمة المفتاحية.',
          'خطوة 2: استبعد اختيارين بعيدين فورًا.',
          'خطوة 3: طبّق القاعدة وتأكد من الناتج النهائي.',
        ],
    speechText: facts[0]
      ? `يلا نفكّر مع بعض بصوت عالٍ في سؤال امتحان: ${facts[0].question}. أول خطوة بنبص على الفكرة الأساسية: ${facts[0].hint || 'نرجع للقاعدة'}. ومن هنا تطلع الإجابة الصح بثقة وهي ${facts[0].answer || 'الاختيار المطابق للقاعدة'}.`
      : `لما يجيلك سؤال نظام جديد على درس ${lessonTitle}، ابدأ بتحديد الكلمة المفتاحية، استبعد الاختيارات غير المنطقية، وطبق القاعدة اللي على السبورة هتلاقي الإجابة واضحة قدامك.`,
  };

  const seg5 = {
    title: '5. فخاخ الامتحان والزيتونة الذهبية',
    blockType: 'trap',
    boardTitle: 'الزيتونة — ملخص الدرس في دقيقة',
    boardPoints: [
      facts[0]?.hint || `راجع المفهوم الأساسي لدرس ${lessonTitle}.`,
      facts[1]?.hint || 'اقرأ الاختيارات الأربعة كاملة قبل التثبيت.',
      'الخطوة التالية: اختبر نفسك في تبويب «حل مع المدرّس» الآن.',
    ],
    trapWrong: 'التسرّع في اختيار أول إجابة تبدو مألوفة دون قراءة بقية الاختيارات أو التحويلات.',
    trapRight: 'تحديد الكلمة المفتاحية والوحدة أو الشرط في رأس السؤال ثم مقارنة أقرب اختيارين.',
    speechText: `وبكده نكون لمّينا زيتونة درس ${lessonTitle} بالكامل! خد بالك من الفخ المكتوب قدامك على السبورة عشان ما تقعش فيه أبدًا، ودلوقتي يلا ندخل على تبويب حل مع المدرّس ونقفل الأسئلة سوا.`,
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

async function callGeminiTutor({ gradeName, subjectId, subjectName, lessonTitle, message, history = [], lessonFacts = [] }) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { text: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [])
    .map((f, i) => `${i + 1}) ${f.question} -> الصح: ${f.answer || ''} | الشرح: ${f.hint || ''}`)
    .join('\n');

  const systemPrompt = [
    `أنت «معلّم شنطة التفوق»، أستاذ مصري خبير وودود لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `المادة: ${subjectName}. الدرس الحالي: ${lessonTitle}.`,
    getSubjectPlaybook(subjectId),
    'القواعد الصارمة:',
    '- اشرح بالعربية المصرية المبسطة الواضحة في 3 إلى 5 جمل مركزة ومفيدة مناسبة للقراءة الصوتية بدون رموز ماركداون (* أو #).',
    '- التزم فقط بالمنهج المصري ولا تذكر أسماء أي مدرسين حقيقيين أو قنوات خارجية.',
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
        if (hit.version === LESSON_SCHEMA_VERSION) {
          return res.status(200).json({
            ok: true,
            canonical: true,
            version: LESSON_SCHEMA_VERSION,
            cached: 'memory',
            lessonKey,
            engine: hit.engine,
            segments: hit.segments,
          });
        }
      }

      // L2: Permanent Supabase Canonical Lesson Bank (100% identical for all students forever)
      const dbRow = await fetchCachedLessonFromSupabase(lessonKey);
      if (dbRow?.segments) {
        const payload = {
          version: LESSON_SCHEMA_VERSION,
          engine: dbRow.engine || 'supabase-canonical-v2',
          segments: dbRow.segments,
        };
        setMemCache(lessonKey, payload);
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'supabase',
          lessonKey,
          engine: payload.engine,
          segments: payload.segments,
        });
      }

      // First-time generation: Generate ONCE with Pedagogical Master Engine v2 -> persist permanently
      const generated = await generateMasterLessonWithGemini({
        gradeName,
        subjectId,
        subjectName,
        unitTitle,
        lessonTitle,
        lessonFacts,
      });

      if (generated?.segments) {
        const engineTag = `${generated.model}-master-v2`;
        setMemCache(lessonKey, { version: LESSON_SCHEMA_VERSION, engine: engineTag, segments: generated.segments });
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
          version: LESSON_SCHEMA_VERSION,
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
        version: LESSON_SCHEMA_VERSION,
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
      subjectId,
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
module.exports.getSubjectPlaybook = getSubjectPlaybook;
