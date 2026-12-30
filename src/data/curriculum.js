import {
  FULL_TEXTBOOK_BANKS,
  loadTextbookBank,
  isTextbookBankLoaded,
} from './questionBank';
import { loadVerifiedSecondaryBank } from '../services/questionBankLoader';

const { FEATURE_FLAGS } = require('../config/featureFlags');

export const OFFICIAL_BANKS = {};
export const VERIFIED_SECONDARY_BANKS = {};
export const VERIFIED_PREP_BANKS = {};

let verifiedSecondaryLoaded = false;

export function isSubjectBankReady(grade, subject) {
  const isSec = String(grade || '').endsWith('sec') || String(grade || '').endsWith('bac');
  const isPrep = String(grade || '').endsWith('prep');
  if (isSec && !verifiedSecondaryLoaded) return false;
  if (isPrep && !FEATURE_FLAGS.ENABLE_PREP_STAGE) return true;
  return isTextbookBankLoaded(grade, subject);
}

export async function ensureSubjectBankLoaded(system, grade, subject) {
  const isPrep = String(grade || '').endsWith('prep');
  if (isPrep && !FEATURE_FLAGS.ENABLE_PREP_STAGE) {
    return true;
  }

  const tasks = [loadTextbookBank(grade, subject)];

  const isSec = String(grade || '').endsWith('sec') || String(grade || '').endsWith('bac');
  if (isSec && !verifiedSecondaryLoaded) {
    tasks.push(
      loadVerifiedSecondaryBank().then((data) => {
        if (data && typeof data === 'object') {
          Object.assign(VERIFIED_SECONDARY_BANKS, data);
        }
        verifiedSecondaryLoaded = true;
      })
    );
  }

  await Promise.all(tasks);
  return true;
}

export const GOVERNORATES = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'القليوبية',
  'الدقهلية',
  'الشرقية',
  'الغربية',
  'المنوفية',
  'البحيرة',
  'كفر الشيخ',
  'دمياط',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
  'الوادي الجديد',
  'مطروح',
  'شمال سيناء',
  'جنوب سيناء',
];

export const CATEGORY_AVATARS = {
  science: { id: 'science', iconName: 'atom', label: 'علمي علوم', badge: 'بطل المسار العلمي', color: '#059669' },
  math: { id: 'math', iconName: 'math', label: 'علمي رياضة', badge: 'عبقري الرياضيات', color: '#2563eb' },
  arts: { id: 'arts', iconName: 'book', label: 'الشعبة الأدبية', badge: 'نجم الشعبة الأدبية', color: '#d97706' },
  bac: { id: 'bac', iconName: 'rocket', label: 'البكالوريا', badge: 'رائد البكالوريا', color: '#059669' },
  prep: { id: 'prep', iconName: 'compass', label: 'الإعدادي', badge: 'مستكشف الإعدادي', color: '#059669' },
  general1sec: { id: 'general1sec', iconName: 'student', label: 'أولى ثانوي', badge: 'بطل أولى ثانوي', color: '#2563eb' },
  teacher: { id: 'teacher', iconName: 'teacher', label: 'معلم', badge: 'معلم معتمد', color: '#d97706' },
};

export const SYSTEM_CONFIG = {
  thanawiya: {
    label: 'الثانوية العامة',
    grades: [
      { id: '3sec', name: 'الصف الثالث الثانوي' },
      { id: '2sec', name: 'الصف الثاني الثانوي' },
      { id: '1sec', name: 'الصف الأول الثانوي' },
    ],
    tracksByGrade: {
      '1sec': [
        {
          id: 'general_1sec',
          name: 'نظام عام موحد (بدون تشعيب)',
          noSplit: true,
          defaultAvatar: 'general1sec',
          subjects: [
            { id: 'integrated_science', name: 'العلوم المتكاملة' },
            { id: 'math', name: 'الرياضيات' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'history', name: 'التاريخ' },
            { id: 'english', name: 'اللغة الإنجليزية' },
            { id: 'philosophy', name: 'الفلسفة والمنطق' },
            { id: 'programming_ai', name: 'البرمجة والذكاء الاصطناعي' },
            { id: 'islamic_religion', name: 'التربية الدينية الإسلامية' },
          ],
        },
      ],
      '2sec': [
        {
          id: 'sci_2',
          name: 'الشعبة العلمية',
          defaultAvatar: 'science',
          subjects: [
            { id: 'physics', name: 'الفيزياء' },
            { id: 'chemistry', name: 'الكيمياء' },
            { id: 'biology', name: 'الأحياء' },
            { id: 'math', name: 'الرياضيات' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'english', name: 'اللغة الإنجليزية' },
          ],
        },
        {
          id: 'arts_2',
          name: 'الشعبة الأدبية',
          defaultAvatar: 'arts',
          subjects: [
            { id: 'history', name: 'التاريخ' },
            { id: 'geography', name: 'الجغرافيا' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'english', name: 'اللغة الإنجليزية' },
            { id: 'psychology', name: 'علم النفس والاجتماع' },
          ],
        },
      ],
      '3sec': [
        {
          id: 'sci_bio',
          name: 'علمي علوم',
          defaultAvatar: 'science',
          subjects: [
            { id: 'physics', name: 'الفيزياء' },
            { id: 'chemistry', name: 'الكيمياء' },
            { id: 'biology', name: 'الأحياء' },
            { id: 'arabic', name: 'اللغة العربية' },
          ],
        },
        {
          id: 'sci_math',
          name: 'علمي رياضة',
          defaultAvatar: 'math',
          subjects: [
            { id: 'math', name: 'الرياضيات' },
            { id: 'physics', name: 'الفيزياء' },
            { id: 'chemistry', name: 'الكيمياء' },
            { id: 'arabic', name: 'اللغة العربية' },
          ],
        },
        {
          id: 'arts',
          name: 'الشعبة الأدبية',
          defaultAvatar: 'arts',
          subjects: [
            { id: 'history', name: 'التاريخ' },
            { id: 'geography', name: 'الجغرافيا' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'english', name: 'اللغة الإنجليزية' },
            { id: 'psychology', name: 'علم النفس والاجتماع' },
          ],
        },
      ],
    },
  },
  baccalaureate: {
    label: 'البكالوريا المصرية',
    grades: [
      { id: '3bac', name: 'السنة الثالثة (التخصص)' },
      { id: '2bac', name: 'السنة الثانية (المسار)' },
      { id: '1bac', name: 'السنة الأولى (تأسيسي عام)' },
    ],
    tracksByGrade: {
      '1bac': [
        {
          id: 'bac_general',
          name: 'سنة تأسيسية عامة (بدون تشعيب)',
          noSplit: true,
          defaultAvatar: 'bac',
          subjects: [
            { id: 'integrated_science', name: 'العلوم المتكاملة' },
            { id: 'math', name: 'الرياضيات' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'history', name: 'التاريخ' },
            { id: 'english', name: 'اللغة الإنجليزية' },
            { id: 'philosophy', name: 'الفلسفة والمنطق' },
            { id: 'programming_ai', name: 'البرمجة والذكاء الاصطناعي' },
            { id: 'islamic_religion', name: 'التربية الدينية الإسلامية' },
          ],
        },
      ],
      default: [
        {
          id: 'bac_med',
          name: 'مسار الطب وعلوم الحياة',
          defaultAvatar: 'science',
          subjects: [
            { id: 'biology', name: 'علوم الحياة' },
            { id: 'chemistry', name: 'الكيمياء' },
            { id: 'physics', name: 'الفيزياء' },
          ],
        },
        {
          id: 'bac_eng',
          name: 'مسار الهندسة والحاسبات',
          defaultAvatar: 'bac',
          subjects: [
            { id: 'math', name: 'الرياضيات المتقدمة' },
            { id: 'physics', name: 'الفيزياء التطبيقية' },
            { id: 'chemistry', name: 'الكيمياء' },
          ],
        },
        {
          id: 'bac_biz',
          name: 'مسار الأعمال والإنسانيات',
          defaultAvatar: 'arts',
          subjects: [
            { id: 'history', name: 'التاريخ' },
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'english', name: 'اللغة الإنجليزية' },
          ],
        },
      ],
    },
  },
  prep: {
    label: 'المرحلة الإعدادية',
    grades: [
      { id: '3prep', name: 'الصف الثالث الإعدادي' },
      { id: '2prep', name: 'الصف الثاني الإعدادي' },
      { id: '1prep', name: 'الصف الأول الإعدادي' },
    ],
    tracksByGrade: {
      default: [
        {
          id: 'prep_gen',
          name: 'المسار العام (بدون تشعيب)',
          noSplit: true,
          defaultAvatar: 'prep',
          subjects: [
            { id: 'arabic', name: 'اللغة العربية' },
            { id: 'math', name: 'الرياضيات' },
            { id: 'science', name: 'العلوم' },
            { id: 'social', name: 'الدراسات الاجتماعية' },
            { id: 'english', name: 'اللغة الإنجليزية' },
            { id: 'ict', name: 'تكنولوجيا المعلومات' },
          ],
        },
      ],
    },
  },
};

