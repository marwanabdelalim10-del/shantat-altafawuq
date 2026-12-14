// Interactive Egyptian Curriculum Symbol & Term Glossary for Shantat Al-Tafawuq
// Zero AI cost, 0ms instant lookup when a student taps any symbol, unit, or key term on the chalkboard.

export const GLOSSARY_ENTRIES = [
  // ==================== PHYSICS & SCIENCE SYMBOLS ====================
  {
    key: 'ρe',
    aliases: ['ρe1', 'ρe2', 'ρ'],
    title: 'المقاومة النوعية (ρe)',
    unit: 'Ω·m (أوم × متر)',
    meaning: 'صفة فيزيائية مميزة لنوع المادة (زي بصمة الصباع)، تتوقف فقط على «نوع المادة» و«درجة الحرارة» ولا تتغير بتغير طول السلك أو مساحته.',
  },
  {
    key: 'σ',
    aliases: ['σ1', 'σ2'],
    title: 'التوصيلية الكهربية (σ)',
    unit: 'Ω⁻¹·m⁻¹ (أوم⁻¹ × متر⁻¹)',
    meaning: 'مقلوب المقاومة النوعية (σ = 1 / ρe)، وتقيس قدرة المادة على توصيل التيار الكهربي. كلما كبرت σ كان الموصل أفضل مثل النحاس.',
  },
  {
    key: 'Ω·m',
    aliases: ['Ω.m'],
    title: 'أوم × متر (Ω·m)',
    unit: 'وحدة المقاومة النوعية',
    meaning: 'وحدة قياس المقاومة النوعية للمادة، وتُستنتج من القانون ρe = (R × A) / L.',
  },
  {
    key: 'Ω⁻¹·m⁻¹',
    aliases: ['Ω⁻¹.m⁻¹'],
    title: 'أوم⁻¹ × متر⁻¹ (Ω⁻¹·m⁻¹)',
    unit: 'وحدة التوصيلية الكهربية',
    meaning: 'وحدة قياس التوصيلية الكهربية (وتُسمى أيضًا سيمينز / متر S·m⁻¹).',
  },
  {
    key: 'Ω',
    aliases: ['أوم'],
    title: 'الأوم (Ω)',
    unit: 'وحدة قياس المقاومة الكهربية',
    meaning: 'وحدة قياس المقاومة الكهربية، وتساوي فولت / أمبير (1 Ω = 1 V / 1 A).',
  },
  {
    key: 'π',
    aliases: ['باي'],
    title: 'النسبة التقريبية باي (π)',
    unit: 'ثابت رياضي ≈ 3.14 أو 22/7',
    meaning: 'النسبة بين محيط الدائرة وقطرها، وتُستخدم لحساب مساحة مقطع السلك الدائري A = π r².',
  },
  {
    key: 'Vol',
    aliases: [],
    title: 'الحجم (Vol)',
    unit: 'm³ (متر مكعب)',
    meaning: 'حجم السلك الأسطواني = مساحة المقطع × الطول (Vol = A × L). يظل ثابتًا في مسائل «سحب أو إعادة تشكيل السلك».',
  },
  {
    key: 'R',
    aliases: ['R1', 'R2'],
    title: 'المقاومة الكهربية (R)',
    unit: 'Ω (الأوم)',
    meaning: 'الممانعة التي يلقاها التيار الكهربي أثناء مروره في موصل نتيجة تصادم الإلكترونات بذراته. تُحسب من R = V / I أو R = ρe × (L / A).',
  },
  {
    key: 'V',
    aliases: ['V1', 'V2', 'فولت'],
    title: 'فرق الجهد الكهربي (V)',
    unit: 'V (الفولت)',
    meaning: 'الشغل المبذول لنقل شحنة مقدارها 1 كولوم بين نقطتين في الدائرة (V = W / Q = I × R).',
  },
  {
    key: 'I',
    aliases: ['I1', 'I2', 'أمبير'],
    title: 'شدة التيار الكهربي (I)',
    unit: 'A (الأمبير)',
    meaning: 'كمية الشحنة الكهربية المارة عبر مقطع من موصل في الثانية الواحدة (I = Q / t = V / R).',
  },
  {
    key: 'L',
    aliases: ['L1', 'L2', 'L1²', 'L2²', 'L²'],
    title: 'طول السلك (L)',
    unit: 'm (المتر)',
    meaning: 'طول الموصل بالمتر؛ تتناسب المقاومة الكهربية طرديًا مع طول السلك (كلما زاد الطول زادت المقاومة).',
  },
  {
    key: 'A',
    aliases: ['A1', 'A2', 'A1²', 'A2²', 'A²'],
    title: 'مساحة مقطع السلك (A)',
    unit: 'm² (متر مربع)',
    meaning: 'مساحة المقطع العرضي للسلك (A = π r²). تتناسب المقاومة عكسيًا مع مساحة المقطع (السلك السميك مقاومته أقل).',
  },
  {
    key: 'r',
    aliases: ['r1', 'r2', 'r²', 'r1²', 'r2²', 'r1⁴', 'r2⁴', 'r⁴'],
    title: 'نصف قطر السلك (r)',
    unit: 'm (المتر)',
    meaning: 'نصف قطر المقطع الدائري للسلك (ويساوي نصف القطر d/2). عند ثبوت الطول تتناسب R عكسيًا مع r²، وعند سحب السلك تتناسب عكسيًا مع r⁴.',
  },
  {
    key: 'Q',
    aliases: [],
    title: 'كمية الشحنة الكهربية (Q)',
    unit: 'C (الكولوم)',
    meaning: 'إجمالي الشحنة الكهربية المارة في الموصل، وتساوي I × t أو n × e (عدد الإلكترونات × شحنة الإلكترون).',
  },
  {
    key: 'P',
    aliases: ['Pw'],
    title: 'القدرة الكهربية (P)',
    unit: 'W (الوات)',
    meaning: 'معدل استهلاك الطاقة الكهربية في الثانية: P = V × I = I² × R = V² / R.',
  },

  // ==================== KEY SCIENTIFIC TERMS ====================
  {
    key: 'المقاومة النوعية',
    aliases: [],
    title: 'المقاومة النوعية (ρe)',
    unit: 'Ω·m',
    meaning: 'مقاومة سلك من المادة طوله 1 متر ومساحة مقطعه 1 متر مربع عند درجة حرارة معينة؛ صفة مميزة للمادة فقط.',
  },
  {
    key: 'التوصيلية الكهربية',
    aliases: [],
    title: 'التوصيلية الكهربية (σ)',
    unit: 'Ω⁻¹·m⁻¹',
    meaning: 'مقلوب المقاومة النوعية، وتعبّر عن سهولة مرور التيار الكهربي في المادة. تتوقف فقط على نوع المادة ودرجة الحرارة.',
  },
  {
    key: 'قانون أوم',
    aliases: [],
    title: 'قانون أوم',
    unit: 'V = I × R',
    meaning: 'عند ثبوت درجة الحرارة، تتناسب شدة التيار المار في موصل تناسبًا طرديًا مع فرق الجهد بين طرفيه.',
  },
  {
    key: 'سحب السلك',
    aliases: ['سُحب', 'أُعيد تشكيله', 'إعادة تشكيل'],
    title: 'فكرة «سحب / إعادة تشكيل السلك»',
    unit: 'Vol = A × L = ثابت',
    meaning: 'لما يُسحب نفس السلك، حجمه يظل ثابتًا؛ فلو زاد طوله للضعف تقل مساحته للنصف تلقائيًا، وبالتالي تزداد مقاومته 4 أضعاف (R ∝ L²).',
  },
  {
    key: 'المقاومة الكهربية',
    aliases: [],
    title: 'المقاومة الكهربية (R)',
    unit: 'Ω (الأوم)',
    meaning: 'الممانعة التي يلقاها التيار الكهربي أثناء مروره في موصل نتيجة تصادم الإلكترونات بذرات الموصل.',
  },
  {
    key: 'pH',
    aliases: ['الأس الهيدروجيني'],
    title: 'الأس الهيدروجيني (pH)',
    unit: 'مقياس من 0 إلى 14',
    meaning: 'مقياس يحدد درجة حموضة أو قلوية المحلول: أقل من 7 حمضي، يساوي 7 متعادل، أكبر من 7 قلوي (قاعدي).',
  },
  {
    key: 'الأكسدة',
    aliases: [],
    title: 'عملية الأكسدة',
    unit: 'فقد إلكترونات',
    meaning: 'عملية كيميائية تفقد فيها الذرة أو الأيون إلكترونات، مما يؤدي إلى زيادة عدد التأكسد.',
  },
  {
    key: 'الاختزال',
    aliases: [],
    title: 'عملية الاختزال',
    unit: 'اكتساب إلكترونات',
    meaning: 'عملية كيميائية تكتسب فيها الذرة أو الأيون إلكترونات، مما يؤدي إلى نقص عدد التأكسد.',
  },
  {
    key: 'العامل الحفاز',
    aliases: [],
    title: 'العامل الحفاز',
    unit: 'يقلل طاقة التنشيط',
    meaning: 'مادة تزيد من سرعة التفاعل الكيميائي بتقليل طاقة التنشيط دون أن تستهلك أو تغير من موضع الاتزان.',
  },
  {
    key: 'DNA',
    aliases: [],
    title: 'الحمض النووي (DNA)',
    unit: 'لولب مزدوج',
    meaning: 'الجزيء البيولوجي الحامل للمعلومات الوراثية في الكائن الحي، ويتكون من شريطين من النيوكليوتيدات.',
  },
  {
    key: 'ATP',
    aliases: [],
    title: 'عملة الطاقة (ATP)',
    unit: 'أدينوسين ثلاثي الفوسفات',
    meaning: 'المركب المسؤول عن تخزين ونقل الطاقة داخل الخلايا الحية لتشغيل العمليات الحيوية.',
  },

  // ==================== ARABIC & HUMANITIES TERMS ====================
  {
    key: 'الاستعارة المكنية',
    aliases: [],
    title: 'الاستعارة المكنية',
    unit: 'بلاغة عربية',
    meaning: 'تشبيه حُذف منه المشبّه به وأُتي بشيء من لوازمه يدل عليه (مثل: «ابتسم الزمان» — شبّه الزمان بإنسان يبتسم وحذف الإنسان).',
  },
  {
    key: 'الاستعارة التصريحية',
    aliases: [],
    title: 'الاستعارة التصريحية',
    unit: 'بلاغة عربية',
    meaning: 'تشبيه حُذف منه المشبّه وصُرّح بالمشبّه به فقط (مثل: «عبر الأسود القناة» — والمقصود الجنود).',
  },
  {
    key: 'الكناية',
    aliases: [],
    title: 'الكناية',
    unit: 'بلاغة عربية',
    meaning: 'لفظ أُطلق وأُريد به لازم معناه مع جواز إرادة المعنى الأصلي، وسر جمالها: الإتيان بالمعنى مصحوبًا بالدليل عليه في إيجاز وتجسيم.',
  },
  {
    key: 'الطباق',
    aliases: [],
    title: 'الطباق',
    unit: 'محسّن بديعي',
    meaning: 'الجمع بين الكلمة وضدها في الكلام (مثل: الليل والنهار)، وسر جماله: يوضح المعنى ويؤكده.',
  },
  {
    key: 'المبتدأ',
    aliases: [],
    title: 'المبتدأ',
    unit: 'نحو — مرفوع دائمًا',
    meaning: 'الاسم المرفوع الذي تبدأ به الجملة الاسمية ونتحدث عنه، ويتمّم معناه الخبر.',
  },
  {
    key: 'الفاعل',
    aliases: [],
    title: 'الفاعل',
    unit: 'نحو — مرفوع دائمًا',
    meaning: 'من قام بالفعل أو اتصف به، ونسأل عنه بـ «مين اللي عمل الفعل؟».',
  },
  {
    key: 'الحال',
    aliases: [],
    title: 'الحال',
    unit: 'نحو — منصوب دائمًا',
    meaning: 'اسم نكرة منصوب يبيّن هيئة صاحبه المعرفة وقت حدوث الفعل، ونسأل عنه بـ «كيف؟».',
  },
  {
    key: 'التمييز',
    aliases: [],
    title: 'التمييز',
    unit: 'نحو',
    meaning: 'اسم نكرة يُذكر لإزالة إبهام اسم قبله (ملفوظ: وزن/كيل/مساحة/عدد) أو إبهام جملة قبله (ملحوظ مثل: ازداد الطالب علمًا).',
  },
];

