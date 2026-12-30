/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Phase 42: Essay Rubric Grader awards full, partial, and zero marks accurately and detects contradictions', async () => {
  const {
    gradeEssayAgainstRubric,
    extractAutoRubricPoints,
  } = await import('../src/utils/essayRubricGrader.js');

  const rubricPoints = [
    {
      label: 'تميؤ NH₄Cl: اتحاد أيون الأمونيوم مع OH⁻ وزيادة تركيز أيونات الهيدروجين [H⁺]',
      keywords: ['امونيوم', 'ضعيفه', 'هيدروجين'],
      anyOf: ['يزداد تركيز الهيدروجين', 'تراكم ايونات الهيدروجين'],
    },
    {
      label: 'عدم تميؤ NaCl: مشتق من حمض قوي وقاعدة قوية فيظل متعادلًا [H⁺] = [OH⁻]',
      keywords: ['متعادل', 'قوي', 'قويه'],
      anyOf: ['حمض قوي وقاعده قويه', 'لا يتميا'],
    },
  ];
  const modelAnswer =
    'لأن NH₄Cl مشتق من حمض قوي وقاعدة ضعيفة فيسحب OH⁻ ويزداد تركيز الهيدروجين فيصبح حامضيًا، بينما NaCl من حمض قوي وقاعدة قوية فلا يتميأ ويظل متعادلًا.';

  // 1) Full mark answer
  const fullRes = gradeEssayAgainstRubric({
    questionText: 'قارن بين محلول NH4Cl ومحلول NaCl',
    studentAnswer:
      'كلوريد الأمونيوم جاي من حمض قوي وقاعدة ضعيفة فيزداد تركيز الهيدروجين ويبقى حامضي، أما كلوريد الصوديوم من حمض قوي وقاعدة قوية فلا يتميأ ويفضل متعادل.',
    modelAnswer,
    rubricPoints,
    maxMarks: 2,
  });
  assert.equal(fullRes.earnedMarks, 2);
  assert.equal(fullRes.status, 'full');
  assert.equal(fullRes.matchedPoints.length, 2);
  assert.equal(fullRes.missingPoints.length, 0);

  // 2) Partial mark answer (student explained NH4Cl only and forgot NaCl)
  const partialRes = gradeEssayAgainstRubric({
    questionText: 'قارن بين محلول NH4Cl ومحلول NaCl',
    studentAnswer: 'لأن أيون الأمونيوم جاي من قاعدة ضعيفة فيسحب الهيدروكسيد ويزداد تركيز الهيدروجين.',
    modelAnswer,
    rubricPoints,
    maxMarks: 2,
  });
  assert.equal(partialRes.earnedMarks, 1);
  assert.equal(partialRes.status, 'partial');
  assert.equal(partialRes.matchedPoints.length, 1);
  assert.equal(partialRes.missingPoints.length, 1);

  // 3) Empty / off-target answer -> 0 marks
  const zeroRes = gradeEssayAgainstRubric({
    questionText: 'قارن بين محلول NH4Cl ومحلول NaCl',
    studentAnswer: 'مش عارف',
    modelAnswer,
    rubricPoints,
    maxMarks: 2,
  });
  assert.equal(zeroRes.earnedMarks, 0);
  assert.equal(zeroRes.status, 'wrong');

  // 4) Auto-rubric extraction from plain DB `model_answer` string works cleanly
  const autoPillars = extractAutoRubricPoints(
    'ترتفع درجة الحرارة في الستراتوسفير لوجود طبقة الأوزون؛ حيث تمتص الأشعة فوق البنفسجية الصادرة من الشمس.'
  );
  assert.ok(autoPillars.length >= 2, 'Should extract at least 2 rubric clauses from model_answer');
});