export function getTracksForGrade(systemKey, gradeId) {
  const sys = SYSTEM_CONFIG[systemKey] || SYSTEM_CONFIG.thanawiya;
  return sys.tracksByGrade[gradeId] || sys.tracksByGrade.default || Object.values(sys.tracksByGrade)[0];
}

export const SEASON_STAGES = [
  { id: 1, iconName: 'compass', title: 'محطة التأسيس', desc: 'مفاتيح المنهج والأساسيات', xp: '+150 XP', status: 'done' },
  { id: 2, iconName: 'flask', title: 'محطة التطبيق', desc: 'مسائل الربط والقوانين المهمة', xp: '+250 XP', status: 'done' },
  { id: 3, iconName: 'rocket', title: 'محطة أفكار الامتحانات (أنت هنا)', desc: 'أسئلة النظام الجديد والاستنتاج', xp: '+350 XP', status: 'current' },
  { id: 4, iconName: 'shield', title: 'محطة المستويات العليا', desc: 'أصعب أفكار امتحانات الوزارة', xp: '+500 XP', status: 'locked' },
  { id: 5, iconName: 'trophy', title: 'كنز التفوق (نهائي السنة)', desc: 'ختام العام الدراسي وتتويج أوائل الجمهورية', xp: '+1000 XP', status: 'locked', isTreasure: true },
];

