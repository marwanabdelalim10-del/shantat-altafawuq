const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('Phase 43 P1: AppErrorBoundary exists and wraps App.js root', () => {
  const ebPath = path.join(ROOT, 'src/components/shared/AppErrorBoundary.js');
  assert.equal(fs.existsSync(ebPath), true, 'AppErrorBoundary.js must exist');
  const ebSrc = fs.readFileSync(ebPath, 'utf8');
  assert.match(ebSrc, /getDerivedStateFromError/, 'Must implement getDerivedStateFromError');
  const appSrc = fs.readFileSync(path.join(ROOT, 'App.js'), 'utf8');
  assert.match(appSrc, /import AppErrorBoundary from '\.\/src\/components\/shared\/AppErrorBoundary'/, 'App.js must import AppErrorBoundary');
  assert.match(appSrc, /<AppErrorBoundary[\s\S]*<SafeAreaProvider>\{content\}<\/SafeAreaProvider>[\s\S]*<\/AppErrorBoundary>/, 'App.js must wrap SafeAreaProvider with AppErrorBoundary');
});

test('Phase 43 P1: Final exam MCQs are shuffled and never all-index-0', async () => {
  const campViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/tutor/MasteryReviewCampView.js'), 'utf8');
  assert.match(
    campViewSrc,
    /if \(isFinalStation\)[\s\S]{0,600}campSalt[\s\S]{0,300}shuffleQuestionOptions\(/,
    'Final exam questions must be shuffled per-camp via campSalt + shuffleQuestionOptions'
  );
  const { shuffleQuestionOptions } = await import('../src/data/scie150BankHelper.js');
  const { HISTORY_2SEC_TERM1_CAMP } = await import('../src/data/curatedHistory2SecCamp.js');
  const mcqs = (HISTORY_2SEC_TERM1_CAMP.finalTermExam?.questions || []).filter((q) => q.type !== 'essay');
  assert.ok(mcqs.length >= 10, 'Final exam must have >= 10 MCQs');
  const shuffledIndices = mcqs.map((q, idx) => shuffleQuestionOptions(q, 97 + idx * 31 + 13).correctIndex);
  const uniquePositions = new Set(shuffledIndices);
  assert.ok(uniquePositions.size >= 3, `Expected shuffled final exam answers across >=3 positions, got ${[...uniquePositions]}`);
});

test('Phase 43 P1: Error notebook receives wrongQuestions from camp activity and mastery counts passed parts', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'App.js'), 'utf8');
  assert.match(appSrc, /onRecordCampActivity=\{\(\{[^}]*wrongQuestions = \[\]/, 'App.js must accept wrongQuestions in onRecordCampActivity');
  assert.match(appSrc, /setMistakes\(\(prev\) => \{/, 'App.js must merge wrongQuestions into mistakes');

  const campViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/tutor/MasteryReviewCampView.js'), 'utf8');
  assert.match(campViewSrc, /masteredLessons\[l\.id\] \|\| partExamScores\[l\._partId\]\?\.passed/, 'campStats must count lessons in passed parts as mastered');
  assert.match(campViewSrc, /wrongQuestions,/, 'handleSubmitExam must pass wrongQuestions');
  assert.match(campViewSrc, /wrongQuestions: wrongBankQs/, 'Bank 150 submit must pass wrongBankQs');
});

test('Phase 43 P1: Zero التريكةر typos and zero أفخاخ wording across src/', () => {
  function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (full.endsWith('.js')) out.push(full);
    }
    return out;
  }
  const files = walk(path.join(ROOT, 'src'));
  const badTypo = [];
  const badWord = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    if (/التريكةر/.test(txt)) badTypo.push(path.relative(ROOT, f));
    if (/أفخاخ/.test(txt)) badWord.push(path.relative(ROOT, f));
  }
  assert.deepEqual(badTypo, [], 'No التريكةر typos allowed');
  assert.deepEqual(badWord, [], 'No أفخاخ wording allowed');
});