test('Phase 42: Integrated Science 4-Part Camp covers all 14 Term 1 (U01+U02) lessons with zero Term 2 leakage and full MCQ+Essay blueprints', async () => {
  const {
    INTEGRATED_SCIENCE_TERM1_CAMP,
    OFFICIAL_TERM1_SCIE_SLUGS,
    getMasteryCampForSubject,
  } = await import('../src/data/curatedIntegratedScienceCamp.js');

  assert.equal(OFFICIAL_TERM1_SCIE_SLUGS.length, 14, 'Official Term 1 Integrated Science has 14 lessons');
  assert.ok(getMasteryCampForSubject('1sec', 'integrated_science'));
  assert.ok(getMasteryCampForSubject('1bac', 'integrated_science'));
  assert.equal(getMasteryCampForSubject('3sec', 'physics'), null);

  const camp = INTEGRATED_SCIENCE_TERM1_CAMP;
  assert.equal(camp.parts.length, 4, 'Camp must be structured into 4 progressive parts');

  const coveredSlugs = new Set();
  const forbiddenBrands = /(كتاب الامتحان|كتاب الأضواء|كتاب المعاصر|إسلام وليد|رضا الفاروق)/;
  const serializedCamp = JSON.stringify(camp);
  assert.ok(!forbiddenBrands.test(serializedCamp), 'Zero external teacher or publisher brand names allowed');
  assert.ok(!/-u03-|-u04-/i.test(serializedCamp), 'STRICT: Zero Term 2 (U03/U04) lesson slugs allowed in Term 1 camp!');

  for (const part of camp.parts) {
    assert.ok(['U01', 'U02'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => coveredSlugs.add(s));
    assert.ok(part.lessons.length >= 2, `${part.id} must have at least 2 deep lesson modules`);

    for (const les of part.lessons) {
      assert.ok(les.openingText && les.openingText.body, `${les.id} must include openingText`);
      assert.ok(Array.isArray(les.segments) && les.segments.length >= 1, `${les.id} must include whiteboard segments`);
      assert.ok(les.examThinkingGuide && les.examThinkingGuide.steps.length === 3, `${les.id} must have 3-step thinking guide`);
      assert.ok(les.mcqDrill?.workedExample && les.mcqDrill?.twinQuestion?.rescueQuestion, `${les.id} must have worked + twin + rescue MCQ`);
      assert.ok(les.essayDrill?.workedExample && les.essayDrill?.twinQuestion?.rubricPoints?.length >= 2, `${les.id} must have worked + twin Essay with rubricPoints`);
    }

    // Part exam: 10 MCQs (1 mark) + 2 Essays (2 marks) = 14 marks
    const pQs = part.partExam.questions;
    const pMcqs = pQs.filter((q) => q.type === 'mcq');
    const pEssays = pQs.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} exam must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} exam must have 2 Essays`);
    const pTotal = pQs.reduce((s, q) => s + (q.marks || 1), 0);
    assert.equal(pTotal, 14, `${part.id} exam total marks must equal 14 (MCQ + Essay combined)`);
  }

  // All 14 official Term 1 slugs must be covered across the 4 Parts
  for (const slug of OFFICIAL_TERM1_SCIE_SLUGS) {
    assert.ok(coveredSlugs.has(slug), `Missing official Term 1 lesson slug: ${slug}`);
  }

  // Final End-of-Term Official Simulator Exam: 16 MCQs (16 marks) + 4 Essays (8 marks) = 24 marks
  const fin = camp.finalTermExam;
  const finMcqs = fin.questions.filter((q) => q.type === 'mcq');
  const finEssays = fin.questions.filter((q) => q.type === 'essay');
  assert.equal(finMcqs.length, 16);
  assert.equal(finEssays.length, 4);
  const computedTotal = fin.questions.reduce((s, q) => s + (q.marks || 1), 0);
  assert.equal(computedTotal, 24);
  assert.equal(fin.totalMarks, 24);
});

test('Phase 42: Branded Camp Readiness PDF renders combined MCQ + Essay scores and Grade Anatomy', async () => {
  const { buildCampReadinessPdfHtml } = await import('../src/services/pdfExportService.js');
  const html = buildCampReadinessPdfHtml({
    gradeName: 'الصف الأول الثانوي',
    subjectName: 'العلوم المتكاملة',
    examTitle: 'محاكي امتحان آخر الترم الرسمي',
    studentName: 'أحمد محمد',
    earnedMarks: 22.5,
    totalMarks: 24,
    mcqEarned: 15,
    mcqMax: 16,
    essayEarned: 7.5,
    essayMax: 8,
    completedPartsCount: 4,
    totalPartsCount: 4,
    missedTricks: ['تميؤ الأملاح وعلاقة [H⁺] بقيمة pH'],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        marks: 1,
        question: 'نسبة المياه العذبة الكلية؟',
        options: ['3%', '70%', '97%', '50%'],
        correctIndex: 0,
        explanation: 'المياه العذبة 3%',
      },
      {
        id: 'e1',
        type: 'essay',
        marks: 2,
        question: 'علل: ارتفاع غليان الماء؟',
        modelAnswer: 'بسبب الروابط الهيدروجينية بين جزيئاته القطبية.',
      },
    ],
    mcqAnswers: { q1: 0 },
    essayAnswers: { e1: 'لوجود الروابط الهيدروجينية' },
    essayGradings: {
      e1: {
        earnedMarks: 1.5,
        maxMarks: 2,
        matchedPoints: ['وجود الروابط الهيدروجينية'],
        missingPoints: ['ذكر قطبية الجزيء وارتفاع السالبية الكهربية للأكسجين'],
      },
    },
  });

  assert.ok(html.includes('22.5/24'));
  assert.ok(html.includes('درجة المقالي المصحّح: 7.5 / 8'));
  assert.ok(html.includes('خلاصة تريكاتك الشخصية'));
  assert.ok(html.includes('وجود الروابط الهيدروجينية'));
  assert.ok(html.includes('عنصر ناقص'));
});

test('Phase 42: Serverless api/ strictly remains 3 top-level .js files and MasteryReviewCampView enforces fontSize >= 12 & RTL-safe Web rows', () => {
  const apiTopFiles = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiTopFiles, ['sync.js', 'tts.js', 'tutor.js']);

  const campViewSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/MasteryReviewCampView.js'),
    'utf8'
  );
  assert.ok(campViewSrc.includes('تشريح الدرجة بمعايير اللجنة الرسمية'));
  assert.ok(campViewSrc.includes('خلاصة تريكاتك الشخصية'));
  assert.ok(campViewSrc.includes("Platform.OS === 'web' ? 'row' : 'row-reverse'"));

  const fontMatches = [...campViewSrc.matchAll(/fontSize:\s*(\d+(?:\.\d+)?)/g)];
  assert.ok(fontMatches.length > 10);
  for (const m of fontMatches) {
    assert.ok(Number(m[1]) >= 12, `Found fontSize < 12 in MasteryReviewCampView.js: ${m[0]}`);
  }
});

test('Phase 42: Scientific TTS normalizer speaks chemistry & physics symbols cleanly in Arabic', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/services/tutorVoice.js'), 'utf8');
  const match = src.match(/export function normalizeArabicMathSpeech[\s\S]*?\n\}/);
  assert.ok(match, 'normalizeArabicMathSpeech must exist in tutorVoice.js');
  const fn = new Function(`${match[0].replace(/^export\s+/, '')}; return normalizeArabicMathSpeech;`)();
  const out = fn('ذوبان NH₄Cl يرفع [H⁺] فتصبح pH < 7 وكثافة الماء 1000 kg/m³ عند 4°C ويمتص الأوزون UV-C');
  assert.ok(out.includes('كلوريد الأمونيوم'), out);
  assert.ok(out.includes('تركيز أيونات الهيدروجين'), out);
  assert.ok(out.includes('بي إتش'), out);
  assert.ok(out.includes('أقل من 7'), out);
  assert.ok(out.includes('كيلوجرام لكل متر مكعب'), out);
  assert.ok(out.includes('درجة مئوية'), out);
  assert.ok(out.includes('الأشعة فوق البنفسجية سي'), out);
});

test('Phase 42: 150-Question Bank Engine deduplicates strictly, blocks U03/U04, and shuffles options accurately', async () => {
  const {
    build3x50Term1Bank,
    CURATED_2027_BOOKLET_QUESTIONS,
    shuffleQuestionOptions,
    normalizeQuestionStem,
  } = await import('../src/data/scie150BankHelper.js');

  assert.ok(CURATED_2027_BOOKLET_QUESTIONS.length >= 30);

  // Build synthetic pool with duplicates and forbidden U03/U04 rows
  const liveQuestions = [];
  for (let i = 1; i <= 140; i += 1) {
    liveQuestions.push({
      id: `live-q-${i}`,
      type: 'mcq',
      unitCode: i % 2 === 0 ? 'U01' : 'U02',
      lessonSlug: i % 2 === 0 ? 'th-g10-scie-u01-l02-chemical-properties-of-water' : 'th-g10-scie-u02-l01-atmosphere-composition-layers',
      difficulty: i % 3 === 0 ? 'hard' : i % 3 === 1 ? 'easy' : 'medium',
      question: `سؤال تجريبي رقم ${i} عن خواص الماء والغلاف الجوي في الترم الأول؟`,
      options: [`الإجابة الصحيحة ${i}`, `خيار خاطئ أ ${i}`, `خيار خاطئ ب ${i}`, `خيار خاطئ ج ${i}`],
      correctIndex: 0,
      explanation: 'شرح علمي',
    });
  }
  // Inject duplicates & forbidden Term 2 questions
  liveQuestions.push({ ...liveQuestions[0], id: 'dup-stem-clone' });
  liveQuestions.push({
    id: 'bad-u03',
    type: 'mcq',
    unitCode: 'U03',
    lessonSlug: 'th-g10-scie-u03-l01-biosphere',
    difficulty: 'easy',
    question: 'سؤال ترم ثاني يجب منعه تمامًا؟',
    options: ['أ', 'ب', 'ج', 'د'],
    correctIndex: 0,
  });

  const bank = build3x50Term1Bank({ liveQuestions, campQuestions: [], shuffleSeed: 7 });
  assert.equal(bank.groups.length, 3);
  assert.equal(bank.totalCount, 150);

  const seenIds = new Set();
  const seenStems = new Set();
  for (const grp of bank.groups) {
    assert.equal(grp.questions.length, 50);
    for (const q of grp.questions) {
      assert.ok(['U01', 'U02'].includes(q.unitCode), 'Must strictly exclude U03/U04');
      assert.ok(!seenIds.has(q.id), `Duplicate ID detected: ${q.id}`);
      const st = normalizeQuestionStem(q.question);
      assert.ok(!seenStems.has(st), `Duplicate stem detected: ${q.question}`);
      seenIds.add(q.id);
      seenStems.add(st);
    }
  }

  // Verify smart option shuffle preserves the right answer text at the new `correctIndex`
  const sample = {
    question: 'ما قيمة pH للماء النقي؟',
    options: ['7', '3', '11', '14'],
    correctIndex: 0,
  };
  const shuffled = shuffleQuestionOptions(sample, 42);
  assert.equal(shuffled.options[shuffled.correctIndex], '7');
});

test('Phase 42: Azure SSML persona prosody (calm/fun/strict) and filler bridges stay harmonized across recorded and live TTS', () => {
  const tts = require('../api/tts');
  const calmP = tts.getAzurePersonaProsody('calm', 1);
  const funP = tts.getAzurePersonaProsody('fun', 1);
  const strictP = tts.getAzurePersonaProsody('strict', 1);

  assert.equal(calmP.mode, 'calm');
  assert.equal(funP.mode, 'fun');
  assert.equal(strictP.mode, 'strict');
  assert.notEqual(funP.pitchStr, strictP.pitchStr);
  assert.notEqual(calmP.rateStr, funP.rateStr);

  const ssml = tts.buildAzureSsml({ text: 'اختبار الصوت', voice: 'shakir', rate: 1, tutorMode: 'strict' });
  assert.ok(ssml.includes('ar-EG-ShakirNeural'));
  assert.ok(ssml.includes(`pitch='${strictP.pitchStr}'`));

  const voiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/tutorVoice.js'), 'utf8');
  assert.ok(voiceSrc.includes('export const PERSONA_FILLER_BRIDGES'));
  assert.ok(voiceSrc.includes('export function getPersonaFillerBridge'));
  assert.ok(voiceSrc.includes('tutorMode: safeMode'));
});

test('Phase 42: Rayan smart Q&A reactions classify repeated, exam-important, welcome, and milestone clips + Rayan branding', async () => {
  const {
    pickMoatazQaReaction,
    pickMoatazFeedbackReaction,
    MOATAZ_REACTIONS,
  } = await import('../src/data/moatazVoiceReactions.js');

  const rep = pickMoatazQaReaction({ question: 'ليه الماء يغلي عند 100؟', qaCached: true });
  assert.equal(rep.bucket, 'qa_repeated');
  assert.ok(rep.audioPath.includes('/audio/moataz/reactions/'));

  const imp = pickMoatazQaReaction({ question: 'احسب قيمة pH في الامتحان', qaCached: false });
  assert.equal(imp.bucket, 'qa_exam_important');

  const norm = pickMoatazQaReaction({ question: 'ممكن توضح الكلمة دي؟', qaCached: false });
  assert.equal(norm.bucket, 'qa_normal');

  const yes = pickMoatazFeedbackReaction('understood_yes', 1);
  assert.equal(yes.bucket, 'understood_yes');
  assert.ok(yes.text.length > 10);

  const no = pickMoatazFeedbackReaction('understood_no', 0);
  assert.equal(no.bucket, 'understood_no');
  assert.ok(!/(فاشل|غبي|متأخر)/.test(no.text));
  assert.ok(MOATAZ_REACTIONS.welcome_camp.length >= 1);
  assert.ok(MOATAZ_REACTIONS.rescue_cheer.length >= 1);
  assert.ok(MOATAZ_REACTIONS.essay_full_mark.length >= 1);
  assert.ok(MOATAZ_REACTIONS.part_complete_cheer.length >= 1);

  const tutorSrc = fs.readFileSync(path.join(ROOT, 'src/screens/TutorModal.js'), 'utf8');
  assert.ok(tutorSrc.includes('بصوت «ريان»'));
  assert.ok(tutorSrc.includes('ريان AI'));
  assert.ok(tutorSrc.includes('حفظتلك مكانك بالظبط يا بطل'));
  assert.ok(!tutorSrc.includes('سَند'));
  assert.ok(!tutorSrc.includes('معتز'));
});

test('Phase 42: History 1st Sec Term 1 Camp covers all 9 official U01+U02 lessons with zero Term 2 leakage & registers cleanly', async () => {
  const {
    HISTORY_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_HIST_SLUGS,
    CURATED_HIST_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedHistory1SecCamp.js');
  const {
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.equal(OFFICIAL_TERM1_HIST_SLUGS.length, 9);
  assert.ok(getMasteryCampForSubject('1sec', 'history'));
  assert.ok(getMasteryCampForSubject('1bac', 'history'));
  assert.ok(getMasteryCampForSubject('1sec', 'integrated_science'));
  assert.equal(getMasteryCampForSubject('3sec', 'physics'), null);
  assert.equal(getCuratedBankQuestionsForCamp(HISTORY_1SEC_TERM1_CAMP.campId).length, CURATED_HIST_1SEC_BANK_QUESTIONS.length);

  const serialized = JSON.stringify(HISTORY_1SEC_TERM1_CAMP);
  assert.ok(!/-u03-|-u04-/i.test(serialized), 'Zero Term 2 (U03/U04) leakage allowed in History Term 1 Camp');
  assert.ok(!/(مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized), 'Zero third-party school/publisher names');

  assert.equal(HISTORY_1SEC_TERM1_CAMP.parts.length, 4);
  const covered = new Set();
  for (const part of HISTORY_1SEC_TERM1_CAMP.parts) {
    assert.ok(['U01', 'U02'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => covered.add(s));
    const pMcqs = part.partExam.questions.filter((q) => q.type === 'mcq');
    const pEssays = part.partExam.questions.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} must have 2 Essays`);
    assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
  }
  for (const slug of OFFICIAL_TERM1_HIST_SLUGS) {
    assert.ok(covered.has(slug), `Missing History Term 1 slug: ${slug}`);
  }
  const fin = HISTORY_1SEC_TERM1_CAMP.finalTermExam;
  assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
  assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
  assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
});

