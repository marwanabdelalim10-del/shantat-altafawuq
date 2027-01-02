// Hybrid Two-Layer Essay Grading Engine (Layer 1: Instant 0ms Deterministic Scientific Rubric Matcher,
// Layer 2: Optional /api/tutor?mode=grade_essay AI Semantic Refinement for free-form student phrasing).
// Pure JS (Zero JSX / React Native imports) so Node unit tests can import directly.

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const SUB_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const TASHKEEL_RE = /[\u064B-\u065F\u0670\u0640]/g;

const STOP_WORDS = new Set([
  'في', 'من', 'الي', 'إلي', 'على', 'علي', 'عن', 'مع', 'او', 'أو', 'ثم', 'حتى', 'حتي',
  'ان', 'أن', 'إن', 'لا', 'ما', 'لم', 'لن', 'قد', 'كل', 'بعض', 'هذا', 'هذه', 'ذلك',
  'تلك', 'التي', 'الذي', 'الذين', 'هو', 'هي', 'هم', 'كان', 'كانت', 'يكون', 'تكون',
  'عند', 'بين', 'خلال', 'بسبب', 'لان', 'لأن', 'حيث', 'كما', 'اي', 'أي', 'جدا', 'فقط',
  'مثل', 'عبر', 'نحو', 'فوق', 'تحت', 'امام', 'وراء', 'بعد', 'قبل', 'دون', 'بدون',
  'الماء', 'درجه', 'الدرس', 'السؤال', 'الاجابه', 'علل', 'فسر', 'ماذا', 'يحدث', 'احسب',
]);