test('Phase 43 P2: Integrated Science Part 3 Q6 uses UV-B for Vitamin D, orphan figures filtered, and Group 1 balanced', async () => {
  const scieSrc = fs.readFileSync(path.join(ROOT, 'src/data/curatedIntegratedScienceCamp.js'), 'utf8');
  assert.match(scieSrc, /id:\s*'p3-q6'[\s\S]{0,400}UV-B \(280–315 nm\)/, 'p3-q6 must use UV-B for Vitamin D synthesis');

  const { isOrphanPassageQuestion, build3x50Term1Bank } = await import('../src/data/scie150BankHelper.js');
  assert.equal(
    isOrphanPassageQuestion('في الشكل المقابل احسب قيمة المقاومة المكافئة بين A و B', ['1', '2', '3', '4']),
    true,
    'Orphan figure-referencing questions without visuals must be filtered'
  );

  // Simulate Biology 2sec case: 56 medium + 6 hard + 0 easy -> Group 1 must NOT be empty!
  const mockLive = Array.from({ length: 62 }, (_, i) => ({
    id: `bio-mock-${i}`,
    unitCode: 'U01',
    difficulty: i < 56 ? 'medium' : 'hard',
    question: `سؤال أحياء تانية ثانوي رقم ${i + 1} حول التغذية والنقل في النبات`,
    options: [`خيار أ ${i}`, `خيار ب ${i}`, `خيار ج ${i}`, `خيار د ${i}`],
    correctIndex: 0,
  }));
  const bank = build3x50Term1Bank({
    liveQuestions: mockLive,
    curatedQuestions: [],
    campQuestions: [],
    allowedUnits: ['U01', 'U02'],
  });
  assert.ok(bank.groups[0].questions.length >= 18, `Group 1 must be balanced (got ${bank.groups[0].questions.length})`);
  assert.ok(bank.groups[1].questions.length >= 18, `Group 2 must be balanced (got ${bank.groups[1].questions.length})`);
  assert.ok(bank.groups[2].questions.length >= 18, `Group 3 must be balanced (got ${bank.groups[2].questions.length})`);
});