// Build lookup map & sorted match list (longest keys first so "ρe" matches before "e" or "R1" before "R")
const LOOKUP = new Map();
const ALL_TOKENS = [];

for (const entry of GLOSSARY_ENTRIES) {
  LOOKUP.set(entry.key, entry);
  ALL_TOKENS.push(entry.key);
  for (const alias of entry.aliases || []) {
    LOOKUP.set(alias, entry);
    ALL_TOKENS.push(alias);
  }
}

ALL_TOKENS.sort((a, b) => b.length - a.length);

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ASCII_WORD_RE = /^[A-Za-z0-9]+$/;

// Tokenize a string into plain text chunks and clickable glossary term chunks
export function tokenizeGlossaryText(text = '') {
  const input = String(text || '');
  if (!input) return [{ text: '', entry: null }];

  // Match longer tokens first; enforce word boundaries for pure Latin/ASCII symbols like R, V, I, L, A, r
  const parts = ALL_TOKENS.map((tok) => {
    const esc = escapeRegex(tok);
    if (ASCII_WORD_RE.test(tok)) {
      return `(?<![A-Za-z0-9_])${esc}(?![A-Za-z0-9_])`;
    }
    return esc;
  });

  const re = new RegExp(`(${parts.join('|')})`, 'g');
  const out = [];
  let lastIndex = 0;
  let match;

  while ((match = re.exec(input)) !== null) {
    if (match.index > lastIndex) {
      out.push({ text: input.slice(lastIndex, match.index), entry: null });
    }
    const matchedText = match[0];
    const entry = LOOKUP.get(matchedText) || null;
    out.push({ text: matchedText, entry });
    lastIndex = re.lastIndex;
  }

  if (lastIndex < input.length) {
    out.push({ text: input.slice(lastIndex), entry: null });
  }

  return out.length ? out : [{ text: input, entry: null }];
}

// Extract unique glossary entries found across all points in a chalkboard segment (for quick-tap pills)
export function extractGlossaryForSegment(segment) {
  if (!segment) return [];
  const combined = [
    segment.boardTitle || '',
    ...(Array.isArray(segment.boardPoints) ? segment.boardPoints : []),
    segment.trapWrong || '',
    segment.trapRight || '',
  ].join(' ');
  const tokens = tokenizeGlossaryText(combined);
  const seen = new Set();
  const list = [];
  for (const t of tokens) {
    if (t.entry && !seen.has(t.entry.key)) {
      seen.add(t.entry.key);
      list.push(t.entry);
    }
  }
  return list.slice(0, 8);
}
