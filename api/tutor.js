// AI Weekly Lesson Tutor API — thin Vercel serverless router (Phase 3 Clean Architecture).
// Delegates business logic to underscore-prefixed modules in api/_lib/tutor/ (single serverless function).

const { applyCors } = require('./_lib/cors');
const { consumeRateLimit, peekQuota, consumeDailyQuota, getClientIp } = require('./_lib/rateLimit');
const { verifyOwnerRequest, verifySessionRequest } = require('./_lib/authGuard');
const { cacheGet, cacheSet, cacheDel, DEFAULT_MAX_BYTES } = require('./_lib/cache');
const { containsPii, scrubPii } = require('./_lib/piiScrubber');
const { recordUsageMetric } = require('./_lib/usageTracker');

const {
  RATE_WINDOW_SEC,
  RATE_MAX,
  QA_CACHE_TTL_SEC,
  LESSON_SCHEMA_VERSION,
  DAILY_CHAT_LIMIT,
  OFF_TOPIC_RE,
  normalizeArabicQuestion,
  buildQaKey,
  checkDailyChatQuota,
  getSubjectPlaybook,
  buildLessonKey,
  sanitizeSegments,
  detectOutOfScopeSubject,
} = require('./_lib/tutor/constants');
const {
  fetchCachedLessonFromSupabase,
  saveCanonicalLessonToSupabase,
  listLessonsFromSupabase,
  deleteLessonFromSupabase,
  findCachedQaInSupabase,
  incrementQaAskCount,
  saveQaToSupabase,
  listForumQaFromSupabase,
  fetchLessonRagContext,
  lessonCacheKey,
  qaCacheKey,
  setLessonCache,
} = require('./_lib/tutor/storage');
const { buildPilotSegments, buildPilotUnitReview, buildPilotReply } = require('./_lib/tutor/pilots');
const { normalizeTutorMode } = require('./_lib/tutor/personas');
const {
  generateMasterLessonWithGemini,
  generateUnitReviewWithGemini,
  callGeminiTutor,
} = require('./_lib/tutor/gemini');
const { gradeEssayWithGemini } = require('./_lib/tutor/essayGrader');

