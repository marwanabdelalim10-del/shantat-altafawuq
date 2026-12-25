// Gemini API client and prompt builders for canonical lessons, unit reviews, and interactive tutoring.

const { lookupArabicGuide, formatGuideForPrompt } = require('../curriculumGuides/arabic');
const { getSubjectPlaybook, cleanSpeechText, sanitizeSegments } = require('./constants');
const { getTutorPersona } = require('./personas');

async function callGeminiJson(prompt) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { segments: null, status: 'no_key' };

  const models = ['gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 4096,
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

async function generateMasterLessonWithGemini({
  gradeId,
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
  styleVariant = 'standard',
  tutorMode = 'calm',
}) {
  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, unitTitle }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';
  const isSimple = styleVariant === 'simple';
  const persona = getTutorPersona(tutorMode);

  const prompt = [
    `أنت «سَند AI» في «شنطة التفوق»، المعلّم المصري المبدع الذي يحوّل أصعب درس لأبسط وأمتع حكاية في الدنيا دون أي تعقيد، مع دقة علمية 100% للمنهج المصري.`,
    `المطلوب: إعداد حصة شرح كاملة وموحّدة ومبسّطة جدًا لدرس «${lessonTitle}» في مادة «${subjectName}» للصف «${gradeName}»${unitTitle ? ` (الوحدة: ${unitTitle})` : ''} وفق المنهج المصري الرسمي.`,
    persona.promptDirective,
    isSimple
      ? 'إضافة (نسخة مبسّطة جدًا): الطالب يريد شرحًا أسهل بمراحل — استخدم تشبيهات يومية واضحة جدًا وتجنّب أي مصطلحات معقّدة!'
      : '',
    getSubjectPlaybook(subjectId),
    guideText,
    factsText ? `نقاط وأسئلة حقيقية من منهج هذا الدرس للاستناد إليها:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON، على الشكل التالي بالضبط:',
    '{"segments":[{"title":"...","blockType":"hook|concept|formula|example|trap","difficultyTier":"basic|medium|advanced","boardTitle":"...","boardPoints":["...","..."],"beatExplanations":["شرح تفصيلي مصري للنقطة 1 أثناء كتابتها","شرح تفصيلي مصري للنقطة 2 أثناء كتابتها"],"speechText":"...","examKeywords":[{"clue":"...","action":"..."}],"trapWrong":"(للفقرة 5)","trapRight":"(للفقرة 5)","checkpoint":{"prompt":"سؤال تركيز سريع من سطر واحد","options":["اختيار 1","اختيار 2","اختيار 3"],"correctIndex":0,"feedbackRight":"رد تشجيعي مناسب للمود","feedbackWrong":"توضيح سريع مناسب للمود"}}]}',
    '',
    'خطة الحصة التربوية الحديثة الإلزامية (5 فقرات: القصة الحياتية أولاً -> الفهم البصري -> استنتاج القاعدة -> التطبيق -> الزيتونة):',
    '1. الفقرة 1 (blockType:"hook", difficultyTier:"basic"): القصة الحياتية ومعنى الدرس (ممنوع كتابة أي قوانين جافة في الفقرة الأولى!) — ابدأ بمثال حياتي مصري ملموس يوضح معنى الدرس في الواقع، ثم تعريف الفكرة ببساطة.',
    '2. الفقرة 2 (blockType:"concept", difficultyTier:"basic"): الفهم البصري والتأسيس — اربط التشبيه الحياتي بالرسم العلمي والمفهوم الأساسي خطوة بخطوة.',
    '3. الفقرة 3 (blockType:"formula", difficultyTier:"medium"): استنتاج القاعدة/القانون كنتيجة للفهم — اعرض القوانين أو القواعد الدقيقة الآن بعد أن فهم الطالب السبب + أضف 2 من examKeywords.',
    '4. الفقرة 4 (blockType:"example", difficultyTier:"advanced"): التطبيق المتدرّج وفكرة الامتحان — سؤال نظام جديد قوي محلول خطوة بخطوة بطريقة التفكير الذكية.',
    '5. الفقرة 5 (blockType:"trap", difficultyTier:"advanced"): لمحة المتفوقين ومفتاح الحل الذكي وتفرقة الـ 10 ثواني (بصياغة إيجابية مشجعة بدل كلمة فخ!) — عبّئ trapRight (خطوة التميز الصحيحة بصيغة: لو شفت في السؤال كذا فاتصرف كذا) و trapWrong (التشتت الشائع لتجنبه) + 3 نقاط مركزة للبرشامة النهائية.',
    '',
    'معايير الجودة اللغوية والنفسية والعلمية الصارمة:',
    '- إيقاع السبورة الحقيقية: اجعل كل عنصر في boardPoints سطرًا مختصرًا ومركّزًا ومنظّمًا جدًا (6 إلى 11 كلمة فقط كعنوان فكرة أو علاقة واضحة تُكتب سريعًا في ثانيتين)، بينما ضع الشرح الحياتي والتفصيلي الكامل داخل beatExplanations (40 إلى 65 كلمة لكل نقطة)!',
    '- الوضوح أولاً بدون اختصار مُخل: اشرح الفكرة كاملة كأن الطالب يسمعها لأول مرة في حياته بأبسط كلمات ممكنة يفهمها فورًا، ولا تختصر على حساب المعنى أبدًا!',
    '- تدرّج الأمثلة (سهل ← متوسط ← صعب): عند شرح فكرة المثال وطريقة التفكير استعمل أسلوبًا بسيطًا جدًا ومرحًا وتشبيهًا حياتيًا يثبّت الفكرة، لكن عند كتابة الإجابة النهائية والناتج التزم 100% بصياغة ووحدات ونموذج إجابة الامتحان الرسمي.',
    '- اكسر الملل بسؤال خفيف مرح داخل الشرح (مثل: تفتكر لو حصل كذا الناتج يزيد ولا يقل؟) ثم وضّح الإجابة ببساطة.',
    '- boardPoints: من 4 إلى 5 نقاط علمية دسمة ومرتبة على هيئة تخطيط بصري (تعريف + قانون + وحدات + خطوات مسألة بالأرقام الصحيحة + الإجابة النموذجية للامتحان).',
    '- beatExplanations: مصفوفة بنفس عدد عناصر boardPoints بالضبط؛ كل عنصر يشرح بالتفصيل بالعامية المصرية المبسّطة والمرحة (40 إلى 65 كلمة) ما يُكتب في النقطة المقابلة له على السبورة، بتشبيه يومي لطيف وضحكة خفيفة تفك التوتر، مع تفسير «ليه» و«إزاي» بدقة 100%.',
    '- speechText: شرح صوتي مبسّط جدًا، شيّق ومرح بالعامية المصرية المحبّبة لطلاب الثانوي (95 إلى 145 كلمة لكل فقرة) بدون أي رموز مثل * أو # أو _ لتكون القراءة الصوتية سلسة 100%.',
    '- التفاعل والتركيز (إلزامي): أضف حقل checkpoint على الفقرات 2 و3 و4 على الأقل (سؤال اختيار من متعدد سريع من 3 اختيارات يختبر تركيز الطالب فورًا بعد الفقرة مع feedbackRight و feedbackWrong مطابقين لنفس شخصية المود).',
    '- لهجة محترمة وواضحة تبني ثقة الطالب وتركيزه دون أي إحباط أو تقليل أو ألفاظ غير لائقة.',
    '- ممنوع تمامًا ذكر أسماء أي مدرسين حقيقيين أو قنوات أو منصات خارجية.',
  ]
    .filter(Boolean)
    .join('\n');

  return callGeminiJson(prompt);
}

async function generateUnitReviewWithGemini({
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
  tutorMode = 'calm',
}) {
  const scopeTitle = unitTitle || lessonTitle;
  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');
  const persona = getTutorPersona(tutorMode);

  const prompt = [
    `أنت «معلّم شنطة التفوق»، كبير معدّي المراجعات الشهرية وليلة الامتحان للمنهج المصري.`,
    `المطلوب: إعداد حصة «المراجعة الشهرية ومراجعة الوحدة» لـ «${scopeTitle}» في مادة «${subjectName}» للصف «${gradeName}».`,
    persona.promptDirective,
    getSubjectPlaybook(subjectId),
    factsText ? `أهم أسئلة ونقاط الوحدة:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON:',
    '{"segments":[{"title":"...","blockType":"hook|formula|example|trap","difficultyTier":"basic|medium|advanced","boardTitle":"...","boardPoints":["...","..."],"speechText":"...","examKeywords":[{"clue":"...","action":"..."}],"trapWrong":"(للفقرة 4)","trapRight":"(للفقرة 4)","checkpoint":{"prompt":"...","options":["...","...","..."],"correctIndex":0,"feedbackRight":"...","feedbackWrong":"..."}}]}',
    '',
    'خطة المراجعة الشهرية (4 فقرات مركّزة وقوية جدًا):',
    '1. الفقرة 1 (blockType:"hook", difficultyTier:"basic"): خريطة الوحدة الكاملة — كيف ترتبط دروس الوحدة ببعضها في ورقة الامتحان.',
    '2. الفقرة 2 (blockType:"formula", difficultyTier:"medium"): موسوعة قوانين وقواعد ومقارنات الوحدة + 3 مفاتيح ذهبية في examKeywords للتمييز السريع.',
    '3. الفقرة 3 (blockType:"example", difficultyTier:"advanced"): أقوى 3 أفكار امتحانات شهرية متدرجة (أساسي -> متوسط -> مستويات عليا) مع طريقة الحل الذكي.',
    '4. الفقرة 4 (blockType:"trap", difficultyTier:"advanced"): أخطر فخاخ امتحان الشهر (trapWrong و trapRight) + الزيتونة النهائية للوحدة في دقيقة.',
    '',
    'الشروط: دقة علمية ولغوية 100%، speechText بالعامية المصرية المشجعة بدون رموز ماركداون (* أو #)، وصفر ذكر لأي مدرسين أو منصات خارجية.',
  ]
    .filter(Boolean)
    .join('\n');

  return callGeminiJson(prompt);
}

