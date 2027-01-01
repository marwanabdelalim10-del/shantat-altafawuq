// Gemini API client and prompt builders for canonical lessons, unit reviews, and interactive tutoring.

const { lookupArabicGuide, formatGuideForPrompt } = require('../curriculumGuides/arabic');
const { getSubjectPlaybook, cleanSpeechText, sanitizeSegments } = require('./constants');
const { getTutorPersona } = require('./personas');

async function callGeminiJson(prompt, { usePro = false } = {}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { segments: null, status: 'no_key' };

  const models = usePro
    ? ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash']
    : ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), usePro ? 45000 : 28000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 8192,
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

function formatRagContext(ragContext) {
  if (!ragContext) return '';
  const parts = [];
  if (ragContext.arrowMap) {
    const am = ragContext.arrowMap;
    parts.push(`خريطة الدرس الرسمية (lesson_arrow_maps): المركز «${am.center || am.lesson_title || ''}»`);
    if (Array.isArray(am.nodes) && am.nodes.length > 0) {
      parts.push(`محاور الخريطة: ${am.nodes.slice(0, 10).map((n) => (typeof n === 'string' ? n : n?.label || n?.title || '')).filter(Boolean).join(' ← ')}`);
    }
    if (am.flow) parts.push(`التسلسل المنطقي للدرس: ${typeof am.flow === 'string' ? am.flow : JSON.stringify(am.flow).slice(0, 350)}`);
  }
  if (Array.isArray(ragContext.questions) && ragContext.questions.length > 0) {
    const qLines = ragContext.questions.slice(0, 8).map(
      (q, i) => `${i + 1}) [${q.difficulty || 'medium'}] ${q.question} | الإجابة: ${q.answer} | التوضيح: ${q.hint}`
    );
    parts.push(`أسئلة وتريكات حقيقية من بنك الأسئلة لنفس الدرس فقط:\n${qLines.join('\n')}`);
  }
  return parts.join('\n');
}

