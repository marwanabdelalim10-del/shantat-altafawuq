// Smart Pre-Recorded Voice Reaction Library for Official Unified Voice ("ريان" — Egyptian Motivating Teacher)
// Pure JS (Zero JSX) so Node unit tests can import directly.
// Audio files live under `/audio/moataz/reactions/<id>.mp3` (or `.wav`) once downloaded from lahajati.ai.

export const MOATAZ_REACTIONS = {
  // 1) Student asked a regular question -> reply appears on smart whiteboard
  qa_normal: [
    {
      id: 'qa_normal_1',
      badge: 'سؤال ممتاز 💡',
      text: 'سؤال ممتاز! بص على الحل قدامك على السبورة.',
      audioPath: '/audio/moataz/reactions/qa_normal_1.mp3',
    },
    {
      id: 'qa_normal_2',
      badge: 'سؤال ذكي 💡',
      text: 'سؤال ممتاز! بص على الحل قدامك على السبورة.',
      audioPath: '/audio/moataz/reactions/qa_normal_1.mp3',
    },
    {
      id: 'qa_normal_3',
      badge: 'تفكير ممتاز 💡',
      text: 'سؤال ممتاز! بص على الحل قدامك على السبورة.',
      audioPath: '/audio/moataz/reactions/qa_normal_1.mp3',
    },
  ],

  // 2) Student asked a frequently asked / cached question
  qa_repeated: [
    {
      id: 'qa_repeated_1',
      badge: 'سؤال شائع بين الطلاب ⭐',
      text: 'السؤال ده سأله طلاب كتير قبل كده وهو من أكتر النقاط اللي بتلخبط — بص على الخلاصة المضمونة قدامك على السبورة!',
      audioPath: '/audio/moataz/reactions/qa_repeated_1.mp3',
    },
    {
      id: 'qa_repeated_2',
      badge: 'سؤال متكرر ومهم ⭐',
      text: 'السؤال ده سأله طلاب كتير قبل كده وهو من أكتر النقاط اللي بتلخبط — بص على الخلاصة المضمونة قدامك على السبورة!',
      audioPath: '/audio/moataz/reactions/qa_repeated_1.mp3',
    },
  ],

  // 3) Student asked about a high-yield exam trap, formula, or "علل/قارن/احسب"
  qa_exam_important: [
    {
      id: 'qa_exam_important_1',
      badge: 'سؤال امتحاني مهم جدًا 🎯',
      text: 'إيدك على الكنز! السؤال ده مهم جدًا وبيتكرر في امتحانات آخر الترم — ركّز في الحل اللي قدامك على السبورة!',
      audioPath: '/audio/moataz/reactions/qa_exam_important_1.mp3',
    },
    {
      id: 'qa_exam_important_2',
      badge: 'نقطة امتحان مضمونة 🎯',
      text: 'إيدك على الكنز! السؤال ده مهم جدًا وبيتكرر في امتحانات آخر الترم — ركّز في الحل اللي قدامك على السبورة!',
      audioPath: '/audio/moataz/reactions/qa_exam_important_1.mp3',
    },
  ],

  // 4) Student clicked "✔ أيوة فهمت — كمّل الشرح"
  understood_yes: [
    {
      id: 'understood_yes_1',
      badge: 'عاش يا بطل! 🚀',
      text: 'عاش يا بطل! هو ده الكلام — يلا نكمّل من مكان ما وقفنا!',
      audioPath: '/audio/moataz/reactions/understood_yes_1.mp3',
    },
    {
      id: 'understood_yes_2',
      badge: 'ثبتت الفكرة! 🌟',
      text: 'عاش يا بطل! هو ده الكلام — يلا نكمّل من مكان ما وقفنا!',
      audioPath: '/audio/moataz/reactions/understood_yes_1.mp3',
    },
    {
      id: 'understood_yes_3',
      badge: 'ممتاز جدًا! 🏆',
      text: 'عاش يا بطل! هو ده الكلام — يلا نكمّل من مكان ما وقفنا!',
      audioPath: '/audio/moataz/reactions/understood_yes_1.mp3',
    },
  ],

  // 5) Student clicked "🔄 لسه مش واضحة — بسّطهالي أكتر" (ALWAYS supportive, zero negative tone!)
  understood_no: [
    {
      id: 'understood_no_1',
      badge: 'ولا يهمك، هنبسّطها سوا 🤝',
      text: 'ولا يهمك خالص يا بطل، ده طبيعي جدًا! خليني أشرحهالك بمثال تاني أسهل بكتير من حياتنا اليومية.',
      audioPath: '/audio/moataz/reactions/understood_no_1.mp3',
    },
    {
      id: 'understood_no_2',
      badge: 'بسيطة جدًا، نعيدها بأسلوب أسهل 🤝',
      text: 'ولا يهمك خالص يا بطل، ده طبيعي جدًا! خليني أشرحهالك بمثال تاني أسهل بكتير من حياتنا اليومية.',
      audioPath: '/audio/moataz/reactions/understood_no_1.mp3',
    },
  ],

  // 6) Bonus motivational milestone clips (Welcome, Rescue, Essay 2/2, Part Complete)
  welcome_camp: [
    {
      id: 'welcome_camp_1',
      badge: 'أهلاً بيك في المعسكر! 🚀',
      text: 'أهلاً بيك يا بطل في معسكر التمكّن الشامل! جهّز ورقتك وقلمك عشان نقفّل المادة سوا!',
      audioPath: '/audio/moataz/reactions/welcome_camp_1.mp3',
    },
  ],
  rescue_cheer: [
    {
      id: 'rescue_cheer_1',
      badge: 'مسكت التريكة! 🛡️',
      text: 'شفت إزاي؟ وقعت في التريكة مرة ومسكتها المرة التانية — عمرك ما هتغلط فيها في اللجنة!',
      audioPath: '/audio/moataz/reactions/rescue_cheer_1.mp3',
    },
  ],
  essay_full_mark: [
    {
      id: 'essay_full_mark_1',
      badge: 'درجة نهائية في المقالي 🏆',
      text: 'إجابة نموذجية تستاهل الدرجة النهائية في اللجنة! استمر يا بطل!',
      audioPath: '/audio/moataz/reactions/essay_full_mark_1.mp3',
    },
  ],
  part_complete_cheer: [
    {
      id: 'part_complete_cheer_1',
      badge: 'أتممت الجزء بنجاح 🎉',
      text: 'برافو بجد! قفّلت الجزء ده بامتياز — يلا نكمّل الجزء اللي بعده بنفس الحماس!',
      audioPath: '/audio/moataz/reactions/part_complete_cheer_1.mp3',
    },
  ],
};