async function handler(req, res) {
  if (!applyCors(req, res, { methods: 'POST, OPTIONS', headers: 'Content-Type, Authorization' })) {
    return;
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const mode = String(body.mode || 'lesson_intro');

    // ==================== ADMIN CONTENT STUDIO (OWNER ONLY) ====================
    if (mode === 'admin_list' || mode === 'admin_save' || mode === 'admin_delete') {
      const owner = verifyOwnerRequest(req);
      if (!owner) {
        return res.status(403).json({ ok: false, error: 'غير مصرح — هذه الصلاحية للإدارة فقط.' });
      }

      if (mode === 'admin_list') {
        const lessons = await listLessonsFromSupabase(body.limit || 60);
        return res.status(200).json({ ok: true, lessons });
      }

      if (mode === 'admin_delete') {
        const keyToDelete = String(body.lessonKey || '').trim();
        if (!keyToDelete) return res.status(400).json({ ok: false, error: 'مفتاح الدرس مطلوب.' });
        await cacheDel(lessonCacheKey(keyToDelete));
        const deleted = await deleteLessonFromSupabase(keyToDelete);
        return res.status(200).json({ ok: deleted, lessonKey: keyToDelete });
      }

      if (mode === 'admin_save') {
        const keyToSave = String(body.lessonKey || '').trim();
        const validSegments = sanitizeSegments(body.segments);
        if (!keyToSave || !validSegments) {
          return res.status(400).json({ ok: false, error: 'بيانات الدرس غير مكتملة (مطلوب 3 فقرات على الأقل).' });
        }
        const saved = await saveCanonicalLessonToSupabase({
          lessonKey: keyToSave,
          gradeId: body.gradeId || 'general',
          subjectId: body.subjectId || 'subject',
          unitTitle: body.unitTitle || '',
          lessonTitle: body.lessonTitle || keyToSave,
          engine: 'admin-curated-v3',
          segments: validSegments,
        });
        await setLessonCache(keyToSave, {
          version: LESSON_SCHEMA_VERSION,
          engine: 'admin-curated-v3',
          segments: validSegments,
        });
        return res.status(200).json({ ok: saved, lessonKey: keyToSave, segments: validSegments });
      }
    }

    const ip = getClientIp(req);
    const session = verifySessionRequest(req);
    const tutorRlKey = session?.id ? `shantat:tutor:u:${session.id}` : `shantat:tutor:ip:${ip}`;
    const tutorRl = await consumeRateLimit(tutorRlKey, { windowSec: RATE_WINDOW_SEC, max: RATE_MAX });
    if (!tutorRl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'وصلت للحد الأقصى المؤقت للرسائل — خُد استراحة قصيرة وكمل بعد دقائق.',
      });
    }

    const gradeId = String(body.gradeId || '').slice(0, 60);
    const subjectId = String(body.subjectId || '').slice(0, 60);
    const subjectName = String(body.subjectName || 'المادة').slice(0, 60);
    const gradeName = String(body.gradeName || 'الثانوية العامة').slice(0, 60);
    const unitTitle = String(body.unitTitle || '').slice(0, 80);
    const lessonTitle = String(body.lessonTitle || 'الدرس الأول').slice(0, 80);
    const lessonFacts = Array.isArray(body.lessonFacts) ? body.lessonFacts.slice(0, 6) : [];
    const tutorMode = normalizeTutorMode(body.tutorMode);

    // ==================== CANONICAL FULL LESSON OR MONTHLY UNIT REVIEW ====================
    if (mode === 'lesson_intro' || mode === 'unit_review') {
      const isReview = mode === 'unit_review';
      const styleVariant = body.styleVariant === 'simple' ? 'simple' : 'standard';
      const lessonKey = buildLessonKey({
        gradeId,
        subjectId,
        gradeName,
        subjectName,
        lessonTitle: isReview ? unitTitle || lessonTitle : lessonTitle,
        prefix: isReview ? 'review' : styleVariant === 'simple' ? 'simple' : '',
        tutorMode,
      });

      const cachedLesson = await cacheGet(lessonCacheKey(lessonKey));
      if (cachedLesson && cachedLesson.version === LESSON_SCHEMA_VERSION) {
        recordUsageMetric('ai_cache_hits').catch(() => {});
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'redis',
          tutorMode,
          lessonKey,
          engine: cachedLesson.engine,
          segments: cachedLesson.segments,
        });
      }

      let dbRow = await fetchCachedLessonFromSupabase(lessonKey);
      // Reuse canonical curated base lesson across speaker modes (fun/strict/simple) to preserve 100% accuracy & 0 AI cost
      if (!dbRow?.segments && !isReview && (tutorMode !== 'calm' || styleVariant === 'simple')) {
        const baseKey = buildLessonKey({
          gradeId,
          subjectId,
          gradeName,
          subjectName,
          lessonTitle,
          prefix: '',
          tutorMode: 'calm',
        });
        dbRow = await fetchCachedLessonFromSupabase(baseKey);
      }
      // For Term 1 / Unit Reviews, reuse canonical subject master review across speaker modes & 1bac->1sec
      if (!dbRow?.segments && isReview) {
        const reviewGrades = gradeId === '1bac' ? ['1bac', '1sec'] : [gradeId];
        for (const rg of reviewGrades) {
          const masterRevKey = buildLessonKey({
            gradeId: rg,
            subjectId,
            gradeName,
            subjectName,
            lessonTitle: 'term1_master',
            prefix: 'review',
            tutorMode: 'calm',
          });
          dbRow = await fetchCachedLessonFromSupabase(masterRevKey);
          if (dbRow?.segments) break;
        }
      }
      if (dbRow?.segments) {
        const payload = {
          version: LESSON_SCHEMA_VERSION,
          engine: dbRow.engine || 'supabase-canonical-v3',
          segments: dbRow.segments,
        };
        await setLessonCache(lessonKey, payload);
        recordUsageMetric('ai_cache_hits').catch(() => {});
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'supabase',
          tutorMode,
          lessonKey,
          engine: payload.engine,
          segments: payload.segments,
        });
      }

      const lessonSlug = String(body.lessonSlug || '').trim().slice(0, 120);
      const ragContext = await fetchLessonRagContext({ lessonSlug, lessonTitle, subjectId });

      const generated = isReview
        ? await generateUnitReviewWithGemini({ gradeName, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts, tutorMode })
        : await generateMasterLessonWithGemini({ gradeId, gradeName, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts, ragContext, styleVariant, tutorMode });

      if (generated?.segments) {
        recordUsageMetric('ai_calls').catch(() => {});
        const engineTag = `${generated.model}-${isReview ? 'review' : 'master'}-v3`;
        await setLessonCache(lessonKey, { version: LESSON_SCHEMA_VERSION, engine: engineTag, segments: generated.segments });
        await saveCanonicalLessonToSupabase({
          lessonKey,
          gradeId: gradeId || gradeName,
          subjectId: subjectId || subjectName,
          unitTitle,
          lessonTitle: isReview ? `مراجعة شهرية: ${unitTitle || lessonTitle}` : lessonTitle,
          engine: engineTag,
          segments: generated.segments,
        });
        return res.status(200).json({
          ok: true,
          canonical: true,
          version: LESSON_SCHEMA_VERSION,
          cached: 'generated_and_saved',
          tutorMode,
          lessonKey,
          engine: engineTag,
          segments: generated.segments,
        });
      }

      const segments = isReview
        ? buildPilotUnitReview({ subjectName, unitTitle, lessonTitle, lessonFacts, tutorMode })
        : buildPilotSegments({ gradeId, subjectId, subjectName, unitTitle, lessonTitle, lessonFacts, tutorMode });

      return res.status(200).json({
        ok: true,
        canonical: false,
        version: LESSON_SCHEMA_VERSION,
        cached: 'pilot',
        tutorMode,
        lessonKey,
        engine: 'curriculum-pilot',
        aiStatus: generated?.status || 'fallback',
        segments,
      });
    }

    // ==================== PUBLIC FORUM & LESSON Q&A BANK LIST ====================
    if (mode === 'qa_list') {
      const items = await listForumQaFromSupabase({
        gradeId,
        subjectId,
        lessonTitle: body.lessonTitle ? lessonTitle : '',
        limit: body.limit || 10,
      });
      return res.status(200).json({ ok: true, items });
    }

    // ==================== HYBRID ESSAY RUBRIC GRADING ====================
    if (mode === 'grade_essay') {
      const questionText = String(body.questionText || '').trim();
      const studentAnswer = String(body.studentAnswer || '').trim();
      const modelAnswer = String(body.modelAnswer || '').trim();
      if (!questionText || !modelAnswer) {
        return res.status(400).json({ ok: false, error: 'نص السؤال المقالي ونموذج الإجابة مطلوبان للتصحيح.' });
      }
      const grading = await gradeEssayWithGemini({
        subjectName,
        gradeName,
        questionText,
        studentAnswer,
        modelAnswer,
        rubricPoints: Array.isArray(body.rubricPoints) ? body.rubricPoints : [],
        maxMarks: Number(body.maxMarks) || 2,
      });
      return res.status(200).json({ ok: true, grading });
    }

    // ==================== INTERACTIVE Q&A CHAT (TEXT, VOICE TRANSCRIPT & IMAGE QUESTION) ====================
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim() : '';
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const imageMimeType = allowedMimes.has(String(body.imageMimeType || '').toLowerCase())
      ? String(body.imageMimeType).toLowerCase()
      : 'image/jpeg';
    const hasImage = rawImage.length > 100 && rawImage.length <= 2_100_000;

    const message = String(body.message || '').trim() || (hasImage ? 'اشرحلي حل السؤال الموجود في الصورة خطوة بخطوة واذكر الإجابة الصحيحة.' : '');
    if (!message && !hasImage) {
      return res.status(400).json({ ok: false, error: 'اكتب سؤالك أو سجّله بالصوت أو صوّر السؤال أولاً.' });
    }

    if (OFF_TOPIC_RE.test(message)) {
      return res.status(200).json({
        ok: true,
        engine: 'safety-guard',
        reply: `أنا معلمك الذكي لمادة ${subjectName}، ودوري أساعدك تفهم درس «${lessonTitle}» وتحل أسئلته فقط.`,
        boardHighlight: lessonTitle,
      });
    }

    // Strict Lesson & Subject Scope Lock (0 token cost when student asks about a different subject)
    const crossScope = detectOutOfScopeSubject({ subjectId, lessonTitle, message });
    if (crossScope) {
      return res.status(200).json({
        ok: true,
        engine: 'scope-lock',
        outOfScope: true,
        matchedSubject: crossScope.matchedSubject,
        reply: `سؤالك عن «${crossScope.matchedKeyword}» خارج نطاق درسنا الحالي «${lessonTitle}» في مادة ${subjectName}. خلّينا نركّز ونقفّل الدرس ده الأول، ولو تحب تشرح درسًا آخر اختَر المادة/الدرس من القائمة بالأعلى بضغطة واحدة!`,
        boardHighlight: lessonTitle,
      });
    }

    // Never trust client-supplied body.userId for quota enforcement.
    const actorKey = session?.id || ip;
    const quotaDay = new Date().toISOString().slice(0, 10);
    const dailyQuotaKey = `shantat:daily_chat:${quotaDay}:${String(actorKey).slice(0, 80)}`;
    const normalizedQ = normalizeArabicQuestion(message);
    const qaKey = buildQaKey({ gradeId, subjectId, gradeName, subjectName, question: message });

    // L1 & L2 Shared Scientific Q&A Bank lookup for text/voice questions (0 AI cost & DOES NOT deduct quota!)
    if (!hasImage && normalizedQ.length >= 4 && !containsPii(message)) {
      const cachedQa = await cacheGet(qaCacheKey(qaKey));
      if (cachedQa?.answer_text) {
        recordUsageMetric('ai_cache_hits').catch(() => {});
        return res.status(200).json({
          ok: true,
          qaCached: true,
          engine: 'qa-bank-cache',
          dailyQuota: await peekQuota(dailyQuotaKey, DAILY_CHAT_LIMIT),
          reply: cachedQa.answer_text,
          boardHighlight: lessonTitle,
        });
      }

      const dbQa = await findCachedQaInSupabase({
        qaKey,
        gradeId: gradeId || gradeName,
        subjectId: subjectId || subjectName,
        lessonTitle,
        normalizedQ,
      });
      if (dbQa?.answer_text) {
        await cacheSet(qaCacheKey(qaKey), dbQa, { ttlSec: QA_CACHE_TTL_SEC, maxBytes: DEFAULT_MAX_BYTES });
        incrementQaAskCount(dbQa);
        recordUsageMetric('ai_cache_hits').catch(() => {});
        return res.status(200).json({
          ok: true,
          qaCached: true,
          engine: 'qa-bank-supabase',
          dailyQuota: await peekQuota(dailyQuotaKey, DAILY_CHAT_LIMIT),
          reply: dbQa.answer_text,
          boardHighlight: lessonTitle,
        });
      }
    }

    const peekedQuota = await peekQuota(dailyQuotaKey, DAILY_CHAT_LIMIT);

    if (!peekedQuota.allowed || peekedQuota.remaining <= 0) {
      const pilot = buildPilotReply({ message, lessonTitle, subjectName, lessonFacts, tutorMode });
      return res.status(200).json({
        ok: true,
        engine: 'daily-quota-pilot',
        quotaExhausted: true,
        tutorMode,
        dailyQuota: peekedQuota,
        reply: `استفدت بـ ${DAILY_CHAT_LIMIT} سؤالًا مباشرًا اليوم يا بطل 🌟 تتجدد حصتك تلقائيًا غدًا! وإليك مساعدة سريعة من مرجع الدرس: ${pilot.reply}`,
        boardHighlight: pilot.boardHighlight,
      });
    }

    const ragContext = await fetchLessonRagContext({
      lessonSlug: String(body.lessonSlug || '').trim().slice(0, 120),
      lessonTitle,
      subjectId,
    });

    const aiRes = await callGeminiTutor({
      gradeId,
      gradeName,
      subjectId,
      subjectName,
      lessonTitle,
      message,
      history: body.history,
      lessonFacts,
      ragContext,
      imageBase64: hasImage ? rawImage : '',
      imageMimeType,
      tutorMode,
    });

    if (aiRes?.text) {
      const dailyQuota = await consumeDailyQuota(actorKey, DAILY_CHAT_LIMIT);
      recordUsageMetric('ai_calls').catch(() => {});
      // Persist scrubbed text/voice Q&A permanently in cache/Supabase (NEVER store student images for minors' privacy!)
      if (!hasImage && normalizedQ.length >= 4) {
        const qScrub = scrubPii(message);
        const aScrub = scrubPii(aiRes.text);
        if (qScrub.canPublishToForum && aScrub.canPublishToForum) {
          await cacheSet(
            qaCacheKey(qaKey),
            { question_text: qScrub.text, answer_text: aScrub.text },
            { ttlSec: QA_CACHE_TTL_SEC, maxBytes: DEFAULT_MAX_BYTES }
          );
        }
        await saveQaToSupabase({
          qaKey,
          gradeId: gradeId || gradeName,
          subjectId: subjectId || subjectName,
          lessonTitle,
          questionText: qScrub.text,
          answerText: aScrub.text,
          engine: aiRes.model || 'gemini-verified',
        });
      }

      return res.status(200).json({
        ok: true,
        qaSaved: true,
        tutorMode,
        engine: aiRes.model || 'gemini-flash',
        dailyQuota,
        reply: aiRes.text,
        boardHighlight: lessonTitle,
      });
    }

    // Fallback when AI is unavailable: DO NOT deduct student's daily quota!
    const pilot = buildPilotReply({ message, lessonTitle, subjectName, lessonFacts, tutorMode });
    return res.status(200).json({
      ok: true,
      engine: 'curriculum-pilot',
      tutorMode,
      dailyQuota: peekedQuota,
      aiStatus: aiRes?.status || 'fallback',
      reply: pilot.reply,
      boardHighlight: pilot.boardHighlight,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'حدث خطأ مؤقت في المعلم الذكي.' });
  }
}

module.exports = handler;
module.exports.buildPilotSegments = buildPilotSegments;
module.exports.buildPilotUnitReview = buildPilotUnitReview;
module.exports.buildPilotReply = buildPilotReply;
module.exports.buildLessonKey = buildLessonKey;
module.exports.getSubjectPlaybook = getSubjectPlaybook;
module.exports.checkDailyChatQuota = checkDailyChatQuota;
module.exports.DAILY_CHAT_LIMIT = DAILY_CHAT_LIMIT;
module.exports.normalizeArabicQuestion = normalizeArabicQuestion;
module.exports.buildQaKey = buildQaKey;
