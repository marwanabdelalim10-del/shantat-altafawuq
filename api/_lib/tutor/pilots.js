// Deterministic curriculum-aligned pilot responses used when AI generation is unavailable or quota-limited.

const { lookupArabicGuide } = require('../curriculumGuides/arabic');
const { OFF_TOPIC_RE } = require('./constants');

function buildPilotSegments({ gradeId, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 5) : [];
  const guide = subjectId === 'arabic' ? lookupArabicGuide({ gradeId, lessonTitle, unitTitle }) : null;
  if (guide && Array.isArray(guide.rules) && guide.rules.length >= 2) {
    const trap0 = Array.isArray(guide.traps) && guide.traps[0] ? guide.traps[0] : null;
    return [
      {
        title: `1. خريطة الدرس: ${guide.title}`,
        blockType: 'hook',
        difficultyTier: 'basic',
        boardTitle: guide.title,
        boardPoints: guide.rules.slice(0, 3),
        speechText: `أهلاً بك في درس ${guide.title}. القواعد الأساسية على السبورة تلخّص لك الدرس كله بوضوح ودقة طبقًا للمنهج المصري المعتمد.`,
      },
      {
        title: '2. الضوابط والأمثلة التطبيقية',
        blockType: 'concept',
        difficultyTier: 'medium',
        boardTitle: `أمثلة مضبوطة — ${guide.title}`,
        boardPoints: [
          ...(guide.rules.slice(2, 4)),
          ...(Array.isArray(guide.examples) ? guide.examples.slice(0, 3) : []),
        ].filter(Boolean),
        speechText: `خلينا نطبّق القواعد فورًا على أمثلة امتحانات حقيقية عشان تثبت القاعدة في دماغك بدون حفظ.`,
      },
      {
        title: '3. تطبيق سؤال امتحان',
        blockType: 'example',
        difficultyTier: 'advanced',
        boardTitle: 'تطبيق عملي على النظام الحديث',
        boardPoints: facts[0]
          ? [
              `السؤال: ${facts[0].question}`,
              `التحليل: ${facts[0].hint || guide.rules[0]}`,
              `الإجابة الصحيحة: ${facts[0].answer || ''}`,
            ].filter(Boolean)
          : (Array.isArray(guide.examples) && guide.examples.length ? guide.examples : guide.rules.slice(0, 2)),
        speechText: facts[0]
          ? `جرّب تفكّر معايا في سؤال الامتحان ده: ${facts[0].question}. التحليل الصحيح: ${facts[0].hint || guide.rules[0]}.`
          : `طبّق نفس خطوات التحليل على أي سؤال اختيار من متعدد وهتختار الإجابة الصح من أول مرة.`,
      },
      {
        title: '4. فخ الامتحان والزيتونة',
        blockType: 'trap',
        difficultyTier: 'advanced',
        boardTitle: 'أهم فخاخ الامتحان',
        boardPoints: trap0
          ? [`احذر الخطأ الشائع: ${trap0.wrong}`, `القاعدة الصح 100%: ${trap0.right}`]
          : guide.rules.slice(0, 2),
        trapWrong: trap0?.wrong || 'التسرّع في الاختيار دون تحديد القاعدة والشرط.',
        trapRight: trap0?.right || 'تطبيق ضوابط الدرس المذكورة على السبورة خطوة بخطوة.',
        speechText: trap0
          ? `وخلي بالك جدًا من فخ الامتحان ده: ${trap0.wrong}. لكن الصح هو: ${trap0.right}.`
          : `راجع القواعد الأساسية على السبورة قبل اختيار الإجابة وهتضمن الدرجة النهائية.`,
      },
    ];
  }
  const seg1 = {
    title: `1. الخطّاف وخريطة الدرس: ${lessonTitle}`,
    blockType: 'hook',
    difficultyTier: 'basic',
    boardTitle: `خريطة درس: ${lessonTitle}`,
    boardPoints: [
      `المادة: ${subjectName}${unitTitle ? ` • ${unitTitle}` : ''}`,
      'الدرس كله 3 أفكار رئيسية فقط — سنمشي فيها بهدوء وثقة.',
      'تدرّج الحصة: التأسيس الأساسي ← المستوى المتوسط ← فكرة المستويات العليا.',
    ],
    speechText: `أهلاً بك يا بطل في حصة الأسبوع لمادة ${subjectName}. ما تقلقش أبدًا من حجم درس ${lessonTitle}، في الحقيقة هو تلات أفكار سهلة جدًا لو فهمتهم خطوة بخطوة هتضمن درجته كاملة. ركّز معايا على السبورة ويلا نبدأ.`,
  };

  const seg2 = {
    title: '2. التأسيس الأساسي + مثال فوري',
    blockType: 'concept',
    difficultyTier: 'basic',
    boardTitle: 'الفكرة الأساسية وتطبيقها المباشر',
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
      ? `نبدأ بالأساس اللي يبني ثقتك يا بطل: ${facts[0].hint}. وعشان الفكرة تثبت فورًا، بص على المثال المباشر اللي على السبورة وهتشوف قد إيه التطبيق سهل.`
      : `نبدأ بالتأسيس السهل في درس ${lessonTitle}. دايمًا اربط المفهوم الأساسي بمثال من حياتنا اليومية عشان تفهم السبب ورا كل خطوة بدون حفظ.`,
  };

  const seg3 = {
    title: '3. القوانين والقواعد الدقيقة + مفاتيح الامتحان',
    blockType: 'formula',
    difficultyTier: 'medium',
    boardTitle: 'تفاصيل المستوى المتوسط ومفاتيح الحل',
    boardPoints: facts[1]?.hint
      ? [facts[1].hint, facts[2]?.hint || 'فرّق بدقة بين الحالة العامة والحالات الخاصة في السؤال.']
      : ['فرّق بين القاعدة العامة والحالات الخاصة.', 'راجع الوحدات أو علامات الإعراب أو الصيغة بدقة.'],
    examKeywords: [
      { clue: 'وجود كلمة مقارنة أو شرط في رأس السؤال', action: 'حدّد الشرط أولاً قبل النظر للاختيارات الأربعة.' },
      { clue: 'تقارب اختيارين في المعنى أو الرقم', action: 'راجع الوحدة أو علامة الإعراب أو الإشارة للتمييز الحاسم.' },
    ],
    speechText: facts[1]?.hint
      ? `ننقل للمستوى المتوسط والتفصيلة اللي بتفرق في الامتحان: ${facts[1].hint}. وبص تحت السبورة على مفاتيح أسئلة النظام الجديد عشان تعرف أول ما تشوف الكلمة تفكّر في إيه فورًا.`
      : `في المستوى المتوسط، خلي بالك من التفاصيل الدقيقة ومفاتيح أسئلة النظام الجديد اللي على السبورة، لأنها بتخلّيك تحل أسرع وبثقة أكبر.`,
  };

  const seg4 = {
    title: '4. سؤال مستويات عليا — إزاي تفكّر بصوت عالٍ',
    blockType: 'example',
    difficultyTier: 'advanced',
    boardTitle: 'خطوات تقفيل سؤال النظام الجديد',
    boardPoints: facts[0]
      ? [
          `السؤال: ${facts[0].question}`,
          `خطوة التفكير: ${facts[0].hint || 'حدّد الكلمة المفتاحية وطبّق القاعدة الأساسية'}`,
          `الناتج الصحيح: ${facts[0].answer || 'الاختيار المطابق للقاعدة'}`,
        ]
      : [
          'خطوة 1: اقرأ رأس السؤال للآخر وحدّد الكلمة المفتاحية.',
          'خطوة 2: استبعد اختيارين بعيدين فورًا.',
          'خطوة 3: طبّق القاعدة وتحقق من الناتج النهائي.',
        ],
    speechText: facts[0]
      ? `ودلوقتي سؤال مستويات عليا عشان نقفّل الدرجة النهائية: ${facts[0].question}. نفكّر إزاي؟ ${facts[0].hint || 'نرجع للقاعدة الأساسية'}. ومن هنا تطلع الإجابة الصح بثقة وهي ${facts[0].answer || 'الاختيار المطابق للقاعدة'}.`
      : `عشان تقفّل أسئلة المستويات العليا في درس ${lessonTitle}، امشي على التلات خطوات اللي على السبورة بالترتيب وهتلاقي أصعب سؤال بقى سهل جدًا في إيدك.`,
  };

  const seg5 = {
    title: '5. فخاخ الامتحان والزيتونة الذهبية',
    blockType: 'trap',
    difficultyTier: 'advanced',
    boardTitle: 'الزيتونة — ملخص الدرس في 60 ثانية',
    boardPoints: [
      facts[0]?.hint || `راجع المفهوم الأساسي لدرس ${lessonTitle}.`,
      facts[1]?.hint || 'اقرأ الاختيارات الأربعة كاملة قبل التثبيت.',
      'الخطوة التالية: اختبر نفسك في تبويب «حل مع المدرّس» الآن.',
    ],
    trapWrong: 'التسرّع في اختيار أول إجابة تبدو مألوفة دون قراءة بقية الاختيارات أو التحويلات.',
    trapRight: 'تحديد الكلمة المفتاحية والشرط أو الوحدة في رأس السؤال ثم مقارنة أقرب اختيارين.',
    speechText: `عااش يا بطل! وبكده نكون لمّينا زيتونة درس ${lessonTitle} بالكامل. خد بالك من الفخ المكتوب قدامك على السبورة عشان ما تقعش فيه أبدًا، ودلوقتي يلا ندخل على تبويب حل مع المدرّس ونثبّت تفوّقك.`,
  };

  return [seg1, seg2, seg3, seg4, seg5];
}