test('Phase 42: Philosophy & Logic 1st Sec Term 1 Camp covers all 8 official U01+U02 lessons with zero Term 2 leakage & registers cleanly', async () => {
  const {
    PHILOSOPHY_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_PHIL_SLUGS,
    CURATED_PHIL_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedPhilosophy1SecCamp.js');
  const {
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.equal(OFFICIAL_TERM1_PHIL_SLUGS.length, 8);
  assert.ok(getMasteryCampForSubject('1sec', 'philosophy'));
  assert.ok(getMasteryCampForSubject('1bac', 'philosophy'));
  assert.equal(getCuratedBankQuestionsForCamp(PHILOSOPHY_1SEC_TERM1_CAMP.campId).length, CURATED_PHIL_1SEC_BANK_QUESTIONS.length);

  const serialized = JSON.stringify(PHILOSOPHY_1SEC_TERM1_CAMP);
  assert.ok(!/-u03-|-u04-/i.test(serialized), 'Zero Term 2 (U03/U04) leakage allowed in Philosophy Term 1 Camp');
  assert.ok(!/(مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized), 'Zero third-party school/publisher names');

  assert.equal(PHILOSOPHY_1SEC_TERM1_CAMP.parts.length, 4);
  const covered = new Set();
  for (const part of PHILOSOPHY_1SEC_TERM1_CAMP.parts) {
    assert.ok(['U01', 'U02'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => covered.add(s));
    const pMcqs = part.partExam.questions.filter((q) => q.type === 'mcq');
    const pEssays = part.partExam.questions.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} must have 2 Essays`);
    assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
  }
  for (const slug of OFFICIAL_TERM1_PHIL_SLUGS) {
    assert.ok(covered.has(slug), `Missing Philosophy Term 1 slug: ${slug}`);
  }
  const fin = PHILOSOPHY_1SEC_TERM1_CAMP.finalTermExam;
  assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
  assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
  assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
});

test('Phase 42: Math 1st Sec Term 1 Camp covers all 17 official U01-U04 lessons with zero Term 2 (U05-U09) leakage & registers cleanly', async () => {
  const {
    MATH_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_MATH_SLUGS,
    CURATED_MATH_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedMath1SecCamp.js');
  const {
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.equal(OFFICIAL_TERM1_MATH_SLUGS.length, 17);
  assert.ok(getMasteryCampForSubject('1sec', 'math'));
  assert.ok(getMasteryCampForSubject('1bac', 'math'));
  assert.equal(getCuratedBankQuestionsForCamp(MATH_1SEC_TERM1_CAMP.campId).length, CURATED_MATH_1SEC_BANK_QUESTIONS.length);

  const serialized = JSON.stringify(MATH_1SEC_TERM1_CAMP);
  assert.ok(!/-u05-|-u06-|-u07-|-u08-|-u09-/i.test(serialized), 'Zero Term 2 (U05-U09) leakage allowed in Math Term 1 Camp');

  assert.equal(MATH_1SEC_TERM1_CAMP.parts.length, 4);
  const covered = new Set();
  for (const part of MATH_1SEC_TERM1_CAMP.parts) {
    assert.ok(['U01', 'U02', 'U03', 'U04'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => covered.add(s));
    const pMcqs = part.partExam.questions.filter((q) => q.type === 'mcq');
    const pEssays = part.partExam.questions.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} must have 2 Essays`);
    assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
  }
  for (const slug of OFFICIAL_TERM1_MATH_SLUGS) {
    assert.ok(covered.has(slug), `Missing Math Term 1 slug: ${slug}`);
  }
  const fin = MATH_1SEC_TERM1_CAMP.finalTermExam;
  assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
  assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
  assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
});

test('Phase 42: Arabic 1st Sec Term 1 Camp covers all 12 official U01-U03+PASS slugs, zero third-party names & registers cleanly', async () => {
  const {
    ARABIC_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_ARAB_SLUGS,
    CURATED_ARAB_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedArabic1SecCamp.js');
  const {
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.equal(OFFICIAL_TERM1_ARAB_SLUGS.length, 12);
  assert.ok(getMasteryCampForSubject('1sec', 'arabic'));
  assert.ok(getMasteryCampForSubject('1bac', 'arabic'));
  assert.ok(getMasteryCampForSubject('1sec', 'ARAB'));
  assert.equal(getCuratedBankQuestionsForCamp(ARABIC_1SEC_TERM1_CAMP.campId).length, CURATED_ARAB_1SEC_BANK_QUESTIONS.length);
  assert.ok(CURATED_ARAB_1SEC_BANK_QUESTIONS.length >= 30);

  const serialized = JSON.stringify(ARABIC_1SEC_TERM1_CAMP);
  assert.ok(
    !/(ألو أستاذ|aloostaz|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized),
    'Zero third-party brand/teacher/school names allowed in Arabic Camp'
  );

  assert.equal(ARABIC_1SEC_TERM1_CAMP.parts.length, 4);
  const covered = new Set();
  for (const part of ARABIC_1SEC_TERM1_CAMP.parts) {
    assert.ok(['U01', 'U02', 'U03', 'PASS'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => covered.add(s));
    const pMcqs = part.partExam.questions.filter((q) => q.type === 'mcq');
    const pEssays = part.partExam.questions.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} must have 2 Essays`);
    assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
  }
  for (const slug of OFFICIAL_TERM1_ARAB_SLUGS) {
    assert.ok(covered.has(slug), `Missing Arabic Term 1 slug: ${slug}`);
  }
  const fin = ARABIC_1SEC_TERM1_CAMP.finalTermExam;
  assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
  assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
  assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
});

test('Phase 42: English 1st Sec Term 1 Camp covers all 35 official U01-U06+PASS+Novel(Ch1-6) slugs with zero Term 2 (U07-U12) leakage', async () => {
  const {
    ENGLISH_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_ENGL_SLUGS,
    CURATED_ENGL_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedEnglish1SecCamp.js');
  const {
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.equal(OFFICIAL_TERM1_ENGL_SLUGS.length, 35);
  assert.ok(getMasteryCampForSubject('1sec', 'english'));
  assert.ok(getMasteryCampForSubject('1bac', 'english'));
  assert.ok(getMasteryCampForSubject('1sec', 'ENGL'));
  assert.equal(getCuratedBankQuestionsForCamp(ENGLISH_1SEC_TERM1_CAMP.campId).length, CURATED_ENGL_1SEC_BANK_QUESTIONS.length);
  assert.ok(CURATED_ENGL_1SEC_BANK_QUESTIONS.length >= 30);

  const serialized = JSON.stringify(ENGLISH_1SEC_TERM1_CAMP);
  assert.ok(!/-u07-|-u08-|-u09-|-u10-|-u11-|-u12-/i.test(serialized), 'Zero Term 2 (U07-U12) leakage allowed in English Term 1 Camp');
  assert.ok(!/(ألو أستاذ|كتاب المعاصر|كتاب الامتحان|كتاب الأضواء|مدارس جيل)/.test(serialized), 'Zero third-party brand names allowed');

  assert.equal(ENGLISH_1SEC_TERM1_CAMP.parts.length, 4);
  const covered = new Set();
  for (const part of ENGLISH_1SEC_TERM1_CAMP.parts) {
    assert.ok(['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'PASS'].includes(part.unitCode));
    part.lessonSlugs.forEach((s) => covered.add(s));
    const pMcqs = part.partExam.questions.filter((q) => q.type === 'mcq');
    const pEssays = part.partExam.questions.filter((q) => q.type === 'essay');
    assert.equal(pMcqs.length, 10, `${part.id} must have 10 MCQs`);
    assert.equal(pEssays.length, 2, `${part.id} must have 2 Essays`);
    assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
  }
  for (const slug of OFFICIAL_TERM1_ENGL_SLUGS) {
    assert.ok(covered.has(slug), `Missing English Term 1 slug: ${slug}`);
  }
  const fin = ENGLISH_1SEC_TERM1_CAMP.finalTermExam;
  assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
  assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
  assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
});

test('Phase 42: Non-added 1st Sec Term 1 Camps (Programming & AI + Islamic Religion) cover official specs, register cleanly & use تريكات phrasing', async () => {
  const {
    PROGRAMMING_AI_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_PROG_SLUGS,
    CURATED_PROG_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedProgrammingAI1SecCamp.js');
  const {
    ISLAMIC_RELIGION_1SEC_TERM1_CAMP,
    OFFICIAL_TERM1_RELI_SLUGS,
    CURATED_RELI_1SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedIslamicReligion1SecCamp.js');
  const {
    ALL_MASTERY_CAMPS,
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.ok(ALL_MASTERY_CAMPS.length >= 8);
  assert.ok(getMasteryCampForSubject('1sec', 'programming_ai'));
  assert.ok(getMasteryCampForSubject('1bac', 'programming_ai'));
  assert.ok(getMasteryCampForSubject('1sec', 'islamic_religion'));
  assert.ok(getMasteryCampForSubject('1bac', 'islamic_religion'));
  assert.equal(getCuratedBankQuestionsForCamp(PROGRAMMING_AI_1SEC_TERM1_CAMP.campId).length, CURATED_PROG_1SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(ISLAMIC_RELIGION_1SEC_TERM1_CAMP.campId).length, CURATED_RELI_1SEC_BANK_QUESTIONS.length);

  for (const [camp, slugs] of [
    [PROGRAMMING_AI_1SEC_TERM1_CAMP, OFFICIAL_TERM1_PROG_SLUGS],
    [ISLAMIC_RELIGION_1SEC_TERM1_CAMP, OFFICIAL_TERM1_RELI_SLUGS],
  ]) {
    const serialized = JSON.stringify(camp);
    assert.ok(!/(ألو أستاذ|aloostaz|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized), `Zero third-party names in ${camp.campId}`);
    assert.ok(!/فخاخ/.test(serialized), `Zero فخاخ wording in ${camp.campId}`);
    assert.equal(camp.parts.length, 4);
    const covered = new Set();
    for (const part of camp.parts) {
      part.lessonSlugs.forEach((s) => covered.add(s));
      assert.equal(part.partExam.questions.filter((q) => q.type === 'mcq').length, 10);
      assert.equal(part.partExam.questions.filter((q) => q.type === 'essay').length, 2);
      assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
    }
    for (const slug of slugs) {
      assert.ok(covered.has(slug), `Missing slug ${slug} in ${camp.campId}`);
    }
    const fin = camp.finalTermExam;
    assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
    assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
    assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
  }
});

test('Phase 42: Focused gated camp UX — inline live-drawn SVG, 200+ exam-grade bank, per-part slicing, mistake round, zero فخاخ & 1sec review-only Hub', async () => {
  const { build3x50Term1Bank, buildPartExamQuestionSet, scoreExamGradeQuestion } = await import('../src/data/scie150BankHelper.js');
  const { HISTORY_1SEC_TERM1_CAMP, CURATED_HIST_1SEC_BANK_QUESTIONS } = await import('../src/data/curatedHistory1SecCamp.js');

  // Verify exam-grade scoring prioritizes hard > medium > easy
  assert.ok(
    scoreExamGradeQuestion({ difficulty: 'hard', question: 'سؤال تطبيقي صعب به رقم 42 واختيار دقيق؟', explanation: 'شرح علمي مفصل للقاعدة الامتحانية' }) >
      scoreExamGradeQuestion({ difficulty: 'easy', question: 'سؤال بسيط قصير؟' })
  );

  // Verify >150 support (groupCap: 70 -> up to 210 unique MCQs)
  const bigLive = Array.from({ length: 220 }, (_, i) => ({
    id: `big-${i + 1}`,
    type: 'mcq',
    unitCode: i % 2 === 0 ? 'U01' : 'U02',
    lessonSlug: 'th-g10-hist-u01-l01-civilization-and-history',
    difficulty: i % 3 === 0 ? 'hard' : 'medium',
    question: `سؤال امتحاني قوي رقم ${i + 1} يقيس مهارة التحليل التاريخي في الترم الأول؟`,
    options: [`صواب ${i}`, `خطأ أ ${i}`, `خطأ ب ${i}`, `خطأ ج ${i}`],
    correctIndex: 0,
    explanation: 'تفسير امتحاني مفصل',
  }));
  const bank210 = build3x50Term1Bank({
    liveQuestions: bigLive,
    curatedQuestions: CURATED_HIST_1SEC_BANK_QUESTIONS,
    allowedUnits: ['U01', 'U02'],
    groupCap: 70,
    shuffleSeed: 3,
  });
  assert.ok(bank210.totalCount > 150, `Expected >150 questions, got ${bank210.totalCount}`);

  // Verify per-part exam slicer returns ~20 MCQs + 2 Essays scoped strictly to Part 1
  const part1Set = buildPartExamQuestionSet({
    part: HISTORY_1SEC_TERM1_CAMP.parts[0],
    liveQuestions: bigLive,
    curatedQuestions: CURATED_HIST_1SEC_BANK_QUESTIONS,
    targetMcqs: 20,
    shuffleSeed: 2,
  });
  assert.equal(part1Set.filter((q) => q.type === 'mcq').length, 20);
  assert.equal(part1Set.filter((q) => q.type === 'essay').length, 2);

  // Verify UI files implement live SVG sketch, focused gated flow, zero فخاخ, and 1sec review-only Hub
  const diagSrc = fs.readFileSync(path.join(ROOT, 'src/components/tutor/ScienceDiagramCard.js'), 'utf8');
  assert.ok(diagSrc.includes('shantatSvgStrokeDraw') && diagSrc.includes('تكبير'));

  const campViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/tutor/MasteryReviewCampView.js'), 'utf8');
  assert.ok(campViewSrc.includes("lessonStage === 'board'"));
  assert.ok(campViewSrc.includes('تخطي الشرح والانتقال لأسئلة الجزء'));
  assert.ok(campViewSrc.includes('جولة تصحيح أخطائك فقط'));
  assert.ok(!/الأفخاخ|فخاخ/.test(campViewSrc), 'Zero فخاخ wording allowed in MasteryReviewCampView.js');

  const hubSrc = fs.readFileSync(path.join(ROOT, 'src/screens/HubScreen.js'), 'utf8');
  assert.ok(hubSrc.includes('Clean Review-Only Dashboard'));
});

test('Phase 42: 2nd Sec General & Baccalaureate (2sec/2bac) Physics & Chemistry Term 1 Camps register cleanly with g11 slugs', async () => {
  const {
    PHYSICS_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_PHYS_2SEC_SLUGS,
    CURATED_PHYS_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedPhysics2SecCamp.js');
  const {
    CHEMISTRY_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_CHEM_2SEC_SLUGS,
    CURATED_CHEM_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedChemistry2SecCamp.js');
  const {
    ALL_MASTERY_CAMPS,
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.ok(ALL_MASTERY_CAMPS.length >= 10);
  assert.ok(getMasteryCampForSubject('2sec', 'physics'));
  assert.ok(getMasteryCampForSubject('2bac', 'physics'));
  assert.ok(getMasteryCampForSubject('2sec', 'chemistry'));
  assert.ok(getMasteryCampForSubject('2bac', 'chemistry'));
  assert.equal(getCuratedBankQuestionsForCamp(PHYSICS_2SEC_TERM1_CAMP.campId).length, CURATED_PHYS_2SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(CHEMISTRY_2SEC_TERM1_CAMP.campId).length, CURATED_CHEM_2SEC_BANK_QUESTIONS.length);

  for (const [camp, slugs] of [
    [PHYSICS_2SEC_TERM1_CAMP, OFFICIAL_TERM1_PHYS_2SEC_SLUGS],
    [CHEMISTRY_2SEC_TERM1_CAMP, OFFICIAL_TERM1_CHEM_2SEC_SLUGS],
  ]) {
    assert.equal(camp.gradeCode, 'g11');
    const serialized = JSON.stringify(camp);
    assert.ok(!/(ألو أستاذ|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized));
    assert.ok(!/فخاخ/.test(serialized));
    assert.equal(camp.parts.length, 4);
    const covered = new Set();
    for (const part of camp.parts) {
      part.lessonSlugs.forEach((s) => covered.add(s));
      assert.equal(part.partExam.questions.filter((q) => q.type === 'mcq').length, 10);
      assert.equal(part.partExam.questions.filter((q) => q.type === 'essay').length, 2);
      assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
    }
    for (const slug of slugs) {
      assert.ok(covered.has(slug), `Missing g11 slug ${slug} in ${camp.campId}`);
    }
    const fin = camp.finalTermExam;
    assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
    assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
    assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
  }
});

test('Phase 42: 2nd Sec General & Baccalaureate (2sec/2bac) Math & Arabic Term 1 Camps register cleanly with g11 slugs & zero Term 2 leakage', async () => {
  const {
    MATH_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_MATH_2SEC_SLUGS,
    CURATED_MATH_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedMath2SecCamp.js');
  const {
    ARABIC_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_ARAB_2SEC_SLUGS,
    CURATED_ARAB_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedArabic2SecCamp.js');
  const {
    ALL_MASTERY_CAMPS,
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.ok(ALL_MASTERY_CAMPS.length >= 12);
  assert.ok(getMasteryCampForSubject('2sec', 'math'));
  assert.ok(getMasteryCampForSubject('2bac', 'math'));
  assert.ok(getMasteryCampForSubject('2sec', 'arabic'));
  assert.ok(getMasteryCampForSubject('2bac', 'arabic'));
  assert.equal(getCuratedBankQuestionsForCamp(MATH_2SEC_TERM1_CAMP.campId).length, CURATED_MATH_2SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(ARABIC_2SEC_TERM1_CAMP.campId).length, CURATED_ARAB_2SEC_BANK_QUESTIONS.length);

  assert.ok(!/-u05-|-u06-|-u07-|-u08-/i.test(JSON.stringify(MATH_2SEC_TERM1_CAMP)), 'Zero Term 2 leakage in 2sec Math Camp');

  for (const [camp, slugs] of [
    [MATH_2SEC_TERM1_CAMP, OFFICIAL_TERM1_MATH_2SEC_SLUGS],
    [ARABIC_2SEC_TERM1_CAMP, OFFICIAL_TERM1_ARAB_2SEC_SLUGS],
  ]) {
    assert.equal(camp.gradeCode, 'g11');
    const serialized = JSON.stringify(camp);
    assert.ok(!/(ألو أستاذ|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized));
    assert.ok(!/فخاخ/.test(serialized));
    assert.equal(camp.parts.length, 4);
    const covered = new Set();
    for (const part of camp.parts) {
      part.lessonSlugs.forEach((s) => covered.add(s));
      assert.equal(part.partExam.questions.filter((q) => q.type === 'mcq').length, 10);
      assert.equal(part.partExam.questions.filter((q) => q.type === 'essay').length, 2);
      assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
    }
    for (const slug of slugs) {
      assert.ok(covered.has(slug), `Missing g11 slug ${slug} in ${camp.campId}`);
    }
    const fin = camp.finalTermExam;
    assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
    assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
    assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
  }
});


test('Phase 42: 2nd Sec General & Baccalaureate (2sec/2bac) English & Biology Term 1 Camps register cleanly with g11 slugs & zero Term 2 leakage', async () => {
  const {
    ENGLISH_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_ENGL_2SEC_SLUGS,
    CURATED_ENGL_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedEnglish2SecCamp.js');
  const {
    BIOLOGY_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_BIOL_2SEC_SLUGS,
    CURATED_BIOL_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedBiology2SecCamp.js');
  const {
    ALL_MASTERY_CAMPS,
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.ok(ALL_MASTERY_CAMPS.length >= 14);
  assert.ok(getMasteryCampForSubject('2sec', 'english'));
  assert.ok(getMasteryCampForSubject('2bac', 'english'));
  assert.ok(getMasteryCampForSubject('2sec', 'biology'));
  assert.ok(getMasteryCampForSubject('2bac', 'biology'));
  assert.equal(getCuratedBankQuestionsForCamp(ENGLISH_2SEC_TERM1_CAMP.campId).length, CURATED_ENGL_2SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(BIOLOGY_2SEC_TERM1_CAMP.campId).length, CURATED_BIOL_2SEC_BANK_QUESTIONS.length);

  assert.ok(!/-u07-|-u08-|-u09-|-u10-|-u11-|-u12-/i.test(JSON.stringify(ENGLISH_2SEC_TERM1_CAMP)), 'Zero Term 2 leakage in 2sec English Camp');

  for (const [camp, slugs] of [
    [ENGLISH_2SEC_TERM1_CAMP, OFFICIAL_TERM1_ENGL_2SEC_SLUGS],
    [BIOLOGY_2SEC_TERM1_CAMP, OFFICIAL_TERM1_BIOL_2SEC_SLUGS],
  ]) {
    assert.equal(camp.gradeCode, 'g11');
    const serialized = JSON.stringify(camp);
    assert.ok(!/(ألو أستاذ|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized));
    assert.ok(!/فخاخ/.test(serialized));
    assert.equal(camp.parts.length, 4);
    const covered = new Set();
    for (const part of camp.parts) {
      part.lessonSlugs.forEach((s) => covered.add(s));
      assert.equal(part.partExam.questions.filter((q) => q.type === 'mcq').length, 10);
      assert.equal(part.partExam.questions.filter((q) => q.type === 'essay').length, 2);
      assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
    }
    for (const slug of slugs) {
      assert.ok(covered.has(slug), `Missing g11 slug ${slug} in ${camp.campId}`);
    }
    const fin = camp.finalTermExam;
    assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
    assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
    assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
  }
});


test('Phase 42: 2nd Sec Arts & Baccalaureate (2sec/2bac) History, Geography & Psychology Term 1 Camps register cleanly with g11 slugs & zero Term 2 leakage', async () => {
  const {
    HISTORY_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_HIST_2SEC_SLUGS,
    CURATED_HIST_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedHistory2SecCamp.js');
  const {
    GEOGRAPHY_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_GEOG_2SEC_SLUGS,
    CURATED_GEOG_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedGeography2SecCamp.js');
  const {
    PSYCHOLOGY_2SEC_TERM1_CAMP,
    OFFICIAL_TERM1_PSYC_2SEC_SLUGS,
    CURATED_PSYC_2SEC_BANK_QUESTIONS,
  } = await import('../src/data/curatedPsychology2SecCamp.js');
  const {
    ALL_MASTERY_CAMPS,
    getMasteryCampForSubject,
    getCuratedBankQuestionsForCamp,
  } = await import('../src/data/masteryCampsRegistry.js');

  assert.ok(ALL_MASTERY_CAMPS.length >= 17);
  assert.ok(getMasteryCampForSubject('2sec', 'history'));
  assert.ok(getMasteryCampForSubject('2bac', 'history'));
  assert.ok(getMasteryCampForSubject('2sec', 'geography'));
  assert.ok(getMasteryCampForSubject('2sec', 'psychology'));
  assert.equal(getCuratedBankQuestionsForCamp(HISTORY_2SEC_TERM1_CAMP.campId).length, CURATED_HIST_2SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(GEOGRAPHY_2SEC_TERM1_CAMP.campId).length, CURATED_GEOG_2SEC_BANK_QUESTIONS.length);
  assert.equal(getCuratedBankQuestionsForCamp(PSYCHOLOGY_2SEC_TERM1_CAMP.campId).length, CURATED_PSYC_2SEC_BANK_QUESTIONS.length);

  assert.ok(!/-u03-|-u04-/i.test(JSON.stringify(HISTORY_2SEC_TERM1_CAMP)), 'Zero Term 2 leakage in 2sec History Camp');
  assert.ok(!/-u03-|-u04-/i.test(JSON.stringify(GEOGRAPHY_2SEC_TERM1_CAMP)), 'Zero Term 2 leakage in 2sec Geography Camp');
  assert.ok(!/-u03-|-u04-|-u07-|-u08-/i.test(JSON.stringify(PSYCHOLOGY_2SEC_TERM1_CAMP)), 'Zero Term 2 leakage in 2sec Psychology Camp');

  for (const [camp, slugs] of [
    [HISTORY_2SEC_TERM1_CAMP, OFFICIAL_TERM1_HIST_2SEC_SLUGS],
    [GEOGRAPHY_2SEC_TERM1_CAMP, OFFICIAL_TERM1_GEOG_2SEC_SLUGS],
    [PSYCHOLOGY_2SEC_TERM1_CAMP, OFFICIAL_TERM1_PSYC_2SEC_SLUGS],
  ]) {
    assert.equal(camp.gradeCode, 'g11');
    const serialized = JSON.stringify(camp);
    assert.ok(!/(ألو أستاذ|رضا نصار|مدارس جيل|كتاب الامتحان|كتاب الأضواء|كتاب المعاصر)/.test(serialized));
    assert.ok(!/فخاخ/.test(serialized));
    assert.equal(camp.parts.length, 4);
    const covered = new Set();
    for (const part of camp.parts) {
      part.lessonSlugs.forEach((s) => covered.add(s));
      assert.equal(part.partExam.questions.filter((q) => q.type === 'mcq').length, 10);
      assert.equal(part.partExam.questions.filter((q) => q.type === 'essay').length, 2);
      assert.equal(part.partExam.questions.reduce((s, q) => s + (q.marks || 1), 0), 14);
    }
    for (const slug of slugs) {
      assert.ok(covered.has(slug), `Missing g11 slug ${slug} in ${camp.campId}`);
    }
    const fin = camp.finalTermExam;
    assert.equal(fin.questions.filter((q) => q.type === 'mcq').length, 16);
    assert.equal(fin.questions.filter((q) => q.type === 'essay').length, 4);
    assert.equal(fin.questions.reduce((s, q) => s + (q.marks || 1), 0), 24);
  }
});


test('Phase 42 QA Regression: zero camp crash (all 17 camps have lessons), orphan passage filter, strict part slug scoping, LaTeX clean, كان التامة guard & zero أفخاخ', async () => {
  const { ALL_MASTERY_CAMPS, getMasteryCampForSubject } = await import('../src/data/masteryCampsRegistry.js');
  const { isOrphanPassageQuestion, sanitizeConceptTag, buildPartExamQuestionSet } = await import('../src/data/scie150BankHelper.js');
  const { formatFormulaText } = await import('../src/utils/formulaText.js');
  const { gradeEssayAgainstRubric } = await import('../src/utils/essayRubricGrader.js');

  // 1. Every single camp & part (including 2nd Sec History!) has synthesized non-empty lessons & shortTitle
  assert.ok(ALL_MASTERY_CAMPS.length >= 17);
  for (const camp of ALL_MASTERY_CAMPS) {
    for (const part of camp.parts) {
      assert.ok(Array.isArray(part.lessons) && part.lessons.length >= 1, `${camp.campId}/${part.id} must have >=1 lessons`);
      assert.ok(String(part.shortTitle || '').trim().length > 0, `${camp.campId}/${part.id} must have shortTitle`);
    }
  }
  const hist2 = getMasteryCampForSubject('2sec', 'history');
  assert.ok(hist2 && hist2.parts[0].lessons.length >= 2, '2nd Sec History Part 1 must render >=2 lessons');

  // 2. Orphan passage-dependent questions & duplicate options are strictly blocked
  assert.equal(isOrphanPassageQuestion('According to the passage, why did Ali travel?', ['A', 'B', 'C', 'D']), true);
  assert.equal(isOrphanPassageQuestion('In the previous question, what does the underlined word mean?', ['A', 'B', 'C', 'D']), true);
  assert.equal(isOrphanPassageQuestion('Choose the correct verb form: By 2022, she ____ two books.', ['had written', 'has written', 'writes', 'writing']), false);

  // 3. Strict part slug scoping: never leak other lessons from the same unit into Part 1
  const fakePart = {
    id: 'p1',
    partNumber: 1,
    unitCode: 'U01',
    lessonSlugs: ['th-g10-arab-u01-l01-grammar'],
    partExam: { questions: [] },
  };
  const leakedLive = [
    { id: 'ok1', type: 'mcq', unitCode: 'U01', lessonSlug: 'th-g10-arab-u01-l01-grammar', question: 'سؤال نحو من الدرس الأول داخل الجزء الأول فقط', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 0 },
    { id: 'bad1', type: 'mcq', unitCode: 'U01', lessonSlug: 'th-g10-arab-u01-l04-literature', question: 'سؤال أدب من درس لاحق في نفس الوحدة ممنوع تسريبه', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 0 },
  ];
  const built = buildPartExamQuestionSet({ part: fakePart, liveQuestions: leakedLive, targetMcqs: 20 });
  assert.equal(built.length, 1);
  assert.equal(built[0].id, 'ok1');

  // 4. Internal snake_case keys stripped & raw LaTeX cleanly formatted
  assert.equal(sanitizeConceptTag('desalination_evaluation', 'تحلية المياه'), 'تحلية المياه');
  assert.equal(sanitizeConceptTag('قطبية الماء', ''), 'قطبية الماء');
  assert.ok(formatFormulaText('ملح NH_4Cl وأيون H^+ بكتلة 250\\ \\g').includes('NH₄Cl'));
  assert.ok(formatFormulaText('أيون H^+').includes('H⁺'));
  assert.ok(formatFormulaText('كتلة 250\\ \\g').includes('250 g'));

  // 5. Arabic grammar safeguard: "أصبح الطالب نشيطًا" MUST get 0 marks when asked for كان/أصبح التامة!
  const tammaRes = gradeEssayAgainstRubric({
    questionText: 'ضع الفعل «أصبح» في جملة مفيدة بحيث يكون فعلًا تامًا.',
    studentAnswer: 'أصبح الطالب نشيطًا',
    modelAnswer: 'أشرقت الشمس فأصبحنا',
    rubricPoints: [{ label: 'استخدام أصبح تامة', keywords: ['أصبح'], anyOf: ['أصبح'], weight: 2 }],
    maxMarks: 2,
  });
  assert.equal(tammaRes.earnedMarks, 0, 'Naqisa sentence with accusative predicate must NOT pass Tamma rubric');

  // 6. Zero أفخاخ/فخاخ in Hub/Landing/Voice reactions & fixed hydrosphere sentence
  const hubSrc = fs.readFileSync(path.join(ROOT, 'src/screens/HubScreen.js'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LandingScreen.js'), 'utf8');
  const scieSrc = fs.readFileSync(path.join(ROOT, 'src/data/curatedIntegratedScienceCamp.js'), 'utf8');
  assert.ok(!/(أفخاخ|فخاخ|الفخاخ)/.test(hubSrc));
  assert.ok(!/(أفخاخ|فخاخ|الفخاخ)/.test(landingSrc));
  assert.ok(!scieSrc.includes('سطح اليابسة والماء معًا'));
});