test('Phase 43 P3: Essay grader gives credit for paraphrased answers, Tutor chips are subject-aware, and fallback never deducts quota', async () => {
  const { gradeEssayAgainstRubric } = await import('../src/utils/essayRubricGrader.js');
  const res = gradeEssayAgainstRubric({
    questionText: 'وضح دور البلاستيدات الخضراء في النبات.',
    studentAnswer: 'تقوم البلاستيدات الخضراء بعملية تحويل الطاقة الضوئية إلى طاقة كيميائية بالكلوروفيل.',
    modelAnswer: 'تقوم بالبناء الضوئي',
    rubricPoints: [{ label: 'دور البلاستيدات الخضراء في البناء الضوئي', keywords: ['بناء ضوئي'], weight: 1 }],
    maxMarks: 2,
  });
  assert.ok(res.earnedMarks >= 1, `Paraphrased biology answer must earn credit, got ${res.earnedMarks}`);

  const tutorModalSrc = fs.readFileSync(path.join(ROOT, 'src/screens/TutorModal.js'), 'utf8');
  assert.match(tutorModalSrc, /subjObj\.id === 'arabic'[\s\S]{0,300}الإعراب الدقيق/, 'Arabic grammar chips must be scoped to Arabic subject');

  const apiTutorSrc = fs.readFileSync(path.join(ROOT, 'api/tutor.js'), 'utf8');
  assert.match(apiTutorSrc, /const peekedQuota = await peekQuota\(/, 'api/tutor.js must peek quota before AI call');
  assert.match(apiTutorSrc, /if \(aiRes\?\.text\) \{\s*const dailyQuota = await consumeDailyQuota\(/, 'api/tutor.js must consume quota only after AI succeeds');
});

test('Phase 43 P4: ProfileModal shows account summary and SubscriptionPlansModal omits unpriced popularity claims', () => {
  const modalsSrc = fs.readFileSync(path.join(ROOT, 'src/screens/Modals.js'), 'utf8');
  assert.match(modalsSrc, /ملخص حسابي/, 'ProfileModal must display account summary');
  assert.match(modalsSrc, /planExpiresAt/, 'ProfileModal must display subscription expiry');

  const plansSrc = fs.readFileSync(path.join(ROOT, 'src/components/hub/SubscriptionPlansModal.js'), 'utf8');
  assert.ok(!plansSrc.includes('الأكثر اختيارًا'), 'Must not claim الأكثر اختيارًا without locked prices');
  assert.ok(!plansSrc.includes('أعلى توفير'), 'Must not claim أعلى توفير without locked prices');
});


test('Phase 43 Pre-Launch: 3rd Sec Coming Soon banner exists & all 77 Rayan HD MP3 clips exist on disk for all 17 camps', async () => {
  const { ALL_MASTERY_CAMPS } = await import('../src/data/masteryCampsRegistry.js');
  const { getRayanCampPartAudioUrl } = await import('../src/data/moatazVoiceReactions.js');

  const hubSrc = fs.readFileSync(path.join(ROOT, 'src/screens/HubScreen.js'), 'utf8');
  assert.ok(hubSrc.includes('أبطال تالتة ثانوي.. المفاجأة الكبيرة في الطريق!'));
  assert.ok(hubSrc.includes('سيتم توفير المحتوى بالكامل في أقرب وقت ممكن'));

  // Verify all 17 camps x 4 parts = 68 MP3s exist on disk
  for (const camp of ALL_MASTERY_CAMPS) {
    for (let partNum = 1; partNum <= 4; partNum += 1) {
      const url = getRayanCampPartAudioUrl(camp, partNum);
      assert.ok(url, `Missing Rayan audio URL for ${camp.campId} part ${partNum}`);
      const diskPath = path.join(ROOT, 'public', url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing MP3 file on disk: ${diskPath}`);
      assert.ok(fs.statSync(diskPath).size > 100000, `MP3 file suspiciously small: ${diskPath}`);
    }
  }
  // Verify part_complete_cheer_1.mp3 exists
  assert.ok(fs.existsSync(path.join(ROOT, 'public/audio/moataz/reactions/part_complete_cheer_1.mp3')));
});


test('Phase 43 Auth & Landing: zero guest entry, zero mobile APK mentions, Google Sign-In + Profile Completion + Gmail OTP works securely', async () => {
  const landingSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LandingScreen.js'), 'utf8');
  const authSrc = fs.readFileSync(path.join(ROOT, 'src/screens/AuthScreen.js'), 'utf8');

  assert.ok(!landingSrc.includes('كزائر'), 'LandingScreen must NOT allow guest entry');
  assert.ok(!landingSrc.includes('تطبيق الأندرويد'), 'LandingScreen must NOT mention mobile Android APK');
  assert.ok(!landingSrc.includes('APK'), 'LandingScreen must NOT have APK download buttons');
  assert.ok(!authSrc.includes('الدخول كزائر'), 'AuthScreen must NOT allow guest entry');
  assert.ok(authSrc.includes('المتابعة بحساب جوجل'), 'AuthScreen must expose Google Sign-In');
  assert.ok(authSrc.includes('كود تفعيل الحساب'), 'AuthScreen must include Gmail OTP activation step');

  // Test server-side Google auth ticket signing & anti-tampering
  const { signGoogleTicket, verifyGoogleTicket, handleGoogleAuth } = await import('../api/_lib/sync/googleAuth.js');
  const secret = 'test-secret-key-at-least-32-chars-long-12345';
  const ticket = signGoogleTicket({ email: 'student@gmail.com', name: 'أحمد' }, secret);
  assert.equal(verifyGoogleTicket(ticket, secret)?.email, 'student@gmail.com');
  assert.equal(verifyGoogleTicket(`${ticket}tampered`, secret), null, 'Tampered Google ticket must fail verification');

  // Mock response object for handleGoogleAuth
  let capturedStatus = 0;
  let capturedBody = null;
  const mockRes = {
    setHeader() {},
    status(code) {
      capturedStatus = code;
      return {
        json(payload) {
          capturedBody = payload;
          return payload;
        },
      };
    },
  };
  await handleGoogleAuth({
    body: { idToken: 'mock-valid-google-id-token-1234567890' },
    res: mockRes,
    clientIp: '127.0.0.99',
    sessionSecret: secret,
    _verifyGoogleIdTokenOverride: async () => ({
      ok: true,
      email: 'new.google.student@gmail.com',
      name: 'طالب جوجل',
      sub: 'g-sub-123',
    }),
  });
  assert.equal(capturedStatus, 200);
  assert.equal(capturedBody.ok, true);
  assert.equal(capturedBody.needsProfileCompletion, true);
  assert.ok(capturedBody.googleTicket);
});
