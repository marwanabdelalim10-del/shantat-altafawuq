#!/usr/bin/env node
// Flexible Persona-Aware Azure Neural TTS Batch Generator for Shantat Al-Tafawuq Review Camps
// Subject start: العلوم المتكاملة / علوم الحياة — الصف الأول الثانوي (term1 2027)
//
// Usage:
//   Dry run (zero cost, prints exact char counts & F0 free-tier coverage):
//     node scripts/generate_camp_audio.mjs --subject=integrated_science --mode=all --dry-run
//
//   Live Azure generation (requires AZURE_SPEECH_KEY & AZURE_SPEECH_REGION env vars):
//     node scripts/generate_camp_audio.mjs --subject=integrated_science --mode=calm --voice=shakir
//
// Outputs:
//   public/audio/<subjectId>/<mode>/<id>.mp3  (24kHz 48kbps mono MP3 — identical to live /api/tts!)
//   public/audio/<subjectId>/manifest.json    (maps hash(voice|mode|text) -> static URL)

import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTEGRATED_SCIENCE_TERM1_CAMP } from '../src/data/curatedIntegratedScienceCamp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {
    subject: 'integrated_science',
    mode: 'all', // calm | fun | strict | all
    voice: 'shakir', // shakir | salma
    dryRun: false,
    limit: 0,
  };
  for (const raw of argv.slice(2)) {
    if (raw === '--dry-run') out.dryRun = true;
    else if (raw.startsWith('--subject=')) out.subject = raw.split('=')[1].trim();
    else if (raw.startsWith('--mode=')) out.mode = raw.split('=')[1].trim();
    else if (raw.startsWith('--voice=')) out.voice = raw.split('=')[1].trim();
    else if (raw.startsWith('--limit=')) out.limit = Number(raw.split('=')[1]) || 0;
  }
  return out;
}

// Reuses the exact scientific pronunciation rules from src/services/tutorVoice.js
function loadSpeechNormalizer() {
  const src = fs.readFileSync(path.join(ROOT, 'src/services/tutorVoice.js'), 'utf8');
  const match = src.match(/export function normalizeArabicMathSpeech[\s\S]*?\n\}/);
  if (!match) return (s) => String(s || '').trim();
  return new Function(`${match[0].replace(/^export\s+/, '')}; return normalizeArabicMathSpeech;`)();
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Identical prosody profiles as api/tts.js so recorded & live voices match 100%
const PERSONA_PROSODY = {
  calm: { rateStr: '-4%', pitchStr: '0%', volumeStr: '0%' },
  fun: { rateStr: '+8%', pitchStr: '+6%', volumeStr: '+4%' },
  strict: { rateStr: '+4%', pitchStr: '-5%', volumeStr: '+10%' },
};

// Persona-aware intros, reactions & 0ms Push-to-Talk filler bridges
const PERSONA_BRIDGES = {
  calm: [
    { id: 'bridge-calm-1', text: 'سؤال ممتاز، ثانية واحدة وأوضحلك الفكرة ببساطة.' },
    { id: 'bridge-calm-2', text: 'تمام، خليني أراجع معاك النقطة دي بهدوء.' },
    { id: 'bridge-calm-3', text: 'حاضر، هاشرحهالك خطوة بخطوة حالا.' },
  ],
  fun: [
    { id: 'bridge-fun-1', text: 'الله عليك! سؤال جامد، ثانية وهقولك سرّه!' },
    { id: 'bridge-fun-2', text: 'أيوة بقى! تعال نفكك السؤال ده في ثانية!' },
    { id: 'bridge-fun-3', text: 'عاش إنك سألت! ركّز معايا في الإجابة الحلوة دي!' },
  ],
  strict: [
    { id: 'bridge-strict-1', text: 'سؤال مهم. ركّز معايا كويس وأنا بشرحلك الإجابة.' },
    { id: 'bridge-strict-2', text: 'اسمعني بدقة. النقطة دي بتتكرر في الامتحان.' },
    { id: 'bridge-strict-3', text: 'تمام، خُد الإجابة القاطعة وما تنسهاش تاني.' },
  ],
};

// Persona-aware reaction wrapper for lesson beats (keeps science 100% intact, adapts delivery!)
function adaptLineToPersona(text, mode) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (mode === 'fun') {
    return `${clean}`;
  }
  if (mode === 'strict') {
    return `${clean}`;
  }
  return clean;
}

function clampForTts(text, maxLen = 480) {
  const s = String(text || '').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const idx = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('،'), cut.lastIndexOf(' '));
  return (idx > 200 ? cut.slice(0, idx) : cut).trim();
}

