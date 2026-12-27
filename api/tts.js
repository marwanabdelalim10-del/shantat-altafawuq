// Human Egyptian Arabic TTS API for Shantat Al-Tafawuq AI Tutor
// Supports 3 official human neural voice providers (zero extra npm dependencies):
//   1. Azure Speech Neural (ar-EG-ShakirNeural / ar-EG-SalmaNeural — 500K chars/mo FREE F0 tier!)
//      Env: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (e.g. "eastus" or "westeurope")
//   2. Google Gemini 2.5 Flash Native TTS (Env: GEMINI_API_KEY)
//   3. ElevenLabs Multilingual v2 (Env: ELEVENLABS_API_KEY, optional ELEVENLABS_VOICE_ID)
// Falls back cleanly with { ok: false, fallback: 'browser' } when no cloud TTS key is set.

const crypto = require('crypto');
const { Buffer } = require('buffer');
const { applyCors } = require('./_lib/cors');
const { consumeRateLimit, getClientIp } = require('./_lib/rateLimit');
const { verifySessionRequest } = require('./_lib/authGuard');
const { cacheGet, cacheSet } = require('./_lib/cache');
const { recordUsageMetric } = require('./_lib/usageTracker');

const AUDIO_CACHE_TTL_SEC = 7 * 24 * 60 * 60;
const TTS_CACHE_MAX_BYTES = 380 * 1024;
const RATE_WINDOW_SEC = 15 * 60;
const AUTH_RATE_MAX = 40;
const GUEST_RATE_MAX = 12;
const MAX_TTS_TEXT_LENGTH = 500;
const AZURE_TIMEOUT_MS = 5000;
const GEMINI_TIMEOUT_MS = 12000;
const ELEVENLABS_TIMEOUT_MS = 5000;

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pcm16ToWav(pcmBuf, sampleRate = 24000, channels = 1) {
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

function getAzurePersonaProsody(tutorMode = 'calm', baseRate = 1) {
  const mode = tutorMode === 'fun' || tutorMode === 'strict' ? tutorMode : 'calm';
  const safeBase = Math.max(0.75, Math.min(1.5, Number(baseRate) || 1));
  if (mode === 'fun') {
    const ratePct = Math.round((safeBase * 1.08 - 1) * 100);
    return {
      mode: 'fun',
      rateStr: `${ratePct >= 0 ? '+' : ''}${ratePct}%`,
      pitchStr: '+6%',
      volumeStr: '+4%',
      style: 'cheerful',
    };
  }
  if (mode === 'strict') {
    const ratePct = Math.round((safeBase * 1.04 - 1) * 100);
    return {
      mode: 'strict',
      rateStr: `${ratePct >= 0 ? '+' : ''}${ratePct}%`,
      pitchStr: '-5%',
      volumeStr: '+10%',
      style: 'serious',
    };
  }
  const ratePct = Math.round((safeBase * 0.96 - 1) * 100);
  return {
    mode: 'calm',
    rateStr: `${ratePct >= 0 ? '+' : ''}${ratePct}%`,
    pitchStr: '0%',
    volumeStr: '0%',
    style: 'friendly',
  };
}

function buildAzureSsml({ text, voice = 'shakir', rate = 1, tutorMode = 'calm' }) {
  const voiceName = voice === 'salma' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
  const p = getAzurePersonaProsody(tutorMode, rate);
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='ar-EG'><voice name='${voiceName}'><prosody rate='${p.rateStr}' pitch='${p.pitchStr}' volume='${p.volumeStr}'>${escapeXml(text)}</prosody></voice></speak>`;
}

async function synthesizeAzureEgyptian(text, voice = 'shakir', rate = 1, tutorMode = 'calm') {
  const key = String(process.env.AZURE_SPEECH_KEY || '').trim();
  const region = String(process.env.AZURE_SPEECH_REGION || 'westeurope').trim();
  if (!key) return null;

  const ssml = buildAzureSsml({ text, voice, rate, tutorMode });

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AZURE_TIMEOUT_MS);
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'shantat-altafawuq-tutor',
      },
      body: ssml,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return {
      audioBase64: Buffer.from(arr).toString('base64'),
      mimeType: 'audio/mpeg',
      provider: 'azure-ar-EG',
    };
  } catch {
    return null;
  }
}

async function synthesizeGeminiAudio(text, voice = 'shakir') {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { result: null, status: 'no_key' };

  const prebuiltVoice = voice === 'salma' ? 'Aoede' : 'Puck';
  const models = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
  const statuses = [];
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `تحدّث بصوت معلم مصري بشري دافئ وواضح واقرأ النص التالي فقط كما هو:\n${text}` }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: prebuiltVoice },
                },
              },
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        statuses.push(`${model}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const inline = parts.find((p) => p?.inlineData?.data)?.inlineData;
      if (!inline?.data) {
        statuses.push(`${model}:no_audio`);
        continue;
      }

      if (String(inline.mimeType || '').includes('L16') || String(inline.mimeType || '').includes('pcm')) {
        const wavBuf = pcm16ToWav(Buffer.from(inline.data, 'base64'), 24000, 1);
        return {
          result: {
            audioBase64: wavBuf.toString('base64'),
            mimeType: 'audio/wav',
            provider: 'gemini-tts',
          },
          status: 'ok',
        };
      }
      return {
        result: {
          audioBase64: inline.data,
          mimeType: inline.mimeType || 'audio/mpeg',
          provider: 'gemini-tts',
        },
        status: 'ok',
      };
    } catch (e) {
      statuses.push(`${model}:${e?.name || 'err'}`);
    }
  }
  return { result: null, status: statuses.join(',') || 'err' };
}

