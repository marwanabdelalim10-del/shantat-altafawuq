#!/usr/bin/env node
// Stage D CLI: Pre-seed canonical AI lessons across calm/fun/strict modes into Supabase + Redis.
// Usage:
//   node scripts/seed-lessons.js --input scripts/curriculum-inbox --dry-run
//   node scripts/seed-lessons.js --input scripts/curriculum-inbox/physics.json --modes calm,fun,strict

const fs = require('node:fs');
const path = require('node:path');
const {
  loadLocalEnvSafe,
  parseSeedInputFile,
  buildSeedJobList,
  validateSeedQuestionBank,
} = require('./lib/seedHelpers');
const { LESSON_SCHEMA_VERSION, sanitizeSegments } = require('../api/_lib/tutor/constants');
const { generateMasterLessonWithGemini } = require('../api/_lib/tutor/gemini');
const { buildPilotSegments } = require('../api/_lib/tutor/pilots');
const {
  fetchCachedLessonFromSupabase,
  saveCanonicalLessonToSupabase,
  setLessonCache,
} = require('../api/_lib/tutor/storage');

function parseArgs(argv = []) {
  const opts = {
    input: path.join(process.cwd(), 'scripts', 'curriculum-inbox'),
    modes: ['calm', 'fun', 'strict'],
    dryRun: false,
    skipExisting: true,
    usePilot: false,
    delayMs: 600,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.skipExisting = false;
    else if (arg === '--skip-existing') opts.skipExisting = true;
    else if (arg === '--use-pilot') opts.usePilot = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = path.resolve(argv[++i]);
    else if (arg === '--modes' && argv[i + 1]) {
      opts.modes = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg === '--delay-ms' && argv[i + 1]) {
      opts.delayMs = Math.max(0, Number(argv[++i]) || 0);
    }
  }
  return opts;
}

function collectInputFiles(targetPath) {
  if (!fs.existsSync(targetPath)) return [];
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  return fs
    .readdirSync(targetPath, { withFileTypes: true })
    .filter((d) => {
      if (!d.isFile()) return false;
      const lower = d.name.toLowerCase();
      if (lower === 'readme.md') return false;
      return lower.endsWith('.json') || lower.endsWith('.md') || lower.endsWith('.markdown');
    })
    .map((d) => path.join(targetPath, d.name))
    .sort();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  loadLocalEnvSafe();
  const opts = parseArgs(process.argv.slice(2));
  const files = collectInputFiles(opts.input);

  if (files.length === 0) {
    console.log(`No curriculum files (.json/.md) found at: ${opts.input}`);
    process.exit(0);
  }

  const allLessons = [];
  const allQuestions = [];
  for (const file of files) {
    const parsed = parseSeedInputFile(file);
    allLessons.push(...parsed.lessons);
    allQuestions.push(...parsed.questions);
  }

  const jobs = buildSeedJobList({ lessons: allLessons, modes: opts.modes });
  const qCheck = validateSeedQuestionBank(allQuestions);

  console.log('=== Shantat Al-Tafawuq Lesson Pre-Seeder ===');
  console.log(`Files scanned: ${files.length}`);
  console.log(`Lessons found: ${allLessons.length}`);
  console.log(`Seed jobs (lessons x modes): ${jobs.length}`);
  console.log(`Questions validated: ${qCheck.valid.length} valid, ${qCheck.errors.length} invalid`);
  if (qCheck.errors.length > 0) {
    console.log('Question errors (first 5):');
    qCheck.errors.slice(0, 5).forEach((e) => console.log(`  - ${e}`));
  }

  if (opts.dryRun) {
    console.log('Dry-run mode active — no API/DB calls executed.');
    jobs.slice(0, 6).forEach((j) => console.log(`  [JOB] ${j.lessonKey}`));
    process.exit(0);
  }

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment/.env.local.');
    process.exit(1);
  }

  let seeded = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    if (opts.skipExisting) {
      const existing = await fetchCachedLessonFromSupabase(job.lessonKey);
      if (existing?.segments) {
        skipped += 1;
        console.log(`[SKIPPED] ${job.lessonKey}`);
        continue;
      }
    }

    let segments = null;
    let engine = 'curriculum-pilot';
    if (!opts.usePilot) {
      const gen = await generateMasterLessonWithGemini({
        gradeId: job.gradeId,
        gradeName: job.gradeName,
        subjectId: job.subjectId,
        subjectName: job.subjectName,
        unitTitle: job.unitTitle,
        lessonTitle: job.lessonTitle,
        lessonFacts: job.lessonFacts,
        tutorMode: job.tutorMode,
      });
      if (gen?.segments) {
        segments = gen.segments;
        engine = `${gen.model}-seeded-v3`;
      }
    }

    if (!segments) {
      segments = sanitizeSegments(
        buildPilotSegments({
          gradeId: job.gradeId,
          subjectId: job.subjectId,
          subjectName: job.subjectName,
          unitTitle: job.unitTitle,
          lessonTitle: job.lessonTitle,
          lessonFacts: job.lessonFacts,
          tutorMode: job.tutorMode,
        })
      );
      engine = 'pilot-seeded-v3';
    }

    if (!segments) {
      failed += 1;
      console.log(`[FAILED]  ${job.lessonKey} (invalid segments)`);
      continue;
    }

    const ok = await saveCanonicalLessonToSupabase({
      lessonKey: job.lessonKey,
      gradeId: job.gradeId,
      subjectId: job.subjectId,
      unitTitle: job.unitTitle,
      lessonTitle: job.lessonTitle,
      engine,
      segments,
    });
    if (ok) {
      await setLessonCache(job.lessonKey, { version: LESSON_SCHEMA_VERSION, engine, segments });
      seeded += 1;
      console.log(`[SEEDED]  ${job.lessonKey} (${engine})`);
    } else {
      failed += 1;
      console.log(`[FAILED]  ${job.lessonKey} (supabase write failed)`);
    }

    if (opts.delayMs > 0 && i + 1 < jobs.length) {
      await sleep(opts.delayMs);
    }
  }

  console.log(`Done — Seeded: ${seeded}, Skipped: ${skipped}, Failed: ${failed}`);
}

run().catch(() => {
  console.error('Unexpected error running lesson seeder.');
  process.exit(1);
});
