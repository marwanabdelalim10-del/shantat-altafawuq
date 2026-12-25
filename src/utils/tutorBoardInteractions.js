// Rotating Positive Exam Insight Variants + Live Mid-Explanation Student Attention & Interaction Helpers

export const SMART_INSIGHT_VARIANTS = [
  {
    id: 'mastery_gem',
    title: '💎 لمحة المتفوقين (سرّ الدرجة النهائية)',
    accent: '#A78BFA',
    border: '#8B5CF6',
    bg: 'rgba(139, 92, 246, 0.14)',
    spokenLead: 'وخُد معاك لمحة المتفوقين وسر الدرجة النهائية في الجزئية دي:',
  },
  {
    id: 'smart_key',
    title: '🔑 مفتاح الحل الذكي في الامتحان',
    accent: '#34D399',
    border: '#10B981',
    bg: 'rgba(16, 185, 129, 0.14)',
    spokenLead: 'وامسك في إيدك مفتاح الحل الذكي في الامتحان:',
  },
  {
    id: 'ten_sec_diff',
    title: '🎯 تفرقة في 10 ثواني (خلي عينك لماحة)',
    accent: '#38BDF8',
    border: '#0284C7',
    bg: 'rgba(56, 189, 248, 0.14)',
    spokenLead: 'وركّز في التفرقة السريعة دي في عشر ثواني عشان تخلي عينك لماحة:',
  },
];