export const QUESTION_SETS = {
  // 3rd Secondary Physics (100% MCQ — including conceptual essay-in-MCQ format)
  physics_3sec: [
    {
      level: 'القفل 1 • تأسيس (3 ثانوي)',
      type: 'choice',
      question: 'مقاومتان 6 أوم و 3 أوم متصلتان على التوازي، ثم اتصلتا على التوالي مع مقاومة 8 أوم. ما قيمة المقاومة الكلية؟',
      context: 'سؤال تأسيس على توصيل المقاومات — اختر الإجابة الصحيحة.',
      options: ['6 أوم', '10 أوم', '14 أوم', '17 أوم'],
      correctIndex: 1,
      hint: 'مقاومة التوازي = (6 × 3) ÷ (6 + 3) = 2 أوم، ثم نجمعها على التوالي مع 8 أوم فتكون المقاومة الكلية = 10 أوم.',
    },
    {
      level: 'القفل 2 • تطبيق (3 ثانوي)',
      type: 'choice',
      question: 'عند زيادة طول سلك معدني للضعف مع ثبوت مساحة مقطعه ودرجة حرارته، فإن المقاومة النوعية لمادته:',
      context: 'سؤال على نمط نواتج التعلم للثانوية العامة.',
      options: ['تزداد للضعف', 'تقل للنصف', 'تظل ثابتة لا تتغير', 'تزداد أربعة أمثال'],
      correctIndex: 2,
      hint: 'المقاومة النوعية خاصية فيزيائية مميزة للمادة تتوقف على نوع المادة ودرجة الحرارة فقط ولا تتأثر بطول السلك.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (كيرشوف)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: ما الترتيب الصحيح لتطبيق قانون كيرشوف الثاني في مسار مغلق؟',
      context: 'اقرأ الفقرات الأربع بعناية؛ ثلاث فقرات بها خطأ علمي وفقرة واحدة فقط صحيحة تماماً.',
      options: [
        'نفرض اتجاهات التيار في الأفرع، ثم نختار مساراً مغلقاً واتجاه دوران، ثم نحدد إشارات القوى الدافعة وفروق الجهد، ثم نطبّق ΣV_B = Σ(I × R).',
        'نطبّق المعادلة ΣV_B = Σ(I × R) أولاً بدون تحديد اتجاهات التيار، ثم نختار المسار المغلق في النهاية.',
        'نجمع جميع المقاومات على التوازي أولاً ثم نفرض أن القوة الدافعة للبطاريات تساوي صفراً دائماً.',
        'نحدد اتجاه التيار في فرع واحد فقط ونهمل باقي الأفرع لأن قانون كيرشوف الثاني لا يعتمد على الإشارات.',
      ],
      correctIndex: 0,
      hint: 'الترتيب العلمي الدقيق: فرض اتجاهات التيار ← اختيار المسار واتجاه الدوران ← تحديد الإشارات ← تطبيق ΣV_B = Σ(I × R).',
    },
    {
      level: 'القفل 4 • مستويات عليا (باب الخروج)',
      type: 'choice',
      question: 'في دائرة مغلقة، إذا زادت المقاومة الخارجية المتصلة ببطارية لها مقاومة داخلية r، فإن قراءة الفولتميتر بين قطبي البطارية:',
      context: 'استخدم العلاقة V = V_B - I·r للوصول للحل.',
      options: ['تقل', 'تزداد', 'تظل ثابتة', 'تنعدم فوراً'],
      correctIndex: 1,
      hint: 'زيادة المقاومة الكلية تقلل شدة التيار I، وبما أن V = V_B - I·r فإن المطروح (I·r) يقل فتزداد قراءة الفولتميتر V.',
    },
  ],
  // 1st Secondary Integrated Science
  integrated_science: [
    {
      level: 'القفل 1 • تأسيس (العلوم المتكاملة)',
      type: 'choice',
      question: 'كم يساوي الرقم الهيدروجيني (pH) للماء النقي المتعادل عند 25°C؟',
      context: 'منهج العلوم المتكاملة للصف الأول الثانوي — الغلاف المائي.',
      options: ['0', '5', '7', '14'],
      correctIndex: 2,
      hint: 'المحاليل الحمضية أقل من 7 والقاعدية أكبر من 7، أما الماء النقي المتعادل فيساوي 7 تماماً.',
    },
    {
      level: 'القفل 2 • تطبيق (العلوم المتكاملة)',
      type: 'choice',
      question: 'يرجع ارتفاع درجة غليان الماء مقارنة بباقي المركبات المشابهة له إلى وجود:',
      context: 'تطبيق على خصائص الماء الكيميائية.',
      options: ['روابط أيونية', 'روابط هيدروجينية بين جزيئاته', 'روابط فلزية', 'قوى تنافر'],
      correctIndex: 1,
      hint: 'الروابط الهيدروجينية بين جزيئات الماء تحتاج طاقة حرارية كبيرة لكسرها مما يرفع درجة غليانه.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (دورة الماء)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: كيف تسير مراحل الدورة الهيدرولوجية للماء في الطبيعة؟',
      context: 'ثلاث فقرات تحتوي على خطأ في الترتيب أو المفهوم وفقرة واحدة فقط صحيحة.',
      options: [
        'يتبخر الماء بفعل الشمس، ثم يصعد البخار لطبقات الجو العليا، ثم يتكثف مكوناً السحب، وأخيراً يسقط المطر ويعود للأرض.',
        'يسقط المطر أولاً من الفضاء ثم يتكثف على سطح البحر ثم يتحول إلى جليد بدون تبخر.',
        'يتكثف بخار الماء تحت سطح الأرض أولاً ثم يتبخر داخل السحب ليعود إلى الغلاف الجوي.',
        'يحدث التبخر فقط في فصل الشتاء ثم تتجمد السحب وتبقى معلقة دون هطول.',
      ],
      correctIndex: 0,
      hint: 'تبدأ الدورة الهيدرولوجية بالتبخر ثم الصعود ثم التكثف وتكوّن السحب وأخيراً الهطول وعودة الماء للأرض.',
    },
    {
      level: 'القفل 4 • مستويات عليا (1 ثانوي)',
      type: 'choice',
      question: 'عند انخفاض درجة حرارة الماء من 4°C إلى 0°C فإن كثافته:',
      context: 'ظاهرة شذوذ الماء وأثرها على الكائنات البحرية.',
      options: ['تزداد باستمرار', 'تقل ويزداد حجمه', 'تصل للصفر', 'تظل ثابتة'],
      correctIndex: 1,
      hint: 'كثافة الماء تكون أقصى ما يمكن عند 4°C ثم تقل عند التبريد للصفر ويزداد حجمه فيطفو الجليد فوق الماء.',
    },
  ],
  // Chemistry
  chemistry: [
    {
      level: 'القفل 1 • تأسيس (الكيمياء)',
      type: 'choice',
      question: 'ما العدد الذري لعنصر الكروم (Cr) الذي يشذ في توزيعه الإلكتروني؟',
      context: 'منهج الكيمياء — العناصر الانتقالية.',
      options: ['22', '24', '26', '29'],
      correctIndex: 1,
      hint: 'العدد الذري للكروم 24 وتوزيعه الإلكتروني [Ar] 4s¹ 3d⁵ ليكون المستوى الفرعي d نصف ممتلئ وأكثر استقراراً.',
    },
    {
      level: 'القفل 2 • تطبيق (الكيمياء)',
      type: 'choice',
      question: 'العنصر الذي يحتوي في حالته الذرية على أوربيتالات d نصف ممتلئة تماماً مع امتلاء 4s هو:',
      context: 'اختر الإجابة الدقيقة وفقاً للتوزيع الإلكتروني.',
      options: ['التيتانيوم Ti', 'المنجنيز Mn', 'النحاس Cu', 'النيكل Ni'],
      correctIndex: 1,
      hint: 'المنجنيز (25) ينتهي بـ 4s² 3d⁵ أي 5 إلكترونات مفردة في المستوى الفرعي d مع امتلاء 4s.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (استخلاص الحديد)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: ما التسلسل الصناعي الصحيح لاستخلاص الحديد الصلب من خاماته؟',
      context: 'اختر الفقرة الخالية من الأخطاء العلمية في مراحل استخلاص الحديد.',
      options: [
        'تجهيز الخام (تكسير وتلبيد وتركيز وتحميص)، ثم اختزال الخام في الفرن العالي أو فرن مدركس، ثم إنتاج الصلب في المحول الأكسجيني.',
        'إنتاج الصلب في المحول الأكسجيني أولاً، ثم تكسير الخام وتحميصه في الخطوة الأخيرة.',
        'اختزال الخام مباشرة بالماء البارد دون تجهيز أو تحميص ثم صهره في الهواء الطلق.',
        'التحميص يكفي وحده لتحويل خام الهيماتيت إلى حديد صلب نقي دون الحاجة لمرحلة الاختزال.',
      ],
      correctIndex: 0,
      hint: 'المراحل الثلاث بالترتيب: تجهيز الخام (تكسير/تلبيد/تركيز/تحميص) ← الاختزال (الفرن العالي/مدركس) ← إنتاج الصلب.',
    },
    {
      level: 'القفل 4 • مستويات عليا (الكيمياء)',
      type: 'choice',
      question: 'أعلى حالة تأكسد لعناصر السلسلة الانتقالية الأولى تصل إلى:',
      context: 'فكّر في عنصر المنجنيز.',
      options: ['+5', '+6', '+7', '+8'],
      correctIndex: 2,
      hint: 'تصل أعلى حالة تأكسد إلى +7 في عنصر المنجنيز (مثل برمنجنات البوتاسيوم KMnO4).',
    },
  ],
  // Arabic
  arabic: [
    {
      level: 'القفل 1 • تأسيس (اللغة العربية)',
      type: 'choice',
      question: 'كم عدد حروف العطف في الجملة التالية: «جاء محمدٌ ثم عليٌّ وطارقٌ»؟',
      context: 'مراجعة النحو — الأساليب والتراكيب.',
      options: ['حرف واحد', 'حرفان', 'ثلاثة أحرف', 'لا يوجد حرف عطف'],
      correctIndex: 1,
      hint: 'حروف العطف في الجملة هما حرفان: (ثم) و (الواو).',
    },
    {
      level: 'القفل 2 • بلاغة (اللغة العربية)',
      type: 'choice',
      question: 'قول الشاعر: "العلم نور يهدي الحائرين" نوع الصورة البيانية في (العلم نور):',
      context: 'تطبيق على البلاغة للثانوية.',
      options: ['تشبيه مجمل', 'تشبيه بليغ', 'استعارة مكنية', 'كناية'],
      correctIndex: 1,
      hint: 'اجتمع المشبه (العلم) والمشبه به (نور) فقط بدون أداة أو وجه شبه، فهو تشبيه بليغ.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (الإعراب)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: ما الإعراب الصحيح لجملة «يكرمُ المعلمُ المتفوقينَ»؟',
      context: 'ثلاث فقرات بها خطأ نحوي وفقرة واحدة فقط إعرابها صحيح بالكامل.',
      options: [
        'يكرمُ: فعل مضارع مرفوع بالضمة، المعلمُ: فاعل مرفوع بالضمة، المتفوقينَ: مفعول به منصوب بالياء لأنه جمع مذكر سالم.',
        'يكرمُ: فعل ماضٍ مبني على الفتح، المعلمُ: مبتدأ مرفوع، المتفوقينَ: خبر منصوب بالفتحة.',
        'يكرمُ: فعل مضارع مجزوم، المعلمُ: مفعول به منصوب، المتفوقينَ: فاعل مرفوع بالواو.',
        'يكرمُ: فعل مضارع مرفوع بالضمة، المعلمُ: فاعل مرفوع بالضمة، المتفوقينَ: مفعول به منصوب بالفتحة الظاهرة.',
      ],
      correctIndex: 0,
      hint: 'الجملة فعلية: يكرمُ (مضارع مرفوع بالضمة) + المعلمُ (فاعل مرفوع بالضمة) + المتفوقينَ (مفعول به منصوب بالياء لأنه جمع مذكر سالم).',
    },
    {
      level: 'القفل 4 • مستويات عليا (نحو)',
      type: 'choice',
      question: 'في جملة "ما حضر الطلاب إلا طالباً" — ما نوع أسلوب الاستثناء؟',
      context: 'استخدم قاعدة الاستثناء في المنهج المصري.',
      options: ['تام مثبت', 'تام منفي', 'ناقص منفي', 'مفرغ'],
      correctIndex: 1,
      hint: 'المستثنى منه (الطلاب) مذكور والكلام منفي بـ (ما)، إذن هو أسلوب استثناء تام منفي.',
    },
  ],
  // Prep / Middle School Math & Science
  prep_default: [
    {
      level: 'القفل 1 • تأسيس (الإعدادي)',
      type: 'choice',
      question: 'ما قيمة س في المعادلة: 2س + 4 = 18 ؟',
      context: 'جبر المرحلة الإعدادية — حل المعادلات.',
      options: ['5', '7', '9', '11'],
      correctIndex: 1,
      hint: 'نطرح 4 من الطرفين فيتبقى 2س = 14، ثم نقسم على 2 فتكون س = 7.',
    },
    {
      level: 'القفل 2 • تطبيق (الإعدادي)',
      type: 'choice',
      question: 'مجموع قياسات الزوايا الداخلة للمثلث يساوي:',
      context: 'هندسة المرحلة الإعدادية.',
      options: ['90 درجة', '180 درجة', '270 درجة', '360 درجة'],
      correctIndex: 1,
      hint: 'مجموع قياسات الزوايا الداخلة لأي مثلث يساوي 180 درجة دائماً.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (العلوم الإعدادي)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: ما الترتيب الصحيح للكواكب الداخلية من الأقرب إلى الشمس؟',
      context: 'ثلاث فقرات بها خطأ في الترتيب وفقرة واحدة فقط صحيحة تماماً.',
      options: [
        'عطارد هو الأقرب للشمس، يليه الزهرة، ثم الأرض، ثم المريخ.',
        'الزهرة هو الأقرب للشمس، يليه عطارد، ثم المريخ، ثم الأرض.',
        'الأرض هي الأقرب للشمس، يليها عطارد، ثم الزهرة، ثم المريخ.',
        'المريخ هو الأقرب للشمس، يليه الأرض، ثم الزهرة، ثم عطارد.',
      ],
      correctIndex: 0,
      hint: 'الكواكب الداخلية بالترتيب من الأقرب إلى الشمس: عطارد ← الزهرة ← الأرض ← المريخ.',
    },
    {
      level: 'القفل 4 • مستويات عليا (الإعدادي)',
      type: 'choice',
      question: 'إذا كان قياس زاوية الرأس في مثلث متساوي الساقين 100 درجة، فإن قياس كل زاوية من زاويتي القاعدة يساوي:',
      context: 'فكّر في مجموع زوايا المثلث.',
      options: ['30 درجة', '40 درجة', '50 درجة', '80 درجة'],
      correctIndex: 1,
      hint: 'مجموع زاويتي القاعدة = 180 - 100 = 80 درجة، وبما أنهما متساويتان فكل زاوية = 80 ÷ 2 = 40 درجة.',
    },
  ],
  // Default Secondary Math / Arts
  default: [
    {
      level: 'القفل 1 • مستوى التأسيس',
      type: 'choice',
      question: 'إذا كان: 3س + 7 = 52، فما قيمة س الصحيحة؟',
      context: 'حل المعادلات الخطية — اختر الإجابة الصحيحة.',
      options: ['12', '15', '17', '19'],
      correctIndex: 1,
      hint: 'نطرح 7 من 52 ليتبقى 3س = 45، ثم نقسم على 3 فتكون س = 15.',
    },
    {
      level: 'القفل 2 • مستوى التطبيق',
      type: 'choice',
      question: 'إذا تشابه مثلثان وكانت النسبة بين ضلعين متناظرين فيهما 2 : 3، فإن النسبة بين مساحتيهما:',
      context: 'اختر الإجابة الدقيقة وفقاً لمنهج وزارة التربية والتعليم.',
      options: ['2 : 3', '4 : 6', '4 : 9', '8 : 27'],
      correctIndex: 2,
      hint: 'النسبة بين مساحتي مضلعين متشابهين تساوي مربع النسبة بين طولي ضلعين متناظرين = (2/3)² = 4 : 9.',
    },
    {
      level: 'القفل 3 • مقالي في صورة اختر (القانون العام)',
      type: 'choice',
      question: 'اختر الفقرة الصحيحة بالكامل: ما خطوات حل معادلة من الدرجة الثانية باستخدام القانون العام؟',
      context: 'اختر الفقرة الصحيحة بالكامل من بين الفقرات الأربع.',
      options: [
        'نضع المعادلة في الصورة القياسية أ س² + ب س + جـ = 0، ثم نستخرج أ، ب، جـ بإشاراتها، ثم نحسب المميز (ب² - 4أجـ)، ثم نعوّض في القانون العام.',
        'نعوّض في القانون العام مباشرة قبل تصفير المعادلة، ولا نهتم بإشارات المعاملات أ، ب، جـ.',
        'نحسب المميز بالصيغة (ب² + 4أجـ) ثم نقسم على أ فقط دون إيجاد الجذر التربيعي.',
        'نحذف الحد الأوسط ب س أولاً ثم نأخذ الجذر التربيعي للطرفين دائماً.',
      ],
      correctIndex: 0,
      hint: 'الترتيب السليم: الصورة القياسية ← استخراج أ، ب، جـ بإشاراتها ← حساب المميز (ب² - 4أجـ) ← التعويض في القانون العام.',
    },
    {
      level: 'القفل 4 • مستويات عليا (باب الخروج)',
      type: 'choice',
      question: 'كم عدد الحلول الحقيقية للمعادلة: س² + 4س + 5 = 0 ؟',
      context: 'فكّر في قيمة المميز قبل الاختيار.',
      options: ['حلان حقيقيان', 'حل حقيقي واحد', 'لا يوجد حلول حقيقية (صفر)', 'عدد لا نهائي'],
      correctIndex: 2,
      hint: 'المميز = ب² - 4أجـ = 16 - 20 = -4 (سالب)، إذن لا توجد جذور حقيقية للمعادلة.',
    },
  ],
};