// Canonical equivalence groups so paraphrased scientific answers get full deterministic credit
const SYNONYM_GROUPS = [
  ['روابط هيدروجينيه', 'رابطه هيدروجينيه', 'الروابط الهيدروجينيه', 'الرابطه الهيدروجينيه', 'هيدروجينيه'],
  ['تساهميه قطبيه', 'رابطه تساهميه قطبيه', 'قطبيه جزيء الماء', 'مركب قطبي', 'قطبيه'],
  ['حامضي', 'حمضي', 'تاثير حامضي', 'محلول حامضي', 'اقل من 7', 'اصغر من 7', '< 7', '<7'],
  ['قاعدي', 'قلوي', 'تاثير قاعدي', 'محلول قاعدي', 'اكبر من 7', 'اعلي من 7', '> 7', '>7'],
  ['متعادل', 'محلول متعادل', 'يساوي 7', '= 7', '=7'],
  ['تزداد', 'يزداد', 'يرتفع', 'ترتفع', 'زياده', 'تزيد', 'يزيد', 'علاقه طرديه', 'طرديا', 'طرديه'],
  ['تقل', 'يقل', 'ينخفض', 'تنخفض', 'نقص', 'نقصان', 'انخفاض', 'علاقه عكسيه', 'عكسيا', 'عكسيه'],
  ['4c', '4 م', '4 س', '4 درجات', '4 درجه', 'اربع درجات', 'اربعه سيليزيوس'],
  ['حراره نوعيه', 'الحراره النوعيه', '4180', '4.18'],
  ['تحت الحمراء', 'الاشعه تحت الحمراء', 'اشعه تحت حمراء', 'طويله الموجه', 'ir'],
  ['فوق البنفسجيه', 'الاشعه فوق البنفسجيه', 'اشعه فوق بنفسجيه', 'uv'],
  ['التروبوسفير', 'طبقه التروبوسفير', 'المضطربه'],
  ['الستراتوسفير', 'طبقه الستراتوسفير', 'الغلاف الاوزوني'],
  ['الميزوسفير', 'طبقه الميزوسفير'],
  ['الثرموسفير', 'طبقه الثرموسفير', 'الايونوسفير'],
  ['الاسموزيه', 'الضغط الاسموزي', 'خاصيه اسموزيه', 'التنظيم الاسموزي'],
  ['بلورات سداسيه', 'سداسيه الشكل', 'فراغات بينيه', 'يزداد حجمه', 'تمدد شاذ'],
  ['تحمض المحيطات', 'حموضه المحيطات', 'حمض الكربونيك', 'h2co3', 'تآكل الاصداف', 'كربونات الكالسيوم'],
  ['الاحتباس الحراري', 'الصوبه الزجاجيه', 'غازات دفيئه', 'الغازات الدفيئه', 'احترار عالمي'],
  ['اول اكسيد الكربون', 'co', 'هيموجلوبين', 'كربوكسي هيموجلوبين'],
  ['اليوريا', 'بولينا', 'تركيز عال من اليوريا'],
  ['البروتينات المضاده للتجمد', 'مضادات التجمد', 'بروتينات ضد التجمد'],
  // Multi-subject semantic synonym groups (Physics, Chemistry, Biology, Math, History, Arabic)
  ['ضغط', 'القوه علي المساحه', 'f/a', 'باسكال', 'نيوتن لكل متر مربع'],
  ['كثافه', 'الكتله علي الحجم', 'm/v', 'كتله وحده الحجوم'],
  ['انكسار', 'تغير اتجاه الضوء', 'انحراف الشعاع', 'اختلاف سرعه الضوء'],
  ['انعكاس كلي', 'زاويه حرجه', 'اكبر من الزاويه الحرجه', 'الياف ضوئيه'],
  ['مول', 'عدد افوجادرو', '6.02', 'الكتله الموليه'],
  ['رابطه ايونيه', 'فقد واكتساب الكترونات', 'فلز ولافلز', 'تجاذب كهربي'],
  ['رابطه تساهميه', 'مشاركه بالالكترونات', 'مساهمه بالالكترونات', 'لا فلزات'],
  ['بناء ضوئي', 'البلاستيدات الخضراء', 'كلوروفيل', 'تحويل الطاقه الضوئيه'],
  ['تنفس خلوي', 'الميتوكوندريا', 'انتاج atp', 'اكسده الجلوكوز'],
  ['هندسه', 'مثلث', 'جيب الزاويه', 'جيب التمام', 'قانون الجيب'],
  ['استعاره', 'تشبيه بليغ', 'حذف المشبه', 'حذف المشبه به', 'تصوير', 'خيال'],
  ['طباق', 'تضاد', 'يوضح المعني ويؤكده', 'يبرز المعني'],
  ['هجره', 'انتقال القبائل', 'ترحيل', 'تركوا اليمن'],
  ['حريه', 'استقلال', 'تحرر', 'عدم التبعيه'],
  ['تعليم', 'المعرفه', 'العلم', 'الثقافه', 'بناء العقيده'],
];

// Direct scientific contradiction pairs (if target expects side A and student explicitly writes side B without A)
const CONTRADICTION_PAIRS = [
  [['حامضي', 'حمضي', 'اقل من 7', 'اصغر من 7'], ['قاعدي', 'قلوي', 'اكبر من 7', 'اعلي من 7']],
  [['تروبوسفير', 'التروبوسفير'], ['ستراتوسفير', 'الستراتوسفير']],
  [['تحت الحمراء'], ['فوق البنفسجيه']],
  [['ماء عذب', 'المياه العذبه'], ['ماء مالح', 'المياه المالحه']],
];

function replaceDigitChars(str = '') {
  let out = String(str || '');
  for (let i = 0; i < 10; i += 1) {
    out = out
      .split(ARABIC_INDIC_DIGITS[i]).join(String(i))
      .split(SUB_DIGITS[i]).join(String(i))
      .split(SUP_DIGITS[i]).join(String(i));
  }
  return out;
}