async function callGeminiTutor({
  gradeId,
  gradeName,
  subjectId,
  subjectName,
  lessonTitle,
  message,
  history = [],
  lessonFacts = [],
  imageBase64 = '',
  imageMimeType = 'image/jpeg',
  tutorMode = 'calm',
}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { text: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [])
    .map((f, i) => `${i + 1}) ${f.question} -> الصح: ${f.answer || ''} | الشرح: ${f.hint || ''}`)
    .join('\n');
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, message }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';
  const persona = getTutorPersona(tutorMode);

  const hasImage = Boolean(imageBase64 && imageBase64.length > 100);
  const systemPrompt = [
    `أنت «معلّم شنطة التفوق»، أستاذ مصري خبير ومراجع علمي معتمد لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `المادة: ${subjectName}. الدرس الحالي: ${lessonTitle}.`,
    persona.chatDirective,
    getSubjectPlaybook(subjectId),
    guideText,
    'القواعد الصارمة للدقة العلمية والوضوح:',
    '- تأكّد 100% من صحة الإجابة العلمية ومطابقتها التامة للمنهج المصري الرسمي بدون أي معلومة مغلوطة أو تخمين.',
    hasImage
      ? '- الطالب أرسل لك صورة سؤال دراسي: اقرأ السؤال الموجود في الصورة بدقة أولاً، وإذا لم يكن سؤالًا دراسيًا أو كانت الصورة غير واضحة اطلب منه بلطف تصوير السؤال بوضوح. أما إذا كان سؤالًا دراسيًا فاشرح خطوات الحل بوضوح وسهولة واذكر الإجابة الصحيحة النهائية بدقة 100% بدون رموز ماركداون (* أو #).'
      : '- اشرح بأبسط أسلوب ممكن وبروح مرحة وودودة دون اختصار يخلّ بالمعنى؛ وضّح الفكرة بتشبيه يومي لطيف ثم اختم بالإجابة الدقيقة المناسبة لنموذج الامتحان الرسمي، بدون رموز ماركداون (* أو #).',
    '- التزم فقط بالمنهج المصري ولا تذكر أسماء أي مدرسين حقيقيين أو قنوات خارجية.',
    '- إذا أخطأ الطالب أو استصعب نقطة، شجّعه أولاً ثم وجّهه بخطوات التفكير الواضحة.',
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
  const userParts = [
    {
      text: String(
        message || (hasImage ? 'اشرحلي حل السؤال الموجود في الصورة خطوة بخطوة واذكر الإجابة الصحيحة.' : '')
      ).slice(0, 500),
    },
  ];
  if (hasImage) {
    userParts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }
  contents.push({ role: 'user', parts: userParts });

  const models = hasImage
    ? ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']
    : ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), hasImage ? 18000 : 12000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.3, maxOutputTokens: hasImage ? 750 : 550 },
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

module.exports = {
  callGeminiJson,
  generateMasterLessonWithGemini,
  generateUnitReviewWithGemini,
  callGeminiTutor,
};
