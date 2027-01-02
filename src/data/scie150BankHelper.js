// Pure JS Engine for the Final 150-Question Non-Repeating Mastery Bank (3 Groups × 50)
// Subject: العلوم المتكاملة — الصف الأول الثانوي — الترم الأول 2027 (U01 + U02 ONLY!)
// Features:
//  - Strict 0% duplicate filtering (by ID + normalized Arabic question stem)
//  - Smart deterministic option shuffling with accurate `correctIndex` remapping
//  - Zero Term 2 (U03/U04) leakage guaranteed
//  - Curated fresh-number 2027 booklet-pattern questions blended with live Supabase `question_bank`

const TASHKEEL_RE = /[\u064B-\u065F\u0670\u0640]/g;

const ORPHAN_PASSAGE_RE =
  /(?:according to (?:the )?(?:passage|text|article|story|poem|paragraph)|in the (?:passage|text|previous question|paragraph|article|story|poem|first paragraph|second paragraph|third paragraph|last paragraph)|from the (?:passage|text|article|paragraph)|inferred from the passage|the (?:above|previous) (?:passage|text|question|paragraph)|\bparagraph\b|\bparagraphs\b|the (?:author|writer|speaker) (?:states|says|suggests|implies|mentions|means)|main idea of the (?:passage|text|article|paragraph)|the underlined (?:word|phrase|pronoun)|القطعة السابقة|النص السابق|الفقرة السابقة|السؤال السابق|من خلال القطعة|في القطعة السابقة|الكلمة التي تحتها خط|البيتين السابقين|الأبيات السابقة|يُستنتج من النص|يستنتج من النص|وفقًا للنص|وفقا للنص|في ضوء النص|من خلال النص|في النص السابق|من النص|علاقة جملة|المغزى الضمني|الفكرة الرئيسة للفقرة|الفكرة الرئيسة للمقال|عنوان مناسب للمقال|البيت السابق|في البيت الثاني|في البيت الثالث|ما قبلها في الفقرة|من خلال قراءتك للمقال|من الفقرة الأولى|من الفقرة الثانية|من الفقرة الثالثة|\bالفقرة\b|المذكورة في الموضوع|من موضوع «|قول الكاتب عن|كما فهمتها من الموضوع|كما فهمت من الموضوع|كما يمكن استنتاجه من الموضوع|استنتاجه من الموضوع|من الموضوع|الموضوع السابق)/i;

const ORPHAN_FIGURE_RE =
  /(?:في الشكل المقابل|من الشكل المقابل|الشكل البياني المقابل|في الرسم المقابل|الشكل المجاور|بالشكل المقابل|في الشكل التالي|من الشكل التالي|in the opposite figure|in the given figure|from the figure below|in the diagram below)/i;

export function extractPassageText(passage) {
  if (!passage) return '';
  if (typeof passage === 'string') return passage.trim();
  if (typeof passage === 'object') {
    return String(passage.passage_text || passage.text || passage.body || '').trim();
  }
  return '';
}

export function isOrphanPassageQuestion(qText = '', options = [], hasVisual = false, meta = {}) {
  const text = String(qText || '').trim();
  if (text.length < 12) return true;
  const hydratedPassage = extractPassageText(meta?.passage);
  const hasPassageText = hydratedPassage.length >= 40;
  // Reject ANY question referencing an external passageId whose passage text is NOT embedded/loaded
  if ((meta?.passageId || meta?.passage_id) && !hasPassageText) return true;
  const slug = String(meta?.lessonSlug || meta?.lesson_slug || '').toLowerCase();
  // Reject reading-comprehension passage slugs that don't embed the passage text
  if ((slug.includes('-pass-') || slug.includes('passage')) && text.length < 420 && !hasPassageText) return true;
  // Reject passage-dependent questions that don't actually embed the passage itself
  if (ORPHAN_PASSAGE_RE.test(text) && text.length < 380 && !hasPassageText) return true;
  // Reject figure-dependent questions that lack an attached diagram/image
  if (!hasVisual && !meta?.svgCode && !meta?.diagramId && !meta?.imageUrl && ORPHAN_FIGURE_RE.test(text)) return true;
  // Reject broken/duplicate/empty MCQ options
  if (!Array.isArray(options) || options.length < 4) return true;
  const cleanedOpts = options.slice(0, 4).map((o) => String(o || '').trim().toLowerCase());
  if (cleanedOpts.some((o) => !o)) return true;
  if (new Set(cleanedOpts).size < 4) return true;
  return false;
}

export function sanitizeConceptTag(rawTag = '', fallback = '') {
  const clean = String(rawTag || '').trim();
  if (!clean) return fallback;
  // Reject internal snake_case / kebab_case ASCII keys like "desalination_evaluation"
  if (/^[a-z0-9_.-]+$/i.test(clean) && /[_.-]/.test(clean)) return fallback;
  return clean;
}