const EXAM_IMPORTANT_RE =
  /(امتحان|علل|فسر|قارن|احسب|قانون|معادل|تريك|فخ|درجة|pH|كثاف|حرار|ضغط|أوزون|احتباس|أسموز|تروبوسفير|ستراتوسفير)/i;

/**
 * Picks the smartest Moataz reaction clip based on whether the question is:
 *  - High-yield exam/formula question -> `qa_exam_important`
 *  - Frequently asked (cached in Q&A bank) -> `qa_repeated`
 *  - Normal student question -> `qa_normal`
 */
export function pickMoatazQaReaction({ question = '', reply = '', qaCached = false, seed = 0 } = {}) {
  const combined = `${question} ${reply}`;
  let bucket = 'qa_normal';
  if (qaCached) {
    bucket = 'qa_repeated';
  } else if (EXAM_IMPORTANT_RE.test(combined)) {
    bucket = 'qa_exam_important';
  }
  const list = MOATAZ_REACTIONS[bucket] || MOATAZ_REACTIONS.qa_normal;
  const idx = Math.abs(Number(seed) || 0) % list.length;
  return { bucket, ...list[idx] };
}

export function pickMoatazFeedbackReaction(kind = 'understood_yes', seed = 0) {
  const list = MOATAZ_REACTIONS[kind] || MOATAZ_REACTIONS.understood_yes;
  const idx = Math.abs(Number(seed) || 0) % list.length;
  return { bucket: kind, ...list[idx] };
}

const CAMP_AUDIO_FOLDER_MAP = {
  'g10:SCIE': 'scie',
  'g10:HIST': 'hist',
  'g10:PHIL': 'phil',
  'g10:MATH': 'math',
  'g10:ARAB': 'arab',
  'g10:ENGL': 'engl',
  'g10:PROG': 'prog',
  'g10:RELI': 'reli',
  'g11:PHYS': 'phys2',
  'g11:CHEM': 'chem2',
  'g11:MATH': 'math2',
  'g11:ARAB': 'arab2',
  'g11:ENGL': 'engl2',
  'g11:BIOL': 'biol2',
  'g11:HIST': 'hist2',
  'g11:GEOG': 'geog2',
  'g11:PSYC': 'psyc2',
};

export function getRayanCampPartAudioUrl(camp, partNumber = 1) {
  if (!camp) return null;
  const g = String(camp.gradeCode || 'g10').toLowerCase();
  const s = String(camp.subjectCode || '').toUpperCase();
  const folder = CAMP_AUDIO_FOLDER_MAP[`${g}:${s}`];
  const num = Number(partNumber) || 1;
  if (!folder || num < 1 || num > 4) return null;
  return `/audio/moataz/${folder}/part${num}.mp3`;
}
