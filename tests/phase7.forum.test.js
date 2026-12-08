const test = require('node:test');
const assert = require('node:assert/strict');

const { FEATURE_FLAGS } = require('../src/config/featureFlags.js');
const {
  screenForumContent,
  validateForumImage,
  createForumPost,
  createForumAnswer,
  reportForumItem,
  convertAnswerToPracticeQuestion,
} = require('../src/services/communityForum.js');

const student = { id: 's1', nickname: 'بطل_النحو', role: 'student' };
const newTeacher = { id: 't1', nickname: 'أ. طارق', role: 'teacher', teacherVerified: false };
const verifiedTeacher = { id: 't2', nickname: 'أ. هدى', role: 'teacher', teacherVerified: true };

test('Community forum stays OFF by default via FEATURE_FLAGS', () => {
  assert.equal(FEATURE_FLAGS.COMMUNITY_FORUM, false);
  const res = createForumPost({ author: student, grade: '3sec', subject: 'physics', body: 'سؤال في قانون أوم للدائرة المغلقة' });
  assert.equal(res.ok, false);
});

test('Content filter blocks phones (EN/AR), emails, social handles, and private-lesson ads', () => {
  assert.equal(screenForumContent('تواصل معايا على 01012345678 للشرح').allowed, false);
  assert.equal(screenForumContent('رقمي ٠١٠١٢٣٤٥٦٧٨').allowed, false);
  assert.equal(screenForumContent('ابعتلي على test@gmail.com').allowed, false);
  assert.equal(screenForumContent('تابعني على @myhandle أو wa.me/2010').allowed, false);
  assert.equal(screenForumContent('دروس خصوصية للثانوية العامة احجز الآن').allowed, false);
  assert.equal(screenForumContent('ليه التيار بيتقسم في التوصيل على التوازي؟').allowed, true);
});

test('Image validation enforces 2MB size limit, MIME whitelist, and requires moderation approval', () => {
  assert.equal(validateForumImage({ mimeType: 'image/gif', sizeBytes: 1000 }).ok, false);
  assert.equal(validateForumImage({ mimeType: 'image/png', sizeBytes: 5 * 1024 * 1024 }).ok, false);
  assert.equal(validateForumImage({ mimeType: 'image/jpeg', sizeBytes: 500000 }).ok, true);

  const created = createForumPost({
    author: student,
    grade: '3sec',
    subject: 'physics',
    body: 'ممكن شرح المسألة دي في الفصل الأول؟',
    imageMeta: { mimeType: 'image/png', sizeBytes: 120000, url: 'https://example.com/q.png' },
    bypassFlagForTest: true,
  });
  assert.equal(created.ok, true);
  assert.equal(created.post.imageApproved, false);
});

test('Trust levels: unverified teacher answer is pending; verified teacher auto-publishes', () => {
  const { post } = createForumPost({
    author: student,
    grade: '3sec',
    subject: 'physics',
    body: 'ما الفرق بين القوة الدافعة وفرق الجهد؟',
    bypassFlagForTest: true,
  });

  const a1 = createForumAnswer({ post, author: newTeacher, body: 'القوة الدافعة هي الشغل الكلي داخل وخارج المصدر.', bypassFlagForTest: true });
  assert.equal(a1.answer.status, 'pending');

  const a2 = createForumAnswer({ post, author: verifiedTeacher, body: 'القوة الدافعة الكهربائية تقاس عند فتح الدائرة.', bypassFlagForTest: true });
  assert.equal(a2.answer.status, 'visible');
  assert.equal(a2.answer.authorVerifiedTeacher, true);

  const pq = convertAnswerToPracticeQuestion(post, a2.answer);
  assert.equal(pq.hint, a2.answer.body);
  assert.equal(pq.moderationStatus, 'pending');
});

test('Auto-hide triggers after 3 distinct reports', () => {
  let { post } = createForumPost({
    author: student,
    grade: '2sec',
    subject: 'arabic',
    body: 'ما إعراب كلمة العلم في هذه الجملة؟',
    bypassFlagForTest: true,
  });

  post = reportForumItem(post, 'u1');
  post = reportForumItem(post, 'u1'); // duplicate reporter ignored
  assert.equal(post.reportCount, 1);
  assert.equal(post.status, 'visible');

  post = reportForumItem(post, 'u2');
  assert.equal(post.status, 'visible');

  post = reportForumItem(post, 'u3');
  assert.equal(post.reportCount, 3);
  assert.equal(post.status, 'hidden');
  assert.equal(post.autoHidden, true);
});