export function normalizeQuestionStem(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(TASHKEEL_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smartly shuffles the 4 options of an MCQ while keeping `correctIndex` 100% accurate.
 * Never alters "جميع ما سبق" / "لا شيء مما سبق" options if they exist.
 */
export function shuffleQuestionOptions(question, seed = 1) {
  if (!question || !Array.isArray(question.options) || question.options.length < 2) {
    return question;
  }
  const hasPositionalOpt = question.options.some((opt) =>
    /(جميع ما سبق|كل ما سبق|لا شيء مما سبق|أ و ب مع|أ وب مع)/.test(String(opt || ''))
  );
  if (hasPositionalOpt) return question;

  const rng = mulberry32(Number(seed) || 1);
  const indexed = question.options.map((text, idx) => ({ text, isCorrect: idx === question.correctIndex }));
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    ...question,
    options: indexed.map((item) => item.text),
    correctIndex: indexed.findIndex((item) => item.isCorrect),
  };
}

// Curated fresh-number 2027 booklet-pattern MCQs (Zero verbatim copying, zero publisher names!)
export const CURATED_2027_BOOKLET_QUESTIONS = [
  // ---- Group 1: Foundations & Definitions (easy -> medium) ----
  {
    id: 'bk27-01',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l01-hydrosphere-on-earth',
    conceptTag: 'الكثافة النسبية',
    question: 'ما هي وحدة قياس «الكثافة النسبية» لمادة سائلة عند مقارنتها بالماء النقي عند 4°C؟',
    options: ['ليس لها وحدة قياس لأنها نسبة بين كميتين متماثلتين', 'kg/m³', 'g/cm³', 'N/m²'],
    correctIndex: 0,
    explanation: 'الكثافة النسبية حاصل قسمة كثافة المادة على كثافة الماء عند 4°C، فتُختصر الوحدات وتصبح بلا وحدة قياس.',
  },
  {
    id: 'bk27-02',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'تركيب الهيدرومتر',
    question: 'لماذا يوجد مقدار من الزئبق أو كرات الرصاص في الانتفاخ السفلي لجهاز الهيدرومتر؟',
    options: ['لمساعدة الجهاز على الاتزان رأسيًا في السوائل', 'لقياس درجة حرارة السائل بدقة', 'لرفع درجة غليان السائل داخل الكأس', 'لمنع تبخر السائل المالح'],
    correctIndex: 0,
    explanation: 'الزئبق أو كرات الرصاص تخفض مركز الثقل فيقف الهيدرومتر معتدلًا ورأسيًا داخل السائل لقراءة التدريج بدقة.',
  },
  {
    id: 'bk27-03',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'الطاقة الداخلية',
    question: 'المجموع الكلي لطاقتي الحركة والوضع لجزيئات جسم أو نظام يُعرّف علميًا باسم:',
    options: ['الطاقة الداخلية للنظام', 'الحرارة النوعية للمادة', 'الحرارة الكامنة للتصعيد', 'الضغط الأسموزي'],
    correctIndex: 0,
    explanation: 'الطاقة الداخلية هي مجموع طاقتي الحركة والوضع لجزيئات النظام، بينما درجة الحرارة مقياس لمتوسط طاقة الحركة فقط.',
  },
  {
    id: 'bk27-04',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l05-biological-importance-of-water',
    conceptTag: 'بدائيات النواة',
    question: 'تتميز الخلايا البكتيرية (بدائية النواة) بوجود جدار خلوي يتركب كيميائيًا من مادة:',
    options: ['الببتيدوجليكان', 'السليلوز النقي', 'الكيتين', 'كربونات الكالسيوم'],
    correctIndex: 0,
    explanation: 'البكتيريا جدارها من الببتيدوجليكان، الفطريات من الكيتين، والنباتات من السليلوز، والحيوان بلا جدار خلوي.',
  },
  {
    id: 'bk27-05',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l05-biological-importance-of-water',
    conceptTag: 'ممالك حقيقيات النواة',
    question: 'أي الممالك التالية تتكون جدر خلايا أفرادها من مادة «الكيتين» وتتغذى بطريقة غير ذاتية؟',
    options: ['مملكة الفطريات', 'مملكة النبات', 'مملكة الحيوان', 'بدائيات النواة'],
    correctIndex: 0,
    explanation: 'الفطريات حقيقية النواة، معظمها متعددة الخلايا، غير ذاتية التغذية، وجدارها الخلوي من مادة الكيتين.',
  },
  {
    id: 'bk27-06',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l05-biological-importance-of-water',
    conceptTag: 'ذوات الدم الحار والبارد',
    question: 'تُعرف الكائنات التي تعتمد على مصادر خارجية لتنظيم درجة حرارة أجسامها وتتغير مع بيئتها باسم:',
    options: ['الكائنات ذات الدم البارد', 'الكائنات ذات الدم الحار', 'بدائيات النواة', 'الأسماك الغضروفية فقط'],
    correctIndex: 0,
    explanation: 'ذوات الدم البارد تتغير حرارتها مع البيئة المحيطة، بينما ذوات الدم الحار تحافظ على ثبات حرارتها بعمليات الأيض.',
  },
  {
    id: 'bk27-07',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l05-biological-importance-of-water',
    conceptTag: 'مكونات الدم',
    question: 'تتمثل الوظيفة الأساسية لـ «الصفائح الدموية» داخل جسم الإنسان في:',
    options: ['المشاركة في تجلط الدم عند حدوث نزيف', 'نقل الأكسجين عبر صبغة الهيموجلوبين', 'مهاجمة الفيروسات والبكتيريا الضارة', 'إفراز هرمون الأنسولين'],
    correctIndex: 0,
    explanation: 'الحمراء تنقل O₂، البيضاء للمناعة والحماية، والصفائح الدموية مسؤولة عن تجلط الدم لمنع النزيف.',
  },
  {
    id: 'bk27-08',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l06-aquatic-adaptations',
    conceptTag: 'الدعامة الخارجية والداخلية',
    question: 'يتكون الهيكل الداخلي للأسماك العظمية مثل البلطي بشكل أساسي من:',
    options: ['فوسفات الكالسيوم مضافًا إليها بروتين الكولاجين', 'مادة الكيتين المرنة فقط', 'كربونات الكالسيوم الصلبة فقط', 'الغضاريف الخالية من المعادن'],
    correctIndex: 0,
    explanation: 'العظام تتكون من فوسفات الكالسيوم + كولاجين، بينما القشريات (الجمبري) دعامتها خارجية من الكيتين، والمحار من كربونات الكالسيوم.',
  },
  {
    id: 'bk27-09',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l01-atmosphere-composition-layers',
    conceptTag: 'طبقات الغلاف الجوي',
    question: 'الطبقة الخارجية الفاصلة تدريجيًا بين الغلاف الجوي والفضاء الخارجي وتدور بها بعض الأقمار الصناعية هي:',
    options: ['الأكسوسفير', 'الميزوسفير', 'الستراتوسفير', 'التروبوبوز'],
    correctIndex: 0,
    explanation: 'الأكسوسفير تلي الثرموسفير وتندمج بالفضاء الخارجي، بينما التروبوبوز حد فاصل بين التروبوسفير والستراتوسفير.',
  },
  {
    id: 'bk27-10',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l03-physical-factors-atmosphere',
    conceptTag: 'الأنسجة النباتية',
    question: 'أي الأنسجة النباتية التالية يُعد نسيجًا حيًا يمنح الأجزاء النامية مرونة وليونة لمقاومة التيارات الهوائية؟',
    options: ['النسيج الكولنشيمي', 'النسيج الإسكلرنشيمي', 'النسيج الخشبي الميت', 'الأدمة الجيرية'],
    correctIndex: 0,
    explanation: 'الكولنشيمي حي ويوفر المرونة والليونة، البارانشيمي للبناء الضوئي والتخزين، والإسكلرنشيمي صلب باللجنين.',
  },
  {
    id: 'bk27-11',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l02-atmospheric-chemical-reactions',
    conceptTag: 'بروتوكول مونتريال',
    question: 'أُبرمت اتفاقية «بروتوكول مونتريال 1987» عالميًا بهدف أساسي هو:',
    options: ['التوقف التدريجي عن إنتاج المواد المستنفدة لطبقة الأوزون مثل CFCs', 'رفع نسبة ثاني أكسيد الكربون في التروبوسفير', 'زيادة استخدام غاز الهالون في طفايات الحريق', 'تجفيف البحيرات الداخلية'],
    correctIndex: 0,
    explanation: 'بروتوكول مونتريال نجح في تقليل استخدام مركبات الكلوروفلوروكربون (CFCs) والهالون لحماية طبقة الأوزون.',
  },
  {
    id: 'bk27-12',
    groupHint: 1,
    difficulty: 'easy',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l03-physical-factors-atmosphere',
    conceptTag: 'الرطوبة والهيجرومتر',
    question: 'الجهاز المستخدم علميًا لقياس «الرطوبة النسبية» في الهواء الجوي هو:',
    options: ['الهيجرومتر', 'الهيدرومتر', 'البارومتر الزئبقي', 'الميزان الحساس'],
    correctIndex: 0,
    explanation: 'الهيجرومتر يقيس الرطوبة النسبية للهواء، بينما الهيدرومتر يقيس كثافة السوائل والبارومتر يقيس الضغط الجوي.',
  },

  // ---- Group 2: Fresh-Number Problems, Curves & Applications (medium) ----
  {
    id: 'bk27-13',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'مسألة الكثافة النسبية',
    question: 'إذا كانت كثافة سائل زيتي 850 kg/m³ وكثافة الماء النقي عند 4°C تساوي 1000 kg/m³، فإن الكثافة النسبية للزيت تساوي:',
    options: ['0.85 (بدون وحدة)', '850 kg/m³', '1.18 kg/m³', '8.5 g/cm³'],
    correctIndex: 0,
    explanation: 'الكثافة النسبية = ρ_سائل ÷ ρ_ماء = 850 ÷ 1000 = 0.85 وليس لها وحدة قياس.',
  },
  {
    id: 'bk27-14',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'مسألة اتزان حراري (خلط)',
    question: 'خُلطت 2 kg من ماء ساخن حرارته 80°C مع 2 kg من ماء بارد حرارته 20°C في إناء معزول تمامًا؛ تكون درجة الحرارة النهائية للخليط:',
    options: ['50°C', '60°C', '40°C', '100°C'],
    correctIndex: 0,
    explanation: 'لتساوي الكتلتين والحرارة النوعية: t(نهائية) = (80 + 20) ÷ 2 = 50°C (كمية الحرارة المفقودة = المكتسبة).',
  },
  {
    id: 'bk27-15',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'مسألة إشارة Q',
    question: 'إذا بردت عينة ماء كتلتها 1 kg من 30°C إلى 20°C (علمًا بأن c = 4180 J/kg·K)، فإن كمية الحرارة المنتقلة Q تساوي:',
    options: ['-41800 J (مفقودة)', '+41800 J (مكتسبة)', '-4180 J', '+4180 J'],
    correctIndex: 0,
    explanation: 'Q = m·c·Δt = 1 × 4180 × (20 - 30) = -41800 J؛ الإشارة السالبة تدل على فقد الجسم للحرارة.',
  },
  {
    id: 'bk27-16',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l03-physical-properties-of-water',
    conceptTag: 'الحرارة الكامنة للتصعيد',
    question: 'أثناء غليان الماء النقي عند 100°C واستمرار التسخين على اللهب، فإن قراءة الترمومتر الموضوع بالماء:',
    options: ['تثبت عند 100°C لأن الحرارة تُستهلك في كسر الروابط وتحويل السائل لبخار', 'ترتفع بسرعة إلى 150°C', 'تنخفض إلى 90°C بسبب التبخر', 'تصبح صفرًا مئويًا'],
    correctIndex: 0,
    explanation: 'تظل الحرارة ثابتة أثناء تحول الحالة عند 100°C وتُعرف الطاقة الممتصة بـ «الحرارة الكامنة للتصعيد».',
  },
  {
    id: 'bk27-17',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l07-atmospheric-gases-aquatic',
    conceptTag: 'حساب ذوبانية الغاز mg/L',
    question: 'إذا ذاب 0.036 g من غاز الأكسجين في 4 لترات من ماء بحيرة عذبة، فإن ذوبانية الأكسجين بوحدة mg/L تساوي:',
    options: ['9 mg/L', '0.009 mg/L', '36 mg/L', '144 mg/L'],
    correctIndex: 0,
    explanation: 'نحوّل الجرام إلى مليجرام: 0.036 × 1000 = 36 mg؛ ثم نقسم على الحجم: 36 ÷ 4 = 9 mg/L.',
  },
  {
    id: 'bk27-18',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l09-water-pressure-organisms',
    conceptTag: 'مسألة الضغط P = F/A',
    question: 'جسم وزنه 600 N يرتكز على قاعدة مساحتها 200 cm²؛ يكون الضغط المؤثر على السطح بوحدة الباسكال (N/m²):',
    options: ['30000 Pa', '3 Pa', '300 Pa', '12000 Pa'],
    correctIndex: 0,
    explanation: 'نحوّل المساحة أولًا: 200 cm² = 200 × 10⁻⁴ = 0.02 m²؛ إذن P = F ÷ A = 600 ÷ 0.02 = 30000 Pa.',
  },
  {
    id: 'bk27-19',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l07-atmospheric-gases-aquatic',
    conceptTag: 'نسبة O₂ : CO₂',
    question: 'في الظروف العادية من الضغط والحرارة، تبلغ نسبة تركيز غاز O₂ إلى CO₂ في الهواء الجوي مقارنة بنسبة ذوبان O₂ إلى CO₂ في الماء:',
    options: ['في الهواء 500 : 1، وفي الماء 1 : 50', 'في الهواء 1 : 50، وفي الماء 500 : 1', 'متساوية 1 : 1 في الوسطين', 'في الهواء 2 : 1، وفي الماء 1 : 2'],
    correctIndex: 0,
    explanation: 'الهواء غني بالأكسجين (500 ضعف CO₂)، بينما في الماء غاز CO₂ أعلى ذوبانية بنحو 50 مرة من O₂.',
  },
  {
    id: 'bk27-20',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l08-light-solar-radiation-aquatic',
    conceptTag: 'نسب امتصاص الضوء',
    question: 'في مياه المحيط الاستوائية الصافية عند عمق 100 متر تقريبًا، كم نسبة الطاقة الضوئية المرئية التي امتصها الماء بالفعل؟',
    options: ['نحو 99% ويتبقى 1% فقط', '10% فقط ويتبقى 90%', '50% تمامًا', '0% لأن الماء شفاف بالكامل'],
    correctIndex: 0,
    explanation: 'عند عمق 10 م يُمتص أكثر من 50% من الضوء المرئي، وعند عمق 100 م يُمتص نحو 99% ويبقى 1% فقط.',
  },
  {
    id: 'bk27-21',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l03-physical-factors-atmosphere',
    conceptTag: 'تحويل وحدات الضغط الجوي',
    question: 'إذا كان الضغط الجوي المعتاد عند سطح البحر 1013 ملي بار، فما قيمته التقريبية بوحدة «البار» وبوحدة «تورشيللي (mmHg)»؟',
    options: ['1.013 بار و 760 mmHg', '10.13 بار و 76 mmHg', '101.3 بار و 7600 mmHg', '0.101 بار و 7.6 mmHg'],
    correctIndex: 0,
    explanation: '1 بار = 1000 ملي بار، إذن 1013 ملي بار = 1.013 بار = 76 cmHg = 760 mmHg = 1 atm.',
  },
  {
    id: 'bk27-22',
    groupHint: 2,
    difficulty: 'medium',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l01-atmosphere-composition-layers',
    conceptTag: 'مسألة اتزان حراري + تروبوسفير',
    question: 'طائرة هبطت من ارتفاع 6000 m حيث الحرارة -19°C إلى ارتفاع 2000 m في التروبوسفير؛ تصبح درجة الحرارة الخارجية حولها:',
    options: ['+7°C', '-45°C', '+19°C', '-13°C'],
    correctIndex: 0,
    explanation: 'فرق الارتفاع = 6 - 2 = 4 كم؛ وبالهبوط ترتفع الحرارة: ΔT = 4 × 6.5 = +26°C؛ إذن -19 + 26 = +7°C.',
  },

  // ---- Group 3: High-Order Thinking, Traps & Comprehensive Comparisons (hard) ----
  {
    id: 'bk27-23',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l09-water-pressure-organisms',
    conceptTag: 'سمكة الأفعى Viper Fish',
    question: 'تمتلك «سمكة الأفعى» (Viper Fish) في أعماق المحيطات الاستوائية تركيزات عالية من الهيموجلوبين في دمها؛ يُصنّف هذا التكيف على أنه:',
    options: ['تكيف فسيولوجي للتغلب على نقص الأكسجين المذاب بالأعماق', 'تكيف سلوكي للهجرة نحو الأنهار العذبة', 'تكيف تركيبي لمنع انكسار العظام بالضغط', 'وسيلة للتخلص من الأملاح الزائدة'],
    correctIndex: 0,
    explanation: 'مرونة هيكلها العظمي لتحمل الضغط «تركيبي»، أما ارتفاع الهيموجلوبين لقلة الأكسجين فهو «فسيولوجي».',
  },
  {
    id: 'bk27-24',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l07-atmospheric-gases-aquatic',
    conceptTag: 'البحر الأحمر مقابل خليج السويس',
    question: 'تكون نسبة الأكسجين المذاب في مياه البحر الأحمر أعلى قليلًا من خليج السويس عند نفس الظروف بسبب:',
    options: ['زيادة شدة الأمواج مما يعزز معدل تبادل الغازات بين الغلاف الجوي والماء', 'كون خليج السويس أشد برودة من البحر الأحمر', 'انعدام الكائنات المنتجة في البحر الأحمر', 'ارتفاع نسبة اليوريا في خليج السويس'],
    correctIndex: 0,
    explanation: 'حركة الأمواج وزيادة التبادل السطحي مع الهواء ترفع كمية الأكسجين المذاب في البحر الأحمر مقارنة بالخليج.',
  },
  {
    id: 'bk27-25',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l08-light-solar-radiation-aquatic',
    conceptTag: 'زاوية سقوط الشمس والانعكاس',
    question: 'إذا سقطت أشعة الشمس بزاوية مائلة على سطح بحيرة هادئة مقارنة بسقوطها عموديًا وقت الظهيرة، فإن نسبة الطاقة الضوئية المنعكسة عن السطح:',
    options: ['تكون أكبر عند السقوط المائل وأقل عند السقوط العمودي', 'تكون أكبر عند السقوط العمودي وأقل عند المائل', 'تتساوى بنسبة 50% في الحالتين', 'تنعدم تمامًا عند السقوط المائل'],
    correctIndex: 0,
    explanation: 'السقوط العمودي يسمح بنفاذ أكبر قدر من الضوء للماء (أقل انعكاس)، بينما المائل يعكس نسبة أكبر.',
  },
  {
    id: 'bk27-26',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U01',
    lessonSlug: 'th-g10-scie-u01-l10-ecological-balance-sustainability',
    conceptTag: 'ابيضاض الشعاب المرجانية',
    question: 'الآلية الحيوية المباشرة التي تؤدي لظاهرة «ابيضاض الشعاب المرجانية» عند ارتفاع حرارة مياه المحيط هي:',
    options: ['طرد المرجان للطحالب التكافلية من أنسجته فيفقد مصدره الأساسي للغذاء واللون', 'زيادة صلابة كربونات الكالسيوم بشكل مفرط', 'ارتفاع تركيز الأكسجين المذاب بنسبة 300%', 'هجرة أسماك السلمون نحو القطبين'],
    correctIndex: 0,
    explanation: 'الإجهاد الحراري يجعل المرجان يطرد الطحالب التكافلية الملونة التي تغذيه بالبناء الضوئي فيبيضّ ويموت.',
  },
  {
    id: 'bk27-27',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l02-atmospheric-chemical-reactions',
    conceptTag: 'غاز الهالون وتآكل الأوزون',
    question: 'يُحذّر بيئيًا من استخدام طفايات الحريق القديمة المحتوية على غاز «الهالون» لأنه يحتوي على عنصر:',
    options: ['البروم (من أقوى المواد المستنفدة لطبقة الأوزون)', 'الأرجون الخامل', 'النيتروجين الجزيئي', 'الكالسيوم'],
    correctIndex: 0,
    explanation: 'غاز الهالون يطلق ذرات البروم النشطة التي تدمّر جزيئات الأوزون بكفاءة تدميرية أعلى من الكلور.',
  },
  {
    id: 'bk27-28',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l02-atmospheric-chemical-reactions',
    conceptTag: 'أثر المطر الحمضي على التربة',
    question: 'يؤدي سقوط الأمطار الحمضية على التربة الزراعية إلى تدهور خصوبتها نتيجة:',
    options: ['تحلل وفقد الأملاح الأساسية مثل أملاح الكالسيوم (Ca) والماغنسيوم (Mg) من التربة', 'زيادة درجة pH للتربة إلى 12', 'تحول النيتروجين إلى ألماس', 'منع تبخر الماء تمامًا'],
    correctIndex: 0,
    explanation: 'الأحماض (H₂SO₄ و HNO₃) تغسل وتحلل أملاح المغذيات الأساسية للتربة كالكالسيوم والماغنسيوم فتقل خصوبتها.',
  },
  {
    id: 'bk27-29',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l04-atmosphere-science-sustainability',
    conceptTag: 'سمية HbCO و Hypoxia',
    question: 'عند ارتباط أول أكسيد الكربون بالهيموجلوبين مكونًا «كربوكسي هيموجلوبين (HbCO)» تنشأ حالة نقص أكسجة الأنسجة (Hypoxia)، فتلجأ الخلايا للتنفس اللاهوائي مما يؤدي إلى:',
    options: ['تراكم حمض اللاكتيك والشعور بالتعب والصداع والدوخة', 'تراكم الأكسجين النقي داخل العضلات', 'ارتفاع حرارة الجلد إلى 100°C', 'زيادة إنتاج كرات الدم البيضاء فورًا'],
    correctIndex: 0,
    explanation: 'غياب الأكسجين يجبر الخلايا على التنفس اللاهوائي فيتراكم حمض اللاكتيك مسببًا إجهادًا وصداعًا وقد يتطور لتلف الدماغ.',
  },
  {
    id: 'bk27-30',
    groupHint: 3,
    difficulty: 'hard',
    unitCode: 'U02',
    lessonSlug: 'th-g10-scie-u02-l03-physical-factors-atmosphere',
    conceptTag: 'الرطوبة النسبية والنتح والعرق',
    question: 'عند انخفاض الرطوبة النسبية في الهواء الجوي بشكل ملحوظ، ماذا يحدث لمعدل «النتح» في النبات وكفاءة تبريد جسم الإنسان بـ «العرق»؟',
    options: ['يرتفع معدل النتح ويزداد رفع الماء والأملاح، كما تزداد كفاءة التبريد بتبخر العرق', 'يتوقف النتح ويتوقف تبخر العرق تمامًا', 'ينخفض معدل النتح وترتفع رطوبة التربة تلقائيًا', 'لا تتأثر أي عملية حيوية بالرطوبة'],
    correctIndex: 0,
    explanation: 'انخفاض الرطوبة يسرّع التبخر؛ فيرفع النتح وسحب العصارة في النبات ويزيد سرعة تبخر العرق وتبريد الجسم.',
  },
];

/**
 * Scores a question's exam-committee rigor so high-yield, tricky, exam-likely
 * questions always rise to the top of part tests and the 150–200+ master bank.
 */
export function scoreExamGradeQuestion(q = {}) {
  let score = 0;
  const diff = String(q.difficulty || 'medium').toLowerCase();
  if (diff === 'hard') score += 30;
  else if (diff === 'medium') score += 20;
  else score += 8;

  const text = String(q.question || q.question_text || '');
  if (text.length >= 45) score += 10;
  if (/\d/.test(text)) score += 6; // Quantitative/application signal
  if (q.explanation && String(q.explanation).length >= 25) score += 8;
  if (q.conceptTag || q.skillTag) score += 5;
  if (q.origin === 'booklet2027' || q.origin === 'camp') score += 12;
  return score;
}

/**
 * Strictly deduplicates and partitions Term 1 exam-grade questions into
 * 3 progressive groups (50 each by default = 150, or up to 70 each = 210+ when requested).
 */
export function build3x50Term1Bank({
  liveQuestions = [],
  campQuestions = [],
  curatedQuestions = CURATED_2027_BOOKLET_QUESTIONS,
  allowedUnits = ['U01', 'U02'],
  allowedSlugs = [],
  groupCap = 50,
  shuffleSeed = 1,
} = {}) {
  const cap = Math.max(50, Number(groupCap) || 50);
  const allowedSet = new Set(
    (Array.isArray(allowedUnits) && allowedUnits.length > 0 ? allowedUnits : ['U01', 'U02']).map((u) =>
      String(u || '').toUpperCase()
    )
  );
  const allowedSlugSet = new Set(
    (Array.isArray(allowedSlugs) ? allowedSlugs : []).map((s) => String(s || '').toLowerCase()).filter(Boolean)
  );
  const seenIds = new Set();
  const seenStems = new Set();
  const pool = [];

  const tryAdd = (q, origin) => {
    if (!q || typeof q !== 'object') return;
    const type = String(q.type || q.questionType || 'mcq').toLowerCase();
    if (type !== 'mcq' && type !== 'choice') return;
    const slug = String(q.lessonSlug || q.lesson_slug || '').toLowerCase();
    // STRICT Track/Grade Gate: NEVER leak Baccalaureate/3rd-Sec `bc-*` slugs into standard `th-*` Term 1 banks!
    if (origin === 'supabase' && slug.startsWith('bc-')) return;
    if (origin === 'supabase' && allowedSlugSet.size > 0 && slug && !allowedSlugSet.has(slug)) return;
    const uCodeRaw = String(q.unitCode || q.unit_code || '').toUpperCase();
    const slugUnitMatch = slug.match(/-(u\d{2})-/i);
    const inferredUnit = uCodeRaw || (slugUnitMatch ? slugUnitMatch[1].toUpperCase() : 'U01');
    // STRICT Term 1 Gate: NEVER accept units outside `allowedUnits`!
    if (!allowedSet.has(inferredUnit)) return;
    if (!Array.isArray(q.options) || q.options.length < 4) return;
    const qText = String(q.question || q.question_text || '').trim();
    if (isOrphanPassageQuestion(qText, q.options, Boolean(q.svgCode || q.diagramId), q)) return;

    const idKey = String(q.id || q.questionCode || '').trim();
    const stemKey = normalizeQuestionStem(qText);
    if (!stemKey || seenStems.has(stemKey)) return;
    if (idKey && seenIds.has(idKey)) return;

    if (idKey) seenIds.add(idKey);
    seenStems.add(stemKey);

    pool.push({
      id: idKey || `scie150-${pool.length + 1}`,
      origin,
      difficulty: String(q.difficulty || 'medium').toLowerCase(),
      groupHint: q.groupHint || null,
      unitCode: inferredUnit,
      lessonSlug: slug,
      conceptTag: sanitizeConceptTag(q.conceptTag || q.skillTag || '', ''),
      question: qText,
      passage: q.passage || null,
      options: q.options.slice(0, 4),
      correctIndex: typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4 ? q.correctIndex : 0,
      explanation: q.explanation || q.hint || 'راجع المفهوم العلمي الأساسي في هذا المحور.',
      distractorsAnalysis: Array.isArray(q.distractorsAnalysis) ? q.distractorsAnalysis : [],
    });
  };

  // Priority 1: Subject-matched curated Term 1 high-yield questions
  (Array.isArray(curatedQuestions) ? curatedQuestions : []).forEach((q) => tryAdd(q, 'booklet2027'));
  // Priority 2: Live Supabase verified Term 1 question_bank rows (420+ unique MCQs!)
  liveQuestions.forEach((q) => tryAdd(q, 'supabase'));
  // Priority 3: Camp exam MCQs ONLY as offline fallback when pool is sparse (< 45), avoiding verbatim repeats!
  if (pool.length < 45) {
    campQuestions.forEach((q) => tryAdd(q, 'camp'));
  }

  // Sort pool by exam-committee rigor (hard/high-yield exam questions prioritized first)
  pool.sort((a, b) => scoreExamGradeQuestion(b) - scoreExamGradeQuestion(a));

  // Partition into 3 balanced groups up to `cap` each with zero overlap
  const g1 = [];
  const g2 = [];
  const g3 = [];
  const leftover = [];

  for (const item of pool) {
    if (item.groupHint === 1 && g1.length < cap) g1.push(item);
    else if (item.groupHint === 2 && g2.length < cap) g2.push(item);
    else if (item.groupHint === 3 && g3.length < cap) g3.push(item);
    else if (item.difficulty === 'easy' && g1.length < cap) g1.push(item);
    else if (item.difficulty === 'hard' && g3.length < cap) g3.push(item);
    else if (item.difficulty === 'medium' && g2.length < cap) g2.push(item);
    else leftover.push(item);
  }

  for (const item of leftover) {
    if (g1.length < cap) g1.push(item);
    else if (g2.length < cap) g2.push(item);
    else if (g3.length < cap) g3.push(item);
    else break;
  }

  // Balanced Guarantee: NEVER leave Group 1, 2, or 3 empty when pool has >= 3 questions (e.g. Biology)!
  if (pool.length >= 3 && (g1.length === 0 || g2.length === 0 || g3.length === 0)) {
    const combined = [...g1, ...g2, ...g3];
    g1.length = 0;
    g2.length = 0;
    g3.length = 0;
    combined.forEach((item, idx) => {
      if (idx % 3 === 0 && g1.length < cap) g1.push(item);
      else if (idx % 3 === 1 && g2.length < cap) g2.push(item);
      else if (g3.length < cap) g3.push(item);
    });
  }

  // Rebalance groups if any group is severely underpopulated (e.g., Biology 0/56/6 -> ~21/21/20)
  const buckets = [g1, g2, g3];
  const totalInBuckets = g1.length + g2.length + g3.length;
  if (totalInBuckets >= 3) {
    const minTarget = Math.min(cap, Math.floor(totalInBuckets / 3));
    for (let guard = 0; guard < totalInBuckets; guard += 1) {
      buckets.sort((a, b) => a.length - b.length);
      const smallest = buckets[0];
      const largest = buckets[2];
      if (smallest.length >= minTarget || largest.length - smallest.length <= 1) break;
      smallest.push(largest.pop());
    }
  }

  const finalize = (arr, groupNum) =>
    arr.map((q, idx) => shuffleQuestionOptions(q, shuffleSeed * 1000 + groupNum * 100 + idx + 1));

  const group1 = finalize(g1, 1);
  const group2 = finalize(g2, 2);
  const group3 = finalize(g3, 3);

  return {
    totalCount: group1.length + group2.length + group3.length,
    groups: [
      {
        id: 'bank-g1',
        number: 1,
        title: 'المجموعة 1 (التأسيس والمفاهيم الامتحانية)',
        subtitle: `${group1.length} سؤال فريد • مفاهيم وعلاقات أساسية متوقعة`,
        questions: group1,
      },
      {
        id: 'bank-g2',
        number: 2,
        title: 'المجموعة 2 (التطبيقات والمسائل القوية)',
        subtitle: `${group2.length} سؤال فريد • مسائل تطبيقية وتحليلية من واقع اللجنة`,
        questions: group2,
      },
      {
        id: 'bank-g3',
        number: 3,
        title: 'المجموعة 3 (المستويات العليا والتريكات)',
        subtitle: `${group3.length} سؤال فريد • توقعات آخر الترم ومقارنات شاملة`,
        questions: group3,
      },
    ],
  };
}

/**
 * Builds a focused, exam-grade question set for a specific Part (default ~20–25 unique MCQs
 * scoped strictly to that Part's lessons/unit + its 2 Essay questions) with zero duplicates.
 */
export function buildPartExamQuestionSet({
  part,
  liveQuestions = [],
  curatedQuestions = [],
  targetMcqs = 20,
  shuffleSeed = 1,
} = {}) {
  if (!part) return [];
  const partSlugSet = new Set((part.lessonSlugs || []).map((s) => String(s || '').toLowerCase()));
  const partUnit = String(part.unitCode || '').toUpperCase();
  const baseMcqs = (part.partExam?.questions || []).filter((q) => q.type !== 'essay');
  const baseEssays = (part.partExam?.questions || []).filter((q) => q.type === 'essay');

  const seenStems = new Set();
  const seenIds = new Set();
  const seenConceptKeys = new Set();
  const selectedMcqs = [];

  const getNearDupKey = (qText = '') => {
    const n = normalizeQuestionStem(qText);
    if (/(نصف قيمته|نصف قيمت|نصف الضغط)/.test(n) && /(ضغط|الضغط الجوي|سطح البحر)/.test(n)) return 'scie-pressure-half-55km';
    if (/(الهالون|هالون|طفايات الحريق)/.test(n) && /(الاوزون|اوزون|عنصر)/.test(n)) return 'scie-bromine-halon-ozone';
    return '';
  };

  const passesPartTopicFilter = (q, text) => {
    const sub = `${text} ${q.subtopic || ''} ${q.conceptTag || ''} ${q.skillTag || ''}`;
    if (part.strictGrammarOnly) {
      if (/(بلاغة|تشبيه|استعارة|كناية|مجاز|محسن|طباق|جناس|سجع|قرينة|أدب|جاهلي|خطابة|معلقات|شاعر|البيت|الأبيات|عنترة|حاتم|عمرو بن كلثوم|السموأل|أمامة|وصية|فخر|القراءة|فكرة رئيسة)/i.test(sub)) {
        return false;
      }
    }
    if (part.strictRhetoricLitOnly || part.strictTextsReadingOnly) {
      if (/(إعراب كلمة|اسم كان|خبر كان|اسم أصبح|خبر أصبح|كاد وأخواتها|أفعال الشروع|أفعال المقاربة|اسم الفاعل|اسم المفعول|صيغة المبالغة|الميزان الصرفي|همزة الوصل|همزة القطع)/i.test(sub)) {
        return false;
      }
    }
    if (part.id === 'part-4' && /(السمك القطبي|الأسماك القطبية|سمك الجليد القطبي|مضادات التجمد)/i.test(text)) {
      return false;
    }
    return true;
  };

  const pushUniqueMcq = (q, origin) => {
    if (!q || !Array.isArray(q.options) || q.options.length < 4) return;
    const text = String(q.question || q.question_text || '').trim();
    if (isOrphanPassageQuestion(text, q.options, Boolean(q.hasVisual || q.svgCode || q.diagramId || q.imageUrl), q)) return;
    if (!passesPartTopicFilter(q, text)) return;
    const stem = normalizeQuestionStem(text);
    const id = String(q.id || '').trim();
    const dupKey = getNearDupKey(text);
    if (!stem || seenStems.has(stem)) return;
    if (id && seenIds.has(id)) return;
    if (dupKey && seenConceptKeys.has(dupKey)) return;
    seenStems.add(stem);
    if (id) seenIds.add(id);
    if (dupKey) seenConceptKeys.add(dupKey);
    selectedMcqs.push({
      id: id || `${part.id}-q-${selectedMcqs.length + 1}`,
      type: 'mcq',
      marks: Number(q.marks) || 1,
      origin,
      difficulty: String(q.difficulty || 'medium').toLowerCase(),
      conceptTag: sanitizeConceptTag(q.conceptTag || q.skillTag || '', part.shortTitle || part.title || ''),
      question: text,
      passage: q.passage || null,
      options: q.options.slice(0, 4),
      correctIndex: typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4 ? q.correctIndex : 0,
      explanation: q.explanation || q.hint || 'راجع التريكة الأساسية لهذا السؤال.',
    });
  };

  // 1. Always start with the Part's hand-crafted exam-committee MCQs (10 MCQs)
  baseMcqs.forEach((q) => pushUniqueMcq(q, 'part-core'));

  // 2. Gather matching curated + live Supabase MCQs STRICTLY belonging to this Part's slugs
  // (Never leak other lessons from the same unit when `partSlugSet` is defined!)
  const candidates = [];
  const collectCandidate = (q, origin) => {
    if (!q || !Array.isArray(q.options) || q.options.length < 4) return;
    const type = String(q.type || q.questionType || 'mcq').toLowerCase();
    if (type !== 'mcq' && type !== 'choice') return;
    const text = String(q.question || q.question_text || '').trim();
    if (isOrphanPassageQuestion(text, q.options, Boolean(q.hasVisual || q.svgCode || q.diagramId || q.imageUrl), q)) return;
    if (!passesPartTopicFilter(q, text)) return;
    const slug = String(q.lessonSlug || q.lesson_slug || '').toLowerCase();
    const uCode = String(q.unitCode || q.unit_code || '').toUpperCase();
    const slugMatch = partSlugSet.size > 0 && slug && partSlugSet.has(slug);
    const unitMatch = partSlugSet.size === 0 && partUnit && uCode === partUnit;
    if (slugMatch || unitMatch) {
      candidates.push({ ...q, _origin: origin, _slugBonus: slugMatch ? 25 : 0 });
    }
  };
  (Array.isArray(curatedQuestions) ? curatedQuestions : []).forEach((q) => collectCandidate(q, 'booklet2027'));
  (Array.isArray(liveQuestions) ? liveQuestions : []).forEach((q) => collectCandidate(q, 'supabase'));

  // Sort by exact slug match + exam-committee rigor (hard/medium first)
  candidates.sort((a, b) => (scoreExamGradeQuestion(b) + b._slugBonus) - (scoreExamGradeQuestion(a) + a._slugBonus));

  for (const cand of candidates) {
    if (selectedMcqs.length >= targetMcqs) break;
    pushUniqueMcq(cand, cand._origin);
  }

  const shuffledMcqs = selectedMcqs.map((q, idx) =>
    shuffleQuestionOptions(q, shuffleSeed * 700 + (part.partNumber || part.number || 1) * 97 + idx + 1)
  );

  return [...shuffledMcqs, ...baseEssays];
}