function buildPilotUnitReview({ subjectName, unitTitle, lessonTitle, lessonFacts = [] }) {
  const scope = unitTitle || lessonTitle;
  const facts = Array.isArray(lessonFacts) ? lessonFacts.slice(0, 4) : [];
  return [
    {
      title: `1. خريطة المراجعة الشهرية: ${scope}`,
      blockType: 'hook',
      difficultyTier: 'basic',
      boardTitle: `مراجعة شاملة لوحدة: ${scope}`,
      boardPoints: [
        `المادة: ${subjectName}`,
        'الهدف: ربط كل دروس الوحدة في خريطة ذهنية واحدة للامتحان الشهري.',
        'مغطّي كل المستويات: أساسي ← متوسط ← مستويات عليا.',
      ],
      speechText: `أهلاً بك يا بطل في المراجعة الشهرية المركّزة لـ ${scope} في مادة ${subjectName}. في الحصة دي هنربط كل الأفكار والقوانين ببعض عشان تدخل امتحان الشهر وإنت مطمئن تمامًا.`,
    },
    {
      title: '2. موسوعة القواعد والمقارنات الذهبية',
      blockType: 'formula',
      difficultyTier: 'medium',
      boardTitle: 'أهم قوانين وقواعد الوحدة',
      boardPoints: facts.length
        ? facts.slice(0, 3).map((f) => f.hint || f.question)
        : ['راجع القواعد الأساسية للوحدة وقارن بين الحالات الخاصة.', 'انتبه للوحدات وعلامات الإعراب والمفاتيح اللفظية.'],
      examKeywords: [
        { clue: 'أسئلة المقارنة بين درسين في الوحدة', action: 'اكتب الفرق الجوهري بينهما في ذهنك قبل قراءة الاختيارات.' },
      ],
      speechText: `دي أهم القوانين والقواعد اللي بتتجمع عليها أسئلة امتحان الشهر في ${scope}. ركّز في المقارنات ومفاتيح الحل اللي تحت السبورة.`,
    },
    {
      title: '3. أفكار امتحانات متدرجة (أساسي ← عليا)',
      blockType: 'example',
      difficultyTier: 'advanced',
      boardTitle: 'تطبيق عملي على أسئلة الشهر',
      boardPoints: [
        facts[0] ? `فكرة أساسية: ${facts[0].question} ← ${facts[0].answer || ''}` : 'ابدأ بحل الأسئلة المباشرة لبناء الثقة والسرعة.',
        facts[1] ? `فكرة مستويات عليا: ${facts[1].question} ← ${facts[1].answer || ''}` : 'استبعد اختيارين أولاً ثم طبّق القاعدة على أقرب اختيارين.',
        'راجع إجابتك في 10 ثوانٍ للتأكد من عدم التسرّع.',
      ],
      speechText: `يلا نشوف إزاي أسئلة امتحان الشهر بتتدرّج من السهل للمستويات العليا، وإزاي تحل كل مستوى بهدوء ومن غير توتر.`,
    },
    {
      title: '4. أفخاخ امتحان الشهر والزيتونة في دقيقة',
      blockType: 'trap',
      difficultyTier: 'advanced',
      boardTitle: 'زيتونة الوحدة ليلة الامتحان',
      boardPoints: [
        'لا تترك أي كلمة في رأس السؤال دون قراءة دقيقة.',
        'اربط كل قاعدة بمثال واحد ثابت في ذهنك.',
        'أنت جاهز الآن للامتحان الشهري — اختبر نفسك في الأسئلة التدريبية!',
      ],
      trapWrong: 'الخلط بين قواعد الدروس المتقاربة داخل نفس الوحدة عند الضغط الزمني.',
      trapRight: 'تصنيف السؤال أولاً: لأي درس ينتمي؟ ثم استدعاء قاعدته المحددة فورًا.',
      speechText: `ممتاز يا بطل! كده خلّصت المراجعة الشهرية لـ ${scope} بالكامل. ثِق في نفسك، خد نفس هادي، ويلا جرّب تحل أسئلة التدريب دلوقتي.`,
    },
  ];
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

module.exports = {
  buildPilotSegments,
  buildPilotUnitReview,
  buildPilotReply,
};