async function generateMasterLessonWithGemini({
  gradeId,
  gradeName,
  subjectId,
  subjectName,
  unitTitle,
  lessonTitle,
  lessonFacts = [],
  ragContext = null,
  styleVariant = 'standard',
  tutorMode = 'calm',
}) {
  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 8) : [])
    .map((f, i) => `${i + 1}) ${f.question} | الإجابة: ${f.answer || ''} | التوضيح: ${f.hint || ''}`)
    .join('\n');
  const ragText = formatRagContext(ragContext);
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, unitTitle }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';
  const isSimple = styleVariant === 'simple';
  const persona = getTutorPersona(tutorMode);

  const prompt = [
    `أنت «ريان AI» في «شنطة التفوق»، المعلّم المصري الخبير وكبير معدّي الكتب الخارجية المعتمدة للمنهج المصري الرسمي 2027.`,
    `المطلوب: إعداد حصة شرح أكاديمية كاملة وموحّدة ومُعمّقة لدرس «${lessonTitle}» في مادة «${subjectName}» للصف «${gradeName}»${unitTitle ? ` (الوحدة: ${unitTitle})` : ''} وفق المنهج المصري الرسمي.`,
    persona.promptDirective,
    isSimple
      ? 'إضافة (نسخة مبسّطة): استخدم تشبيهات يومية واضحة جدًا مع الحفاظ 100% على الدقة العلمية كاملة!'
      : '',
    getSubjectPlaybook(subjectId),
    guideText,
    ragText,
    factsText ? `نقاط وأسئلة حقيقية إضافية من هذا الدرس:\n${factsText}` : '',
    '',
    'أعد الرد بصيغة JSON فقط بدون أي نص خارج الـ JSON، على الشكل التالي:',
    '{"segments":[{"title":"...","blockType":"hook|concept|formula|example|trap","difficultyTier":"basic|medium|advanced","boardTitle":"...","sceneVisual":{"type":"concept_bridge|evidence_chain|rhetoric_map|grammar_tree|exam_compare","header":"..."},"boardPoints":["..."],"beatExplanations":["..."],"speechText":"...","examKeywords":[{"clue":"...","action":"..."}],"smartInsight":"...","trapWrong":"...","trapRight":"...","checkpoint":{"prompt":"...","options":["...","...","..."],"correctIndex":0,"feedbackRight":"...","feedbackWrong":"..."}}]}',
    '',
    'مبدأ «الاكتمال العلمي 100%» (بلا قيود على عدد الكلمات أو المشاهد):',
    '- لا تقيّد نفسك بعدد كلمات معين ولا بعدد 5 مشاهد فقط! إذا كان الدرس قصيرًا فاكتفِ بـ 5 مشاهد دسمة؛ وإذا كان الدرس كبيرًا ومتشعبًا (مثل أبواب النحو الكبرى أو الكيمياء العضوية أو كيرشوف) فوسّع الشرح إلى 6 أو 8 أو 12 مشهدًا حتى تغطي كل قاعدة وكل حالة وكل استثناء وكل شاهد وكل فكرة امتحانية بالكامل دون أي اختصار مُخل!',
    '- صمّم لكل مشهد لوحة `sceneVisual` مختلفة عن سابقتها (concept_bridge ثم evidence_chain ثم rhetoric_map ثم grammar_tree ثم exam_compare) بما يلائم طبيعة المادة والمشهد — ممنوع تكرار نفس الرسمة الجانبية!',
    '- ابدأ بتعريف علمي دقيق مضبوط بالتشكيل (للغة العربية) وبصيغ واضحة ووحدات قياس دقيقة (للعلمي)، ثم «الفكرة ببساطة» وتشبيه واقعي، ثم أمثلة متدرجة مشروحة عنصرًا بعنصر (سهل ← متوسط ← مستوى امتحان 2027)، ثم لمحة المتفوقين وتفرقة الـ 10 ثواني، واختم بأسئلة تثبيت (checkpoint) تفاعلية.',
    '- اجعل beatExplanations مصفوفة بنفس عدد boardPoints تشرح كل نقطة بالعامية المصرية البسيطة والسلسة جدًا للفهم (مع التدقيق اللغوي والعلمي الصارم 100% للمعلومة والمثال والشاهد بدون أي خطأ!).',
    subjectId === 'arabic'
      ? '- قاعدة صارمة للغة العربية: يُمنع تمامًا استخدام الرموز الرياضية مثل (= أو ≠ أو + أو × أو ⇄) داخل نصوص الشرح العربي؛ استبدلها بصياغة عربية فصيحة وسلسة (مثل: معناها، بخلاف، بينما، تُعرب، مع، يؤدي إلى)، واضبط الشواهد والأمثلة بالتشكيل الصحيح!'
      : '',
    '- اجعل speechText سلسًا وخاليًا من رموز ماركداون (* أو # أو _) ليُقرأ صوتيًا بنقاء.',
    '- التزم 100% بالمادة والدرس المفتوحين فقط، وممنوع ذكر أسماء أي مدرسين حقيقيين أو منصات خارجية.',
  ]
    .filter(Boolean)
    .join('\n');

  return callGeminiJson(prompt, { usePro: false });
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
    '4. الفقرة 4 (blockType:"trap", difficultyTier:"advanced"): أخطر تريكات امتحان الشهر (trapWrong و trapRight) + الخلاصة النهائية للوحدة في دقيقة.',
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
  ragContext = null,
  imageBase64 = '',
  imageMimeType = 'image/jpeg',
  tutorMode = 'calm',
}) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { text: null, status: 'no_key' };

  const factsText = (Array.isArray(lessonFacts) ? lessonFacts.slice(0, 6) : [])
    .map((f, i) => `${i + 1}) ${f.question} -> الصح: ${f.answer || ''} | الشرح: ${f.hint || ''}`)
    .join('\n');
  const ragText = formatRagContext(ragContext);
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, message }) : null;
  const guideText = guide ? formatGuideForPrompt(guide) : '';
  const persona = getTutorPersona(tutorMode);

  const hasImage = Boolean(imageBase64 && imageBase64.length > 100);
  const systemPrompt = [
    `أنت «ريان AI» في «شنطة التفوق»، أستاذ مصري خبير ومراجع علمي معتمد لطلاب ${gradeName || 'الثانوي والإعدادي'}.`,
    `القفل الصارم للنطاق: أنت مقفول حاليًا فقط على مادة «${subjectName}» ودرس «${lessonTitle}».`,
    `إذا سأل الطالب عن أي مادة أخرى أو درس آخر غير «${lessonTitle}»، اعتذر بلطف في سطر واحد واطلب منه اختيار المادة أو الدرس المطلوب من قائمة المواد والدروس حتى نركّز ونقفّل درسنا الحالي أولاً!`,
    persona.chatDirective,
    getSubjectPlaybook(subjectId),
    guideText,
    ragText,
    'القواعد الصارمة للدقة العلمية والوضوح:',
    '- لا تختصر على حساب الفهم؛ أعطِ التعريف العلمي الدقيق والشاهد والأمثلة بفصحى مدقّقة 100% لغويًا وعلميًا، ثم اشرحها وفهّمها للطالب بلغة مصرية بسيطة وسلسة جدًا تدخل دماغه من أول مرة.',
    subjectId === 'arabic'
      ? '- ممنوع استخدام رموز رياضية (= أو ≠ أو + أو × أو ⇄) داخل نصوص اللغة العربية؛ استخدم عبارات عربية فصيحة وسلسة مثل (معناها، بخلاف، بينما، تُعرب، يؤدي إلى).'
      : '',
    '- تأكّد 100% من صحة الإجابة العلمية ومطابقتها التامة للمنهج المصري الرسمي بدون أي معلومة مغلوطة أو تخمين.',
    hasImage
      ? '- الطالب أرسل لك صورة سؤال دراسي: اقرأ السؤال الموجود في الصورة بدقة أولاً، وإذا لم يكن سؤالًا دراسيًا أو يخص مادة أخرى غير المادة المفتوحة فاطلب منه بلطف التبديل للمادة المناسبة. أما إذا كان ضمن الدرس فاشرح خطوات الحل بوضوح واذكر الإجابة الصحيحة النهائية بدون رموز ماركداون (* أو #).'
      : '- اشرح بأسلوب واضح ومرتب وعميق دون حشو كلامي وبلا رموز ماركداون (* أو #).',
    '- التزم فقط بالمنهج المصري ولا تذكر أسماء أي مدرسين حقيقيين أو قنوات خارجية.',
    '- إذا أخطأ الطالب أو استصعب نقطة، شجّعه أولاً ثم وجّهه بخطوات التفكير الواضحة.',
    factsText ? `مرجع أسئلة الدرس:\n${factsText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const contents = [];
  for (const h of Array.isArray(history) ? history.slice(-6) : []) {
    if (!h?.text) continue;
    contents.push({
      role: h.role === 'tutor' ? 'model' : 'user',
      parts: [{ text: String(h.text).slice(0, 800) }],
    });
  }
  const userParts = [
    {
      text: String(
        message || (hasImage ? 'اشرحلي حل السؤال الموجود في الصورة خطوة بخطوة واذكر الإجابة الصحيحة.' : '')
      ).slice(0, 900),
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

  const isHardReasoning = /(?:برهن|أثبت|اثبت|معادلة|حل المسألة|اعرب|أعرب|إعراب|قارن|فرّق|استنتج)/i.test(message);
  const models = hasImage || isHardReasoning
    ? ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']
    : ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  const statuses = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), hasImage ? 24000 : 18000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.25, maxOutputTokens: 2048 },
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