function buildSsml({ text, voice, mode }) {
  const voiceName = voice === 'salma' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
  const p = PERSONA_PROSODY[mode] || PERSONA_PROSODY.calm;
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='ar-EG'><voice name='${voiceName}'><prosody rate='${p.rateStr}' pitch='${p.pitchStr}' volume='${p.volumeStr}'>${escapeXml(text)}</prosody></voice></speak>`;
}

function collectCampClips(camp, modes, normalize) {
  const clips = [];
  for (const mode of modes) {
    // 1. 0ms Push-to-Talk filler bridges
    for (const br of PERSONA_BRIDGES[mode] || []) {
      const spoken = clampForTts(normalize(br.text));
      clips.push({ id: br.id, mode, kind: 'bridge', text: spoken });
    }

    // 2. Lesson modules: opening text, core board explanations, thinking guide, worked examples
    for (const part of camp.parts || []) {
      for (const les of part.lessons || []) {
        if (les.openingText?.body) {
          clips.push({
            id: `${les.id}-opening`,
            mode,
            kind: 'opening',
            text: clampForTts(normalize(adaptLineToPersona(les.openingText.body, mode))),
          });
        }
        (les.segments || []).forEach((seg, sIdx) => {
          if (seg.speechText) {
            clips.push({
              id: `${les.id}-s${sIdx + 1}-speech`,
              mode,
              kind: 'segment',
              text: clampForTts(normalize(adaptLineToPersona(seg.speechText, mode))),
            });
          }
          if (seg.smartInsight) {
            clips.push({
              id: `${les.id}-s${sIdx + 1}-insight`,
              mode,
              kind: 'insight',
              text: clampForTts(normalize(adaptLineToPersona(seg.smartInsight, mode))),
            });
          }
        });
        if (les.examThinkingGuide?.goldenRule) {
          const guideTxt = `${les.examThinkingGuide.title}. القاعدة الذهبية: ${les.examThinkingGuide.goldenRule}`;
          clips.push({
            id: `${les.id}-thinking`,
            mode,
            kind: 'thinking',
            text: clampForTts(normalize(adaptLineToPersona(guideTxt, mode))),
          });
        }
        if (les.mcqDrill?.workedExample?.clue) {
          const w = les.mcqDrill.workedExample;
          clips.push({
            id: `${les.id}-mcq-worked`,
            mode,
            kind: 'worked_mcq',
            text: clampForTts(normalize(`مفتاح الحل: ${w.clue}. ${(w.solutionSteps || []).join('. ')}`)),
          });
        }
        if (les.essayDrill?.workedExample?.modelAnswer) {
          clips.push({
            id: `${les.id}-essay-worked`,
            mode,
            kind: 'worked_essay',
            text: clampForTts(normalize(`نموذج الإجابة: ${les.essayDrill.workedExample.modelAnswer}`)),
          });
        }
      }
    }
  }
  return clips;
}

async function synthesizeAzureMp3({ key, region, ssml, retries = 5 }) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'shantat-altafawuq-batch-tts',
      },
      body: ssml,
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (res.status === 429 && attempt < retries) {
      const waitMs = 15000 * attempt;
      console.log(`  [429] Azure F0 rate limit — waiting ${waitMs / 1000}s before retry (${attempt}/${retries})...`);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`Azure TTS HTTP ${res.status}: ${await res.text()}`);
  }
  throw new Error('Azure TTS exceeded retry limit');
}

async function main() {
  const args = parseArgs(process.argv);
  const modes = args.mode === 'all' ? ['calm', 'fun', 'strict'] : [args.mode];
  const normalize = loadSpeechNormalizer();

  let clips = collectCampClips(INTEGRATED_SCIENCE_TERM1_CAMP, modes, normalize);
  if (args.limit > 0) clips = clips.slice(0, args.limit);

  const totalChars = clips.reduce((sum, c) => sum + c.text.length, 0);
  const freeTierPct = ((totalChars / 500000) * 100).toFixed(2);
  const estPaidUsd = ((totalChars / 1_000_000) * 15).toFixed(2);

  console.log(`=== Shantat Al-Tafawuq Azure Camp Audio Generator ===`);
  console.log(`Subject : ${args.subject} (Integrated Science / علوم الحياة - 1st Sec)`);
  console.log(`Voice   : ${args.voice} (${args.voice === 'salma' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural'})`);
  console.log(`Modes   : ${modes.join(', ')}`);
  console.log(`Clips   : ${clips.length}`);
  console.log(`Chars   : ${totalChars.toLocaleString('en-US')} chars`);
  console.log(`Azure F0 Free Tier (500K/mo): ${freeTierPct}% used`);
  console.log(`If billed PAYG ($15/1M)     : ~$${estPaidUsd} ONE-TIME ONLY`);

  const apiKey = String(process.env.AZURE_SPEECH_KEY || '').trim();
  const region = String(process.env.AZURE_SPEECH_REGION || 'westeurope').trim();

  if (args.dryRun || !apiKey) {
    console.log(
      apiKey
        ? '\n[DRY RUN] No audio files were written or billed.'
        : '\n[DRY RUN] AZURE_SPEECH_KEY not set — ready to generate immediately once AZURE_SPEECH_KEY is provided.'
    );
    return;
  }

  const outRoot = path.join(ROOT, 'public', 'audio', args.subject);
  fs.mkdirSync(outRoot, { recursive: true });
  const manifestPath = path.join(outRoot, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

  let generated = 0;
  let skipped = 0;
  for (const clip of clips) {
    const modeDir = path.join(outRoot, clip.mode);
    fs.mkdirSync(modeDir, { recursive: true });
    const filePath = path.join(modeDir, `${clip.id}.mp3`);
    const publicUrl = `/audio/${args.subject}/${clip.mode}/${clip.id}.mp3`;
    const hashKey = crypto
      .createHash('sha1')
      .update(`${args.voice}|${clip.mode}|${clip.text}`)
      .digest('hex');

    if (fs.existsSync(filePath)) {
      manifest[hashKey] = publicUrl;
      skipped += 1;
      continue;
    }

    const ssml = buildSsml({ text: clip.text, voice: args.voice, mode: clip.mode });
    const buf = await synthesizeAzureMp3({ key: apiKey, region, ssml });
    fs.writeFileSync(filePath, buf);
    manifest[hashKey] = publicUrl;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    generated += 1;
    console.log(`  [${generated + skipped}/${clips.length}] Saved ${publicUrl} (${Math.round(buf.length / 1024)} KB)`);
    // Pace at ~18 req/min to stay comfortably inside Azure Free F0 rate limit (20 req/min)
    await new Promise((r) => setTimeout(r, 3400));
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\nDone! Generated: ${generated}, Skipped existing: ${skipped}, Manifest: ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