// Tracks already-served questions per grade+subject so matches & exams never repeat questions
const seenQuestionsByKey = {};

function normalizeQKey(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
}

const REAL_Q_START_RE = /^(?:ما |ماذا |لماذا |كيف |متى |أين |هل |كم |علل|بم تفسر|بما تفسر|أكمل|اختر|تخير|ضع علامة|صوب|وضح|اشرح|اذكر|قارن|دلل|برهن|أثبت|احسب|أوجد|عرف|اكتب|استنتج|رتب|صنف|استخرج|أعرب|تخيل|ناقش|اقترح|حل |اختصر|بسط|What |Why |How |Where |When |Who |Which |Do |Does |Did |Is |Are |Can |Choose |Complete |Answer |Write |Read |Match |Correct |Rewrite |Find |Explain |Compare |Discuss |True or False)/i;

function cleanDisplayText(text = '') {
  return String(text)
    .replace(/^[•●▪◆\-–—\d٠-٩]+[\s.)-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanHeaderLabel(text = '') {
  return String(text)
    .replace(/\s+\d+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isHighQualityQuestion(q) {
  const txt = cleanDisplayText(q.question || '');
  if (txt.length < 20) return false;
  if (Array.isArray(q.options) && q.options.length >= 2) return true;
  if (Array.isArray(q.choices) && q.choices.length >= 2) return true;
  // Must start with a real question stem so wrapped 2nd-line fragments never leak in
  if (REAL_Q_START_RE.test(txt)) return true;
  return false;
}

function dedupeQuestions(list) {
  const seen = new Set();
  const out = [];
  for (const q of list) {
    const k = normalizeQKey(q.question);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(q);
  }
  return out;
}

function shuffleArray(arr, seed = null) {
  const copy = [...arr];
  let s = typeof seed === 'number' && seed > 0 ? seed : null;
  const nextRand = () => {
    if (s === null) return Math.random();
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks `target` diverse questions maximizing spread across lessons, units, and question types.
 */
function pickDiverseBatch(candidates, target, seed = null) {
  const shuffled = shuffleArray(candidates, seed);
  const picked = [];
  const usedKeys = new Set();
  const lessonCount = {};
  const typeCount = {};

  while (picked.length < target && picked.length < shuffled.length) {
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < shuffled.length; i++) {
      const q = shuffled[i];
      const k = normalizeQKey(q.question);
      if (usedKeys.has(k)) continue;

      const lKey = q.lessonTitle || q.unitTitle || 'general';
      const tKey = q.qTypeLabel || q.type || 'general';
      const last = picked[picked.length - 1];
      const sameLastLesson = last && (last.lessonTitle || '') === lKey ? 5 : 0;
      const sameLastType = last && (last.qTypeLabel || last.type) === tKey ? 2 : 0;
      const score = (lessonCount[lKey] || 0) * 3 + (typeCount[tKey] || 0) * 2 + sameLastLesson + sameLastType;

      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
        if (score === 0) break;
      }
    }

    if (bestIdx === -1) break;
    const chosen = shuffled[bestIdx];
    const k = normalizeQKey(chosen.question);
    usedKeys.add(k);
    const lKey = chosen.lessonTitle || chosen.unitTitle || 'general';
    const tKey = chosen.qTypeLabel || chosen.type || 'general';
    lessonCount[lKey] = (lessonCount[lKey] || 0) + 1;
    typeCount[tKey] = (typeCount[tKey] || 0) + 1;
    picked.push(chosen);
  }

  return picked;
}

function toPlayableTextbookQuestion(q) {
  const unit = cleanHeaderLabel(q.unit || 'الوحدة الأولى');
  const lesson = cleanHeaderLabel(q.lesson || 'الدرس الأول');
  const diff = q.difficulty || 'متوسط';
  const pageTag = q.page ? `صـ ${q.page}` : 'كتاب الوزارة';
  const base = {
    id: q.id,
    level: `${unit} • ${lesson}`,
    unitTitle: unit,
    lessonTitle: lesson,
    difficulty: diff,
    page: q.page || null,
    question: cleanDisplayText(q.question),
    context: `سؤال من الكتاب المدرسي الرسمي (${pageTag}) • ${q.type || 'تطبيق'}`,
    hint: q.hint || `راجع «${lesson}» في «${unit}» (${pageTag}) بكتاب الوزارة.`,
    qTypeLabel: q.type || 'تطبيق',
    verified: Boolean(q.verified),
  };

  // STRICT 100% ACCURACY RULE: Never auto-grade an MCQ unless its answer is explicitly verified
  if (q.verified && Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === 'number') {
    return {
      ...base,
      type: 'choice',
      options: q.options.slice(0, 4),
      correctIndex: q.correctIndex,
    };
  }
  return {
    ...base,
    type: 'textbook',
  };
}

function resolveBankGrade(system, grade) {
  // Strict grade isolation: each grade ONLY maps to its own official textbook bank
  if (system === 'baccalaureate') {
    if (grade === '1bac') return '1sec';
    if (grade === '2bac') return '2sec';
    if (grade === '3bac') return '3sec';
  }
  return grade;
}

export function getQuestionsFor(system, grade, subject, options = {}) {
  const { unitFilter = null, lessonFilter = null, difficultyFilter = null, count = 10, seed = null } = options;
  const diffRank = { 'سهل': 1, 'متوسط': 2, 'صعب': 3 };
  const bankGrade = resolveBankGrade(system, grade);
  const bankKey = `${bankGrade}_${subject}`;
  const historyKey = `${system}_${grade}_${subject}_${unitFilter || 'all'}_${lessonFilter || 'all'}_${difficultyFilter || 'all'}`;
  if (!seenQuestionsByKey[historyKey]) {
    seenQuestionsByKey[historyKey] = new Set();
  }
  const seenSet = seenQuestionsByKey[historyKey];

  // STRICT GRADE ISOLATION: pull ONLY from the official MOE textbook bank for this exact grade + subject
  const pool = [];

  // 1. Add 100%-verified interactive MCQs for this exact grade+subject (Prep & Secondary)
  const verifiedPool = [];
  if (OFFICIAL_BANKS[bankKey]) {
    const curated = OFFICIAL_BANKS[bankKey];
    curated.units.forEach((u) => {
      u.lessons.forEach((l) => {
        l.questions.forEach((q) => {
          verifiedPool.push({
            ...q,
            level: `${u.title} • ${l.title}`,
            unitTitle: u.title,
            lessonTitle: l.title,
            difficulty: q.difficulty || 'متوسط',
            qTypeLabel: 'اختيار من متعدد',
            verified: true,
          });
        });
      });
    });
  }
  if (Array.isArray(VERIFIED_SECONDARY_BANKS[bankKey])) {
    VERIFIED_SECONDARY_BANKS[bankKey].forEach((q, idx) => {
      verifiedPool.push({
        ...q,
        id: `${bankKey}_v${idx + 1}`,
        level: `${q.unit} • ${q.lesson}`,
        unitTitle: q.unit,
        lessonTitle: q.lesson,
        context: `سؤال موثّق 100% وفق منهج وزارة التربية والتعليم المصري`,
        qTypeLabel: 'اختيار من متعدد',
        verified: true,
      });
    });
  }
  if (Array.isArray(VERIFIED_PREP_BANKS[bankKey])) {
    VERIFIED_PREP_BANKS[bankKey].forEach((q, idx) => {
      verifiedPool.push({
        ...q,
        id: `${bankKey}_vp${idx + 1}`,
        level: `${q.unit} • ${q.lesson}`,
        unitTitle: q.unit,
        lessonTitle: q.lesson,
        context: `سؤال موثّق 100% وفق منهج وزارة التربية والتعليم المصري`,
        qTypeLabel: 'اختيار من متعدد',
        verified: true,
      });
    });
  }

  // 2. STRICT MCQ-ONLY MODE: Include ONLY verified multiple-choice questions with options + correctIndex + explanation.
  // Free-text essay typing (`type: 'textbook'`) is intentionally disabled per product policy.
  const fullBank = FULL_TEXTBOOK_BANKS[bankKey];
  if (fullBank && Array.isArray(fullBank.questions) && fullBank.questions.length > 0) {
    const playableMcqs = fullBank.questions
      .map(toPlayableTextbookQuestion)
      .filter((q) => q.type === 'choice' && Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === 'number');
    pool.push(...verifiedPool, ...playableMcqs);
  } else if (verifiedPool.length > 0) {
    pool.push(...verifiedPool);
  }

  if (pool.length > 0) {
    let deduped = dedupeQuestions(pool);
    const highQ = deduped.filter(isHighQualityQuestion);
    let filtered = highQ.length >= count ? highQ : deduped;

    if (unitFilter) {
      const byUnit = filtered.filter((q) => cleanHeaderLabel(q.unitTitle) === cleanHeaderLabel(unitFilter));
      if (byUnit.length >= count) filtered = byUnit;
      else if (byUnit.length > 0) {
        const rest = filtered.filter((q) => cleanHeaderLabel(q.unitTitle) !== cleanHeaderLabel(unitFilter));
        filtered = [...byUnit, ...rest];
      }
    }
    if (lessonFilter) {
      const byLesson = filtered.filter((q) => cleanHeaderLabel(q.lessonTitle) === cleanHeaderLabel(lessonFilter));
      if (byLesson.length >= count) filtered = byLesson;
      else if (byLesson.length > 0) {
        const rest = filtered.filter((q) => cleanHeaderLabel(q.lessonTitle) !== cleanHeaderLabel(lessonFilter));
        filtered = [...byLesson, ...rest];
      }
    }
    if (difficultyFilter) {
      const byDiff = filtered.filter((q) => q.difficulty === difficultyFilter);
      if (byDiff.length > 0) filtered = byDiff;
    }

    // If room seed is provided, use deterministic pool so all players in the private room get identical questions
    let unseen = seed
      ? filtered
      : filtered.filter((q) => !seenSet.has(normalizeQKey(q.question)));
    if (!seed && unseen.length < Math.min(count, filtered.length)) {
      seenSet.clear();
      unseen = filtered;
    }

    const unseenVerified = unseen.filter((q) => q.verified);
    const unseenTextbook = unseen.filter((q) => !q.verified);
    const primarySource = unseenVerified.length >= Math.min(count, 4)
      ? [...unseenVerified, ...unseenTextbook]
      : unseen;

    const target = Math.min(count, primarySource.length);
    const easyPool = primarySource.filter((q) => q.difficulty === 'سهل');
    const medPool = primarySource.filter((q) => q.difficulty === 'متوسط');
    const hardPool = primarySource.filter((q) => q.difficulty === 'صعب');

    // Prefer verified questions inside each difficulty bucket
    const sortVerifiedFirst = (arr, sOffset = 0) => [
      ...shuffleArray(arr.filter((x) => x.verified), seed ? seed + sOffset : null),
      ...shuffleArray(arr.filter((x) => !x.verified), seed ? seed + sOffset + 97 : null),
    ];

    const nEasy = Math.ceil(target * 0.4);
    const nMed = Math.ceil(target * 0.35);
    const nHard = Math.max(1, target - nEasy - nMed);

    let picked = [
      ...pickDiverseBatch(sortVerifiedFirst(easyPool, 11), nEasy, seed ? seed + 1 : null),
      ...pickDiverseBatch(sortVerifiedFirst(medPool, 23), nMed, seed ? seed + 2 : null),
      ...pickDiverseBatch(sortVerifiedFirst(hardPool, 37), nHard, seed ? seed + 3 : null),
    ];
    if (picked.length < target) {
      const pickedKeys = new Set(picked.map((x) => normalizeQKey(x.question)));
      const rest = primarySource.filter((x) => !pickedKeys.has(normalizeQKey(x.question)));
      picked = [...picked, ...pickDiverseBatch(sortVerifiedFirst(rest, 53), target - picked.length, seed ? seed + 4 : null)];
    }

    picked = picked.slice(0, target);
    picked.sort((a, b) => (diffRank[a.difficulty] || 2) - (diffRank[b.difficulty] || 2));

    if (!seed) {
      picked.forEach((q) => seenSet.add(normalizeQKey(q.question)));
    }
    return picked;
  }

  // Fallback only if a track subject has no dedicated official book yet
  if (system === 'prep') return shuffleArray(QUESTION_SETS.prep_default);
  let secPool = QUESTION_SETS.default;
  if (subject === 'physics') secPool = QUESTION_SETS.physics_3sec;
  else if (subject === 'integrated_science') secPool = QUESTION_SETS.integrated_science;
  else if (subject === 'chemistry') secPool = QUESTION_SETS.chemistry;
  else if (subject === 'arabic') secPool = QUESTION_SETS.arabic;

  const unseenSec = secPool.filter((q) => !seenSet.has(normalizeQKey(q.question)));
  const batch = unseenSec.length >= Math.min(4, secPool.length) ? shuffleArray(unseenSec) : shuffleArray(secPool);
  if (unseenSec.length < Math.min(4, secPool.length)) seenSet.clear();
  batch.forEach((q) => seenSet.add(normalizeQKey(q.question)));
  return batch;
}

const WORLD_REGION_THEMES = [
  { regionName: 'قارة التأسيس والانطلاق', icon: 'compass', accent: '#f97316', bg: '#fff7ed' },
  { regionName: 'قارة التطبيق والفهم', icon: 'flask', accent: '#0284c7', bg: '#f0f9ff' },
  { regionName: 'قارة التحدّي والإتقان', icon: 'rocket', accent: '#7c3aed', bg: '#f5f3ff' },
  { regionName: 'قارة أوائل الجمهورية', icon: 'shield', accent: '#059669', bg: '#ecfdf5' },
];

const CURATED_SUPABASE_UNITS = {
  '3sec_arabic': [
    {
      unitTitle: 'الوحدة الأولى: القراءة والموضوعات المحورية',
      lessons: [
        { title: 'إرادة التغيير', lessonSlug: 'th-g12-arab-u01-l01-iradat-altaghyir', count: 48 },
        { title: 'أبو الريحان البيروني', lessonSlug: 'th-g12-arab-u01-l02-abu-alrayhan-albiruni', count: 48 },
        { title: 'القدس مدينة عربية إسلامية', lessonSlug: 'th-g12-arab-u01-l03-alquds-madina-arabiyya-islamiyya', count: 48 },
        { title: 'العلم في الإسلام', lessonSlug: 'th-g12-arab-u01-l04-alilm-fi-alislam', count: 48 },
        { title: 'قيم إنسانية', lessonSlug: 'th-g12-arab-u01-l05-qiyam-insaniyya', count: 48 },
      ],
    },
  ],
};

export function getWorldMapFor(system, grade, subject, completedNodeIds = []) {
  const bankGrade = resolveBankGrade(system, grade);
  const bankKey = `${bankGrade}_${subject}`;
  const doneSet = new Set(Array.isArray(completedNodeIds) ? completedNodeIds : []);

  // Build ordered Units -> Lessons from curated Supabase master lessons first, then verified & official banks
  const unitsMap = new Map(); // cleanUnit -> Map(cleanLesson -> count)
  const slugByLesson = new Map(); // cleanUnit::cleanLesson -> lessonSlug

  const addLesson = (rawUnit, rawLesson, count = 1, lessonSlug = '') => {
    const u = cleanHeaderLabel(rawUnit || 'الوحدة الأولى');
    const l = cleanHeaderLabel(rawLesson || 'الدرس الأول');
    if (!unitsMap.has(u)) unitsMap.set(u, new Map());
    const lm = unitsMap.get(u);
    lm.set(l, (lm.get(l) || 0) + count);
    if (lessonSlug) slugByLesson.set(`${u}::${l}`, lessonSlug);
  };

  if (Array.isArray(CURATED_SUPABASE_UNITS[bankKey])) {
    CURATED_SUPABASE_UNITS[bankKey].forEach((u) => {
      (u.lessons || []).forEach((l) => addLesson(u.unitTitle, l.title, l.count || 40, l.lessonSlug || ''));
    });
  }

  if (Array.isArray(VERIFIED_SECONDARY_BANKS[bankKey])) {
    VERIFIED_SECONDARY_BANKS[bankKey].forEach((q) => addLesson(q.unit, q.lesson, 1));
  }
  if (Array.isArray(VERIFIED_PREP_BANKS[bankKey])) {
    VERIFIED_PREP_BANKS[bankKey].forEach((q) => addLesson(q.unit, q.lesson, 1));
  }
  if (OFFICIAL_BANKS[bankKey]) {
    OFFICIAL_BANKS[bankKey].units.forEach((u) => {
      u.lessons.forEach((l) => addLesson(u.title, l.title, (l.questions || []).length));
    });
  }
  const fullBank = FULL_TEXTBOOK_BANKS[bankKey];
  if (unitsMap.size === 0 && fullBank && Array.isArray(fullBank.unitsSummary)) {
    fullBank.unitsSummary.slice(0, 4).forEach((u) => {
      (u.lessons || []).slice(0, 4).forEach((l) => {
        if ((l.count || 0) > 0) addLesson(u.unit, l.lesson, l.count);
      });
    });
  }

  // Fallback structured map if a track subject has no dedicated book yet
  if (unitsMap.size === 0) {
    addLesson('الوحدة الأولى: الأساسيات', 'الدرس الأول: المفاهيم الأساسية', 5);
    addLesson('الوحدة الأولى: الأساسيات', 'الدرس الثاني: تطبيقات وتمارين', 5);
    addLesson('الوحدة الثانية: أفكار الامتحانات', 'الدرس الأول: مسائل الربط', 5);
    addLesson('الوحدة الثانية: أفكار الامتحانات', 'الدرس الثاني: المستويات العليا', 5);
  }

  const regions = [];
  let totalNodes = 0;
  let completedCount = 0;
  let nextTargetNode = null;

  Array.from(unitsMap.entries())
    .slice(0, 8)
    .forEach(([unitTitle, lessonsMap], uIdx) => {
      const themeMeta = WORLD_REGION_THEMES[uIdx % WORLD_REGION_THEMES.length];
      const lessonsArr = Array.from(lessonsMap.entries()).slice(0, 12);

      let unitLessonsDone = 0;
      const lessonNodes = lessonsArr.map(([lessonTitle, qCount], lIdx) => {
        const nodeId = `${bankKey}::u${uIdx}::l${lIdx}`;
        const isDone = doneSet.has(nodeId);
        // Term 1 Open Access: ALL lessons across all grades and subjects are unlocked!
        const isFirstNext = !isDone && !nextTargetNode;

        totalNodes += 1;
        if (isDone) {
          completedCount += 1;
          unitLessonsDone += 1;
        }

        const node = {
          id: nodeId,
          kind: 'lesson',
          index: lIdx + 1,
          title: lessonTitle.length > 36 ? `${lessonTitle.slice(0, 36)}…` : lessonTitle,
          fullTitle: lessonTitle,
          unitTitle,
          lessonTitle,
          lessonSlug: slugByLesson.get(`${unitTitle}::${lessonTitle}`) || '',
          questionCount: Math.max(qCount, 3),
          status: isDone ? 'done' : isFirstNext ? 'current' : 'unlocked',
          xp: '+120 XP',
        };
        if (isFirstNext) {
          nextTargetNode = node;
        }
        return node;
      });

      const examNodeId = `${bankKey}::u${uIdx}::exam`;
      const examDone = doneSet.has(examNodeId);

      totalNodes += 1;
      if (examDone) completedCount += 1;

      const unitExamNode = {
        id: examNodeId,
        kind: 'unit_exam',
        title: `امتحان شامل على ${unitTitle.length > 26 ? `${unitTitle.slice(0, 26)}…` : unitTitle}`,
        unitTitle,
        lessonTitle: null,
        questionCount: 20,
        status: examDone ? 'done' : 'unlocked',
        xp: '+300 XP',
        isUnitExam: true,
      };

      if (!examDone && !nextTargetNode) {
        nextTargetNode = unitExamNode;
      }

      regions.push({
        id: `${bankKey}::region_${uIdx}`,
        regionNumber: uIdx + 1,
        regionName: themeMeta.regionName,
        icon: themeMeta.icon,
        accent: themeMeta.accent,
        bg: themeMeta.bg,
        unitTitle: unitTitle.length > 40 ? `${unitTitle.slice(0, 40)}…` : unitTitle,
        fullUnitTitle: unitTitle,
        lessonsDone: unitLessonsDone,
        lessonsTotal: lessonNodes.length,
        lessons: lessonNodes,
        unitExam: unitExamNode,
      });
    });

  const progressPercent = totalNodes > 0 ? Math.round((completedCount / totalNodes) * 100) : 0;

  return {
    bankKey,
    totalNodes,
    completedCount,
    progressPercent,
    nextTargetNode: nextTargetNode || (regions[0]?.lessons[0] ?? null),
    regions,
  };
}

export function getTreasureStagesFor(system, grade, subject) {
  const bankGrade = resolveBankGrade(system, grade);
  const bankKey = `${bankGrade}_${subject}`;
  const fullBank = FULL_TEXTBOOK_BANKS[bankKey];
  if (!fullBank || !Array.isArray(fullBank.unitsSummary) || fullBank.unitsSummary.length === 0) {
    return SEASON_STAGES;
  }

  const units = fullBank.unitsSummary.slice(0, 4);
  const stages = units.map((u, idx) => {
    const totalInUnit = (u.lessons || []).reduce((acc, l) => acc + (l.count || 0), 0);
    const diffLabel = idx === 0 ? 'سهل' : idx === units.length - 1 ? 'صعب' : 'متوسط';
    return {
      id: idx + 1,
      iconName: idx === 0 ? 'compass' : idx === 1 ? 'flask' : idx === 2 ? 'rocket' : 'shield',
      title: u.unit.length > 34 ? `${u.unit.slice(0, 34)}…` : u.unit,
      desc: `${totalInUnit} سؤالاً من كتاب الوزارة • مستوى ${diffLabel}`,
      xp: `+${150 + idx * 100} XP`,
      status: idx === 0 ? 'current' : idx < 2 ? 'done' : 'current',
      unitFilter: u.unit,
      difficultyFilter: null,
    };
  });

  stages.push({
    id: stages.length + 1,
    iconName: 'trophy',
    title: `كنز التفوق • تحدي ${fullBank.subjectAr} الشامل`,
    desc: `أصعب أسئلة كتاب ${fullBank.subjectAr} (${fullBank.gradeAr})`,
    xp: '+1000 XP',
    status: 'current',
    isTreasure: true,
    unitFilter: null,
    difficultyFilter: 'صعب',
  });

  return stages;
}

export function getBossExamFor(system, grade, subject) {
  const sysObj = SYSTEM_CONFIG[system] || SYSTEM_CONFIG.thanawiya;
  const gradeObj = sysObj.grades.find((g) => g.id === grade) || sysObj.grades[0];
  const tracks = getTracksForGrade(system, grade);
  const subjObj = tracks.flatMap((t) => t.subjects).find((s) => s.id === subject) || tracks[0].subjects[0];
  const bankGrade = resolveBankGrade(system, grade);
  const bankKey = `${bankGrade}_${subject}`;

  // STRICT 100% VERIFIED AUTO-GRADED COMPREHENSIVE EXAM:
  // Always serve verified MCQs first for auto-graded BossScreen so ZERO answers can ever be wrong
  const verifiedBossList = [];
  if (Array.isArray(VERIFIED_SECONDARY_BANKS[bankKey])) {
    VERIFIED_SECONDARY_BANKS[bankKey].forEach((q) => {
      verifiedBossList.push({
        tag: `${q.difficulty} • ${q.lesson}`,
        q: q.question,
        type: 'choice',
        opts: q.options,
        ans: q.correctIndex,
        hint: q.hint,
      });
    });
  }
  if (OFFICIAL_BANKS[bankKey]) {
    OFFICIAL_BANKS[bankKey].units.forEach((u) => {
      u.lessons.forEach((l) => {
        l.questions.forEach((q) => {
          if (q.type === 'choice' && Array.isArray(q.options) && typeof q.correctIndex === 'number') {
            verifiedBossList.push({
              tag: `${q.difficulty || 'متوسط'} • ${l.title}`,
              q: q.question,
              type: 'choice',
              opts: q.options,
              ans: q.correctIndex,
              hint: q.hint,
            });
          }
        });
      });
    });
  }

  if (Array.isArray(VERIFIED_PREP_BANKS[bankKey])) {
    VERIFIED_PREP_BANKS[bankKey].forEach((q) => {
      verifiedBossList.push({
        tag: `${q.difficulty || 'متوسط'} • ${q.lesson}`,
        q: q.question,
        context: `${q.unit} — سؤال موثّق 100% وفق منهج الوزارة`,
        type: 'choice',
        opts: q.options,
        ans: q.correctIndex,
        hint: q.hint,
      });
    });
  }

  if (verifiedBossList.length > 0) {
    const bossQs = shuffleArray(verifiedBossList).slice(0, 25);
    return {
      badge: `${subjObj.name} • ${gradeObj.name}`,
      title: `الامتحان الشامل — ${subjObj.name} (${bossQs.length} سؤالاً)`,
      desc: `أسئلة اختيار من متعدد موثّقة 100% بالشرح وفق منهج وزارة التربية والتعليم لـ${gradeObj.name}.`,
      questions: bossQs,
    };
  }

  const fallbackQs = getQuestionsFor(system, grade, subject, { count: 25 }).filter(
    (q) => q.type === 'choice' && Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === 'number'
  );
  if (fallbackQs.length > 0) {
    return {
      badge: `${subjObj.name} • ${gradeObj.name}`,
      title: `الامتحان الشامل — ${subjObj.name}`,
      desc: `أسئلة اختيار من متعدد موثّقة بالشرح والتوضيح لـ${gradeObj.name}.`,
      questions: fallbackQs.map((q) => ({
        tag: `${q.difficulty || 'متوسط'} • ${q.lessonTitle || subjObj.name}`,
        q: q.question,
        context: q.context,
        type: 'choice',
        opts: q.options,
        ans: q.correctIndex,
        hint: q.hint || q.explanation || 'راجع القاعدة الأساسية للدرس.',
      })),
    };
  }

  return {
    badge: `${subjObj.name} • ${gradeObj.name}`,
    title: `الامتحان الشامل — ${subjObj.name}`,
    desc: `اختبر سرعتك في أفكار امتحانات ${gradeObj.name} وارفع ترتيبك على الجمهورية.`,
    questions: shuffleArray(BOSS_QUESTIONS).map((b) => ({
      ...b,
      type: 'choice',
    })),
  };
}

export const BOSS_QUESTIONS = [
  { tag: 'فيزياء • تأسيس', q: 'وحدة قياس المقاومة النوعية لمادة موصلة هي:', opts: ['أوم / متر', 'أوم . متر', 'فولت . أمبير', 'أمبير / أوم'], ans: 1, hint: 'من القانون ρe = R·A / L تكون الوحدة: (أوم × م²) / م = أوم . متر.' },
  { tag: 'فيزياء • تطبيق', q: 'عند مضاعفة طول سلك معدني مع ثبوت مساحة مقطعه ودرجة حرارته، فإن مقاومته الكهربية:', opts: ['تقل للنصف', 'تزداد للضعف', 'تظل ثابتة', 'تزداد أربعة أمثال'], ans: 1, hint: 'المقاومة R تتناسب طرديًا مع طول السلك L عند ثبوت المساحة ودرجة الحرارة (R = ρe·L/A).' },
  { tag: 'فيزياء • مستويات عليا', q: 'في دائرة مغلقة، إذا زادت المقاومة الخارجية لبطارية لها مقاومة داخلية r، فإن قراءة الفولتميتر بين قطبيها:', opts: ['تقل', 'تزداد', 'تظل ثابتة', 'تنعدم'], ans: 1, hint: 'زيادة المقاومة تقلل التيار I، وبما أن V = VB - I·r فإن المطروح يقل فتزداد قراءة الفولتميتر V.' },
  { tag: 'رياضيات • جبر', q: 'إذا كان المميز = صفر، فإن جذري المعادلة التربيعية:', opts: ['مركبان مترافقان', 'حقيقيان مختلفان', 'حقيقيان متساويان', 'غير معرفين'], ans: 2, hint: 'عندما يكون المميز (ب² - 4 أ جـ) = 0 يتساوى الجذران ويكونا حقيقيين متساويين.' },
  { tag: 'رياضيات • هندسة', q: 'إذا كانت النسبة بين ضلعين متناظرين في مثلثين متشابهين 2 : 3، فالنسبة بين مساحتيهما:', opts: ['2 : 3', '4 : 6', '4 : 9', '8 : 27'], ans: 2, hint: 'النسبة بين مساحتي مثلثين متشابهين تساوي مربع نسبة التشابه = (2/3)² = 4 : 9.' },
  { tag: 'كيمياء • العناصر الانتقالية', q: 'العنصر الذي ينتهي توزيعه الإلكتروني بـ 3d⁵ 4s¹ هو:', opts: ['الحديد Fe', 'الكروم Cr', 'النحاس Cu', 'المنجنيز Mn'], ans: 1, hint: 'الكروم 24Cr يشذ في التوزيع ليكون المستوى الفرعي 3d نصف ممتلئ (4s¹ 3d⁵) وأكثر استقرارًا.' },
  { tag: 'كيمياء • اتزان كيميائي', q: 'العامل الوحيد الذي يغيّر قيمة ثابت الاتزان Kc لتفاعل انعكاسي هو:', opts: ['الضغط', 'تركيز المتفاعلات', 'درجة الحرارة', 'العامل الحفاز'], ans: 2, hint: 'ثابت الاتزان Kc يعتمد على درجة الحرارة فقط ولا يتغير بالضغط أو التركيز أو العامل الحفاز.' },
  { tag: 'لغة عربية • نحو', q: 'إعراب كلمة «مخلصين» في جملة «أصبح الطلابُ مخلصين في مذاكرتهم»:', opts: ['حال منصوبة', 'خبر أصبح منصوب بالياء', 'مفعول به منصوب', 'نعت منصوب'], ans: 1, hint: 'أصبح فعل ناسخ يرفع الاسم (الطلابُ) وينصب الخبر (مخلصين)، وعلامة النصب الياء لأنه جمع مذكر سالم.' },
  { tag: 'لغة عربية • بلاغة', q: 'في قول الشاعر «العلمُ نورٌ يهدي الحائرين» نوع الصورة البيانية:', opts: ['تشبيه بليغ', 'استعارة مكنية', 'كناية عن موصوف', 'مجاز مرسل'], ans: 0, hint: 'ذُكر المشبه (العلم) والمشبه به (نور) فقط بدون أداة أو وجه شبه، فهو تشبيه بليغ.' },
  { tag: 'أحياء • بيولوجيا جزيئية', q: 'القواعد النيتروجينية التي تتزاوج معًا في جزيء DNA بثلاث روابط هيدروجينية هي:', opts: ['الأدينين والثايمين', 'الجوانين والسيتوزين', 'الأدينين واليوراسيل', 'الثايمين والسيتوزين'], ans: 1, hint: 'يرتبط الجوانين (G) مع السيتوزين (C) بثلاث روابط هيدروجينية، بينما A مع T برابطتين فقط.' },
  { tag: 'تاريخ • مصر الحديثة', q: 'أصدر محمد علي باشا لائحة تنظيم الإدارة المصرية في عام 1837م وسُمّيت بـ:', opts: ['القانون الأساسي', 'اللائحة السعيدية', 'دستور 1923', 'فرمان 1841'], ans: 0, hint: 'أصدر محمد علي القانون الأساسي عام 1837م لتحديد اختصاصات الدواوين وتنظيم الإدارة.' },
  { tag: 'جغرافيا • سياسية', q: 'الدولة التي تتميز بالشكل المندمج ذي البروز في قارة إفريقيا هي:', opts: ['الكونغو الديمقراطية', 'تشيلي', 'إيطاليا', 'اليابان'], ans: 0, hint: 'الكونغو الديمقراطية في إفريقيا (وأفغانستان في آسيا) أشهر أمثلة الشكل المندمج ذي البروز.' },
];

export const SHOP_ITEMS = [
  { id: 'shield', iconName: 'shield', name: 'حماية الوقت', desc: 'يحميك من خسارة الوقت لو غلطت في سؤال.', price: 100 },
  { id: 'x2', iconName: 'zap', name: 'مضاعفة النقاط x2', desc: 'يضاعف نقاطك في سؤال المستويات العليا.', price: 150 },
  { id: 'streak', iconName: 'snowflake', name: 'حفظ أيام الالتزام', desc: 'يحافظ على سلسلة أيام مذاكرتك لو غبت يوم.', price: 120 },
  { id: 'hints', iconName: 'lightbulb', name: '3 أفكار حل إضافية', desc: 'تضاف فوراً لرصيدك داخل الغرفة القادمة.', price: 80 },
];

export const GOV_LEAGUE = [
  { name: 'القاهرة', xp: 48200 },
  { name: 'الجيزة', xp: 44150 },
  { name: 'الإسكندرية', xp: 41900 },
  { name: 'الدقهلية', xp: 38400 },
  { name: 'الشرقية', xp: 35100 },
];