export function normalizeScientificArabic(raw = '') {
  let s = replaceDigitChars(raw)
    .toLowerCase()
    .replace(TASHKEEL_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/°\s*c|درجه مئويه|درجات مئويه|سيليزيوس|سليزيوس/g, 'c')
    .replace(/°\s*f|فهرنهايت/g, 'f')
    .replace(/\bkelvin\b|كلفن/g, 'k')
    .replace(/×|✕|\*/g, 'x')
    .replace(/−|–|—/g, '-')
    .replace(/[،؛:,.!?؟"«»()[\]{}/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize spacing between numbers and common units (e.g. "4 c" -> "4c", "10 m" -> "10m")
  s = s.replace(/(\d+(?:\.\d+)?)\s*(c|f|k|atm|pa|km|cmhg|mmhg|nm|j)\b/g, '$1$2');
  return s;
}

function stripArabicAffixes(token = '') {
  let w = String(token || '').trim();
  if (w.length <= 3) return w;
  w = w.replace(/^(وال|بال|كال|فال|لل|ال)/, '');
  if (w.length > 4) {
    w = w.replace(/(ات|ون|ين|ها|هم|هن|يه|ه)$/, '');
  }
  return w;
}

function expandTokenEquivalents(phraseNorm = '') {
  const variants = new Set([phraseNorm]);
  for (const group of SYNONYM_GROUPS) {
    const normGroup = group.map((g) => normalizeScientificArabic(g));
    // Only expand exact synonym-group phrases — NEVER collapse a full multi-word sentence into a single verb like "تقل"!
    if (normGroup.some((g) => g && phraseNorm === g)) {
      normGroup.forEach((g) => {
        if (g) variants.add(g);
      });
    }
  }
  return Array.from(variants);
}

function matchesKeywordOrStem(studentNorm, studentStems, candidateRaw) {
  const candNorm = normalizeScientificArabic(candidateRaw);
  if (!candNorm) return false;

  const equivalents = expandTokenEquivalents(candNorm);
  for (const eq of equivalents) {
    if (studentNorm.includes(eq)) return true;
    const eqTokens = eq.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
    if (eqTokens.length > 0) {
      const matchedCount = eqTokens.filter((tok) => {
        if (studentNorm.includes(tok)) return true;
        const stem = stripArabicAffixes(tok);
        return stem.length >= 3 && studentStems.has(stem);
      }).length;
      if (matchedCount >= Math.ceil(eqTokens.length * 0.75)) {
        return true;
      }
    }
  }
  return false;
}

function hasDirectContradiction(studentNorm, expectedTextNorm) {
  for (const [sideA, sideB] of CONTRADICTION_PAIRS) {
    const normA = sideA.map(normalizeScientificArabic);
    const normB = sideB.map(normalizeScientificArabic);
    const expectsA = normA.some((a) => expectedTextNorm.includes(a)) && !normB.some((b) => expectedTextNorm.includes(b));
    const expectsB = normB.some((b) => expectedTextNorm.includes(b)) && !normA.some((a) => expectedTextNorm.includes(a));
    if (expectsA) {
      const wroteA = normA.some((a) => studentNorm.includes(a));
      const wroteB = normB.some((b) => studentNorm.includes(b));
      if (wroteB && !wroteA) return true;
    }
    if (expectsB) {
      const wroteB = normB.some((b) => studentNorm.includes(b));
      const wroteA = normA.some((a) => studentNorm.includes(a));
      if (wroteA && !wroteB) return true;
    }
  }
  return false;
}

/**
 * Auto-extracts 2 to 4 structured rubric pillars from a plain `model_answer` string
 * (used for live `public.question_bank` essay rows that only store `model_answer`).
 */
export function extractAutoRubricPoints(modelAnswer = '') {
  const clean = String(modelAnswer || '').trim();
  if (!clean) return [];

  const rawClauses = clean
    .split(/(?:؛|\n|(?:\.\s+)|(?:\(\d+\))|(?:،\s*(?:لأن|حيث|وبالتالي|مما يؤدي|بينما|وذلك)))/g)
    .map((c) => c.trim())
    .filter((c) => c.length >= 8);

  const selected = (rawClauses.length >= 2 ? rawClauses : [clean]).slice(0, 4);

  return selected.map((clause) => {
    const norm = normalizeScientificArabic(clause);
    const tokens = norm
      .split(' ')
      .filter((t) => (t.length >= 3 || /\d/.test(t)) && !STOP_WORDS.has(t));
    const uniqTokens = Array.from(new Set(tokens)).slice(0, 6);
    return {
      label: clause.length > 92 ? `${clause.slice(0, 89)}...` : clause,
      keywords: uniqTokens,
      requiredRatio: uniqTokens.length <= 2 ? 0.5 : 0.45,
    };
  });
}

function roundToHalfMark(val, maxMarks) {
  const clamped = Math.max(0, Math.min(maxMarks, val));
  return Math.round(clamped * 2) / 2;
}

/**
 * Layer 1: Deterministic 0ms Scientific Rubric Grader.
 * Evaluates student's essay answer against explicit `rubricPoints` (or auto-derived pillars from `modelAnswer`).
 *
 * Each item in `rubricPoints` can be:
 * - `{ label: '...', keywords: ['...', '...'], anyOf?: ['...'], weight?: 1 }`
 * - or a plain string `'...'`
 */
export function gradeEssayAgainstRubric({
  questionText = '',
  studentAnswer = '',
  modelAnswer = '',
  rubricPoints = [],
  maxMarks = 2,
} = {}) {
  const safeMax = Number(maxMarks) > 0 ? Number(maxMarks) : 2;
  const trimmedStudent = String(studentAnswer || '').trim();
  const studentNorm = normalizeScientificArabic(trimmedStudent);

  const pillars =
    Array.isArray(rubricPoints) && rubricPoints.length > 0
      ? rubricPoints.map((p) => {
          if (typeof p === 'string') {
            const auto = extractAutoRubricPoints(p)[0];
            return auto || { label: p, keywords: [p], weight: 1 };
          }
          return {
            label: String(p.label || p.point || ''),
            keywords: Array.isArray(p.keywords) ? p.keywords : [],
            anyOf: Array.isArray(p.anyOf) ? p.anyOf : [],
            antonyms: Array.isArray(p.antonyms) ? p.antonyms : [],
            weight: Number(p.weight) > 0 ? Number(p.weight) : 1,
            requiredRatio: typeof p.requiredRatio === 'number' ? p.requiredRatio : 0.5,
          };
        })
      : extractAutoRubricPoints(modelAnswer);

  if (!trimmedStudent || studentNorm.length < 3) {
    return {
      earnedMarks: 0,
      maxMarks: safeMax,
      scoreRatio: 0,
      status: 'wrong',
      engine: 'deterministic-rubric',
      matchedPoints: [],
      missingPoints: pillars.map((p) => p.label).filter(Boolean),
      modelAnswer: String(modelAnswer || ''),
      coachFeedback: 'اكتب إجابتك العلمية بهدوء (السبب العلمي + النتيجة أو القانون والوحدة) عشان ريان يصححهالك بدرجات اللجنة.',
    };
  }

  // Arabic Grammar Safeguard 1: Reject negated/false grammatical claims for كان/أخواتها (e.g. "أصبح فعل أمر مبني على السكون ولا يحتاج إلى فاعل أو اسم وخبر")
  const qNorm = normalizeScientificArabic(questionText);
  const isKanaFamilyQ = /(كان|اصبح|امسي|اضحي|ظل|بات|صار)/.test(qNorm) && /(تامه|ناقصه|تاما|ناقصا)/.test(qNorm);
  if (isKanaFamilyQ) {
    const falseGrammarClaim =
      /(لا يحتاج الي فاعل|لا يحتاج لفاعل|لا يحتاج الي اسم|لا يحتاج لاسم|فعل امر مبني علي السكون|لا يعمل في الجمله|حرف جر)/.test(
        studentNorm
      );
    if (falseGrammarClaim) {
      return {
        earnedMarks: 0,
        maxMarks: safeMax,
        scoreRatio: 0,
        status: 'wrong',
        engine: 'deterministic-rubric',
        matchedPoints: [],
        missingPoints: pillars.map((p) => p.label).filter(Boolean),
        modelAnswer: String(modelAnswer || ''),
        coachFeedback: 'انتبه يا بطل! الأفعال الناسخة (مثل أصبح/كان) أفعال ماضية ناسخة تحتاج إلى اسم وخبر في الناقصة أو فاعل في التامة، راجع النموذج الرسمي بالأسفل.',
      };
    }
  }

  // Arabic Grammar Safeguard 2: If question asks for كان/أخواتها «التامة» ONLY, reject a «ناقصة» sentence with accusative predicate (e.g. "أصبح الطالب نشيطًا")
  const asksForTammaOnly =
    /(كان|اصبح|امسي|اضحي|ظل|بات|صار)/.test(qNorm) &&
    /(تامه|تاما|فعلا تاما|فعل تام)/.test(qNorm) &&
    !/(فرق|قارن|ناقصه|ناقصا|جملتين|مرتين)/.test(qNorm);
  if (asksForTammaOnly) {
    const rawNoSpaces = trimmedStudent.trim();
    const looksNaqisaWithAccusative = /(?:كان|أصبح|اصبح|أمسى|امسى|أضحى|اضحى|ظل|بات|صار)\s+\S+\s+\S+(?:ًا|اً)(?=\s|$|[.،؛!؟])/.test(rawNoSpaces);
    if (looksNaqisaWithAccusative) {
      return {
        earnedMarks: 0,
        maxMarks: safeMax,
        scoreRatio: 0,
        status: 'wrong',
        engine: 'deterministic-rubric',
        matchedPoints: [],
        missingPoints: ['الجملة التي كتبتها «ناقصة» لأنها تحتوي على خبر منصوب (مثل: أصبح الطالب نشيطًا) وليست «تامة»!'],
        modelAnswer: String(modelAnswer || ''),
        coachFeedback: 'انتبه يا بطل! جملتك فيها اسم + خبر منصوب فتكون «ناقصة» وليست «تامة». في الفعل التام يكتفي بالفاعل فقط دون خبر منصوب (مثل: اجتهدنا فكان النجاح).',
      };
    }
  }

  const studentTokens = studentNorm.split(' ').filter(Boolean);
  const studentStems = new Set(studentTokens.map(stripArabicAffixes).filter((s) => s.length >= 3));

  const matchedPoints = [];
  const missingPoints = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const pillar of pillars) {
    const w = pillar.weight || 1;
    totalWeight += w;
    const pillarNorm = normalizeScientificArabic(`${pillar.label} ${(pillar.keywords || []).join(' ')}`);

    // Check explicit antonyms or direct scientific contradiction
    const hitExplicitAntonym =
      Array.isArray(pillar.antonyms) &&
      pillar.antonyms.length > 0 &&
      pillar.antonyms.some((ant) => {
        const antNorm = normalizeScientificArabic(ant);
        return antNorm && studentNorm.includes(antNorm);
      });

    if (hitExplicitAntonym || hasDirectContradiction(studentNorm, pillarNorm)) {
      missingPoints.push(pillar.label);
      continue;
    }

    let pillarScore = 0;

    // If `anyOf` groups exist, matching ANY phrase in `anyOf` satisfies this pillar
    if (Array.isArray(pillar.anyOf) && pillar.anyOf.length > 0) {
      const hitAny = pillar.anyOf.some((cand) => matchesKeywordOrStem(studentNorm, studentStems, cand));
      if (hitAny) pillarScore = 1;
    }

    // Also evaluate `keywords` (require meaningful coverage — never award partial credit for echoing a single generic word)
    if (pillarScore < 1 && Array.isArray(pillar.keywords) && pillar.keywords.length > 0) {
      const hits = pillar.keywords.filter((kw) => matchesKeywordOrStem(studentNorm, studentStems, kw)).length;
      const ratio = hits / pillar.keywords.length;
      const threshold = pillar.requiredRatio || 0.5;
      if (ratio >= threshold) {
        pillarScore = 1;
      } else if (hits >= 2 && ratio >= 0.34) {
        pillarScore = 0.5;
      }
    }

    // Fallback semantic stem overlap against pillar.label (never trigger when a pillar specifies an exact numeric answer)
    const pillarHasNumericTarget = /\b\d+(?:\.\d+)?\b/.test(pillarNorm);
    if (pillarScore === 0 && pillar.label && !pillarHasNumericTarget) {
      const labelTokens = normalizeScientificArabic(pillar.label)
        .split(' ')
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
      if (labelTokens.length >= 3) {
        const labelHits = labelTokens.filter((tok) => {
          if (studentNorm.includes(tok)) return true;
          const st = stripArabicAffixes(tok);
          return st.length >= 3 && studentStems.has(st);
        }).length;
        const labelRatio = labelHits / labelTokens.length;
        if (labelRatio >= 0.65) pillarScore = 1;
        else if (labelRatio >= 0.45 && labelHits >= 3) pillarScore = 0.5;
      }
    }

    if (pillarScore >= 0.75) {
      earnedWeight += w;
      if (pillar.label) matchedPoints.push(pillar.label);
    } else if (pillarScore > 0) {
      earnedWeight += w * 0.5;
      if (pillar.label) missingPoints.push(`${pillar.label} (محتاج تستكمل الصياغة العلمية كاملة)`);
    } else if (pillar.label) {
      missingPoints.push(pillar.label);
    }
  }

  const rawRatio = totalWeight > 0 ? earnedWeight / totalWeight : 0;
  const earnedMarks = roundToHalfMark(rawRatio * safeMax, safeMax);
  const scoreRatio = safeMax > 0 ? Number((earnedMarks / safeMax).toFixed(2)) : 0;
  const status = earnedMarks >= safeMax ? 'full' : earnedMarks > 0 ? 'partial' : 'wrong';

  let coachFeedback = '';
  if (status === 'full') {
    coachFeedback = 'إجابة نموذجية تستحق الدرجة النهائية في اللجنة! استوفيت كل العناصر العلمية بدقة.';
  } else if (status === 'partial') {
    coachFeedback = `فكرتك صح واقتنصت ${earnedMarks} من ${safeMax}! راجع العنصر البرتقالي الناقص عشان ما تخسرش نص درجة في التصحيح الرسمي.`;
  } else {
    coachFeedback = `محاولة جيدة لكن لم تذكر المفتاح العلمي المطلوب في نموذج التصحيح (${questionText ? 'ركّز في المطلوب المباشر للسؤال' : 'راجع النموذج الرسمي بالأسفل'}).`;
  }

  return {
    earnedMarks,
    maxMarks: safeMax,
    scoreRatio,
    status,
    engine: 'deterministic-rubric',
    matchedPoints,
    missingPoints,
    modelAnswer: String(modelAnswer || ''),
    coachFeedback,
  };
}

/**
 * Hybrid Grader: Runs instant Layer 1 first (0ms), and when phrasing is partial/ambiguous
 * and `apiUrl` is available, consults `/api/tutor` (`mode: 'grade_essay'`) for semantic credit.
 */
export async function gradeEssayHybrid({
  questionText = '',
  studentAnswer = '',
  modelAnswer = '',
  rubricPoints = [],
  maxMarks = 2,
  subjectName = 'العلوم المتكاملة',
  gradeName = 'الصف الأول الثانوي',
  apiUrl = '',
} = {}) {
  const localResult = gradeEssayAgainstRubric({
    questionText,
    studentAnswer,
    modelAnswer,
    rubricPoints,
    maxMarks,
  });

  // Fast-path: already full mark or empty/ultra-short input -> 0ms return, zero network cost!
  if (
    !apiUrl ||
    localResult.status === 'full' ||
    String(studentAnswer || '').trim().length < 8 ||
    typeof fetch !== 'function'
  ) {
    return localResult;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 6500) : null;

  try {
    const res = await fetch(`${String(apiUrl).replace(/\/$/, '')}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        mode: 'grade_essay',
        subjectName,
        gradeName,
        questionText,
        studentAnswer,
        modelAnswer,
        rubricPoints,
        maxMarks,
      }),
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return localResult;
    const data = await res.json();
    if (
      data?.ok &&
      data?.grading &&
      typeof data.grading.earnedMarks === 'number' &&
      data.grading.engine === 'gemini-rubric-v1'
    ) {
      return {
        ...localResult,
        ...data.grading,
        modelAnswer: String(modelAnswer || data.grading.modelAnswer || ''),
      };
    }
    return localResult;
  } catch {
    if (timer) clearTimeout(timer);
    return localResult;
  }
}
