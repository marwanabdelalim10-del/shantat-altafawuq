// Central Egyptian-Arabic user-facing strings (Phase 2 foundation)
export const AR_STRINGS = {
  landing: {
    verifiedFeatureTitle: 'أسئلة كتاب الوزارة + مراجعة بالشرح',
    verifiedFeatureDesc:
      'بنك ضخم من كتب وزارة التربية والتعليم الرسمية مع مجموعة مختارة من أسئلة الاختيار من متعدد الموثّقة بالشرح الفوري بعد كل إجابة.',
    statVerifiedVal: 'موثّق',
    statVerifiedLabel: 'بنك كتب الوزارة + شرح للأسئلة المختارة',
    heroDesc:
      'منصة «شنطة التفوق» تحوّل منهجك الدراسي الرسمي إلى غرف تحدّي جماعية، خريطة دروس متدرّجة، وامتحانات شاملة من 40 كتابًا لوزارة التربية والتعليم مع شرح فوري للأسئلة الموثّقة حتى تثبت المعلومة بدون ملل.',
  },
  victory: {
    subtitle: 'عااااش يا بطل! أنهيت التحدّي بنجاح وحفظنا تقدمك.',
  },
  story: {
    badgeWithStreak: (streakDays, totalQuestions) =>
      streakDays > 0
        ? `سلسلة التزام ${streakDays} يوم • ${totalQuestions} سؤال محلول`
        : `${totalQuestions} سؤال محلول على المنهج المصري`,
  },
  streak: {
    title: 'أيام الالتزام (Streak)',
    daysUnit: (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? `${n} أيام` : `${n} يومًا`),
    longestLabel: 'أطول سلسلة التزام',
    freezesLabel: 'بطاقات حماية الالتزام',
    buyFreezeBtn: (cost) => `شراء حماية يوم إضافي (${cost} رصيد)`,
    freezeMaxReached: 'لديك الحد الأقصى من بطاقات الحماية (2 بطاقة)',
    freezeHint: 'لو فاتك يوم مذاكرة واحد، تُستخدم بطاقة الحماية تلقائيًا لحفظ سلسلتك.',
    milestonesTitle: 'مكافآت الاستمرار',
    milestone7Title: 'بطل الأسبوع (7 أيام متتالية)',
    milestone30Title: 'أسطورة الشهر (30 يومًا متتاليًا)',
    freezeSavedToast: 'تم استخدام بطاقة حماية الالتزام تلقائيًا لحفظ سلسلتك!',
    milestoneUnlockedToast: (badge, xp, coins) =>
      `إنجاز جديد: ${badge}! كسبت +${xp} XP و +${coins} رصيد`,
  },
  loading: {
    loadingBank: 'جاري تجهيز أسئلة المادة...',
    loadingList: 'جاري تحميل البيانات...',
  },
};
