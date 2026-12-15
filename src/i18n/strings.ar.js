// Central Egyptian-Arabic user-facing strings (Phase 2 foundation)
export const AR_STRINGS = {
  landing: {
    verifiedFeatureTitle: 'مطابق بالكامل للمنهج المصري المعتمد',
    verifiedFeatureDesc:
      'كل درس وسؤال ومراجعة مصممة بعناية لتطابق المنهج المصري المعتمد لكل صف دراسي، مع شرح فوري واضح بعد كل إجابة لتثبيت الفهم.',
    statVerifiedVal: '100% معتمد',
    statVerifiedLabel: 'مطابق للمنهج المصري الرسمي',
    heroDesc:
      'منصة «شنطة التفوق» تجمع لك الشرح الذكي بالذكاء الاصطناعي (AI) بالصوت والسبورة التفاعلية، مع خريطة الكنز المتدرجة وغرف التنافس الحية وبنك أسئلة ضخم يأخذك خطوة بخطوة نحو القمة والتفوق.',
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