async function synthesizeElevenLabs(text) {
  const apiKey = String(process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) return null;
  const voiceId = String(process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB').trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.45, similarity_boost: 0.75 },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return {
      audioBase64: Buffer.from(arr).toString('base64'),
      mimeType: 'audio/mpeg',
      provider: 'elevenlabs',
    };
  } catch {
    return null;
  }
}

async function handler(req, res) {
  if (!applyCors(req, res, { methods: 'POST, OPTIONS', headers: 'Content-Type, Authorization' })) {
    return;
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const rawText = String(body.text || '')
      .replace(/[*#_`~]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!rawText) return res.status(400).json({ ok: false, error: 'النص مطلوب.' });
    if (rawText.length > MAX_TTS_TEXT_LENGTH) {
      return res.status(400).json({
        ok: false,
        error: `النص طويل جدًا — الحد الأقصى ${MAX_TTS_TEXT_LENGTH} حرف.`,
      });
    }
    const text = rawText;
    const voice = body.voice === 'salma' ? 'salma' : 'shakir';
    const tutorMode = body.tutorMode === 'fun' || body.tutorMode === 'strict' ? body.tutorMode : 'calm';
    const rate = Math.max(0.75, Math.min(1.5, Number(body.rate) || 1));

    const session = verifySessionRequest(req);
    const ip = getClientIp(req);
    const rlKey = session?.id ? `shantat:tts:u:${session.id}` : `shantat:tts:ip:${ip}`;
    const rlMax = session?.id ? AUTH_RATE_MAX : GUEST_RATE_MAX;
    const rl = await consumeRateLimit(rlKey, { windowSec: RATE_WINDOW_SEC, max: rlMax });
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, fallback: 'browser' });
    }

    const providerHint = process.env.AZURE_SPEECH_KEY
      ? 'azure-ar-EG'
      : process.env.GEMINI_API_KEY
        ? 'gemini-tts'
        : process.env.ELEVENLABS_API_KEY
          ? 'elevenlabs'
          : 'none';
    const cacheKey = `shantat:tts:${crypto.createHash('sha1').update(`${voice}|${tutorMode}|${rate}|${providerHint}|${text}`).digest('hex')}`;
    const cachedAudio = await cacheGet(cacheKey);
    if (cachedAudio) {
      recordUsageMetric('tts_cache_hits').catch(() => {});
      res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
      return res.status(200).json({ ok: true, cached: true, ...cachedAudio });
    }

    let result = await synthesizeAzureEgyptian(text, voice, rate, tutorMode);
    let diagStatus = 'none';
    if (!result) {
      const g = await synthesizeGeminiAudio(text, voice);
      result = g.result;
      diagStatus = g.status;
    }
    if (!result) {
      result = await synthesizeElevenLabs(text);
    }

    if (!result) {
      return res.status(200).json({ ok: false, fallback: 'browser', ttsStatus: diagStatus });
    }

    recordUsageMetric('tts_calls').catch(() => {});
    // Allows typical ~250 KB Gemini WAV beats to cache cleanly in Redis for instant replay
    await cacheSet(cacheKey, result, { ttlSec: AUDIO_CACHE_TTL_SEC, maxBytes: TTS_CACHE_MAX_BYTES });

    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    return res.status(200).json({ ok: true, ...result });
  } catch {
    return res.status(200).json({ ok: false, fallback: 'browser' });
  }
}

module.exports = handler;
module.exports.pcm16ToWav = pcm16ToWav;
module.exports.getAzurePersonaProsody = getAzurePersonaProsody;
module.exports.buildAzureSsml = buildAzureSsml;
module.exports.MAX_TTS_TEXT_LENGTH = MAX_TTS_TEXT_LENGTH;
module.exports.GEMINI_TIMEOUT_MS = GEMINI_TIMEOUT_MS;
module.exports.TTS_CACHE_MAX_BYTES = TTS_CACHE_MAX_BYTES;
module.exports.AUTH_RATE_MAX = AUTH_RATE_MAX;
module.exports.GUEST_RATE_MAX = GUEST_RATE_MAX;