export function getSmartInsightVariant(segIdx = 0, lessonTitle = '') {
  const titleCode = String(lessonTitle || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const idx = Math.abs((Number(segIdx) || 0) + titleCode) % SMART_INSIGHT_VARIANTS.length;
  return SMART_INSIGHT_VARIANTS[idx];
}

export function formatSmartInsightBody(segment = {}) {
  if (segment?.smartInsight) return String(segment.smartInsight).trim();
  if (segment?.examTrap) return String(segment.examTrap).trim();
  const right = String(segment?.trapRight || '').trim();
  const wrong = String(segment?.trapWrong || '').trim();
  if (right && wrong) {
    return `🔍 خطوة التميّز: ${right} (وبكده تتجنب التشتت مع: ${wrong})`;
  }
  return right || wrong || '';
}

export function getFocusWakeUpFeedback(mode = 'calm', studentFirst = 'بطل', rightAnswer = '') {
  const first = String(studentFirst || '').trim() || 'بطل';
  const ans = String(rightAnswer || '').trim();

  if (mode === 'fun') {
    return {
      mascotEmotion: 'talking_fun',
      bannerTitle: '😄 ألووو يا فنان! معانا ومركز ولا رحت تعمل شاي؟',
      bannerText: `اصحى معايا اللي جاي حمادة تاني! كتبتلك «${ans}» على السبورة ويلا نكمّل!`,
      spokenText: `ألووو يا ${first}! إنت معانا ومركز ولا سرحت مني؟ اصحى كده مش محتاجة فقاقه! الكلمة الصح هي ${ans}، كتبتهالك على السبورة ويلا نكمّل!`,
    };
  }

  if (mode === 'strict') {
    return {
      mascotEmotion: 'angry',
      bannerTitle: '🔥 انتبه هنا فورًا! معانا ومركز ولا سرحت؟!',
      bannerText: `ممنوع السرحان وعينك على السبورة! التكملة الصح هي «${ans}» كتبتها قدّامك، فوق معايا!`,
      spokenText: `يا ${first} إنت معانا ومركز ولا سرحت؟! سيب أي حاجة في إيدك وعينك على السبورة فورًا! الكلمة الصح هي ${ans}، كتبتها قدّامك ويلا ركّز في النقطة الجاية!`,
    };
  }

  return {
    mascotEmotion: 'talking',
    bannerTitle: '🔔 يا بطل.. طمّني إنك معانا ومركز!',
    bannerText: `كتبتلك التكملة الصح «${ans}» على السبورة بهدوء — خلّي عينك معايا ويلا نكمّل سوا.`,
    spokenText: `يا ${first}، طمّني إنك معانا ومركز ومش سرحان! التكملة الصح هي ${ans}، كتبتهالك على السبورة بهدوء ويلا نكمّل سوا.`,
  };
}

export function getInteractiveClickFeedback(mode = 'calm', isCorrect = true, rightAnswer = '') {
  const ans = String(rightAnswer || '').trim();
  if (isCorrect) {
    if (mode === 'fun') {
      return {
        mascotEmotion: 'celebrating',
        bannerText: `🎉 الله عليك يا فنان (+10 XP)! جبت «${ans}» في المقص — مصحصح ومفوّق!`,
        spokenText: `إيه الحلاوة دي يا فنان! مصحصح ومركز مية في المية، هي فعلًا ${ans}! يلا نكمّل.`,
      };
    }
    if (mode === 'strict') {
      return {
        mascotEmotion: 'celebrating',
        bannerText: `⚡ أيوه كده (+10 XP)! «${ans}» صح 100% — هو ده التركيز المطلوب!`,
        spokenText: `أيوه كده! هو ده التركيز اللي أنا عايزه، فعلًا ${ans}! خليك مصحصح معايا كده ونكمّل.`,
      };
    }
    return {
      mascotEmotion: 'celebrating',
      bannerText: `✨ ممتاز يا بطل (+10 XP)! «${ans}» إجابة دقيقة وتركيز رائع.`,
      spokenText: `الله ينور يا بطل، تركيز هادي وممتاز، هي فعلًا ${ans}! يلا نكمّل سوا.`,
    };
  }

  if (mode === 'fun') {
    return {
      mascotEmotion: 'sad',
      bannerText: `😄 قريبة يا نجم بس الصح هو «${ans}» — كتبناها على السبورة وركّز في الجاية!`,
      spokenText: `لااا فوق معايا يا نجم! الكلمة الصح هي ${ans} زي ما كتبتها على السبورة دلوقتي، يلا نكمّل!`,
    };
  }
  if (mode === 'strict') {
    return {
      mascotEmotion: 'angry',
      bannerText: `🔥 ماتتسرعش! الصح على السبورة هو «${ans}» — ثبتها في دماغك فورًا!`,
      spokenText: `ركّز وماتتسرعش! الكلمة الصح هي ${ans} كتبتها قدّامك على السبورة، انتبه للي جاي!`,
    };
  }
  return {
    mascotEmotion: 'sad',
    bannerText: `💡 محاولة جميلة، والتكملة الدقيقة هي «${ans}» — كتبناها سوا ويلا نكمّل.`,
    spokenText: `ولا يهمك يا بطل، التكملة الصح هي ${ans} زي ما كتبناها على السبورة، خُد نفس ويلا نكمّل.`,
  };
}

/**
 * Ensures EVERY lesson segment has a crisp mid-explanation fill-in-the-blank interaction
 * with zero AI runtime cost!
 */
export function deriveSegmentBoardInteraction(segment = {}, segIdx = 0) {
  if (
    segment?.boardInteraction &&
    segment.boardInteraction.sentencePrefix &&
    Array.isArray(segment.boardInteraction.options) &&
    segment.boardInteraction.options.length >= 2
  ) {
    return segment.boardInteraction;
  }

  if (
    segment?.checkpoint &&
    segment.checkpoint.prompt &&
    Array.isArray(segment.checkpoint.options) &&
    segment.checkpoint.options.length >= 2
  ) {
    const cIdx = Number(segment.checkpoint.correctIndex) || 0;
    const rightOpt = segment.checkpoint.options[cIdx] || segment.checkpoint.options[0];
    const wrongOpt =
      segment.checkpoint.options.find((_, i) => i !== cIdx) || 'عكس العلاقة';
    return {
      sentencePrefix: String(segment.checkpoint.prompt).replace(/[؟?]+$/, ''),
      options: segIdx % 2 === 0 ? [rightOpt, wrongOpt] : [wrongOpt, rightOpt],
      correctIndex: segIdx % 2 === 0 ? 0 : 1,
      askVoice: 'ثانية واحدة يا بطل.. كمّل معايا النقطة دي على السبورة واضغط على الاختيار الصح!',
    };
  }

  return {
    sentencePrefix: 'عشان نضمن الدرجة الكاملة في هذه الجزئية نربط الفهم بـ',
    options: ['الشرط العلمي الأساسي للدرس', 'التخمين السريع بدون شرط'],
    correctIndex: 0,
    askVoice: 'ها يا بطل، كمّل معايا على السبورة عشان أتأكد إنك مركز معايا!',
  };
}
