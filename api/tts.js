// Human Egyptian Arabic TTS API for Shantat Al-Tafawuq AI Tutor
// Supports 3 official human neural voice providers (zero extra npm dependencies):
//   1. Azure Speech Neural (ar-EG-ShakirNeural / ar-EG-SalmaNeural — 500K chars/mo FREE F0 tier!)
//      Env: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (e.g. "eastus" or "westeurope")
//   2. Google Gemini 2.5 Flash Native TTS (Env: GEMINI_API_KEY)
//   3. ElevenLabs Multilingual v2 (Env: ELEVENLABS_API_KEY, optional ELEVENLABS_VOICE_ID)
// Falls back cleanly with { ok: false, fallback: 'browser' } when no cloud TTS key is set.

const crypto = require('crypto');
const { Buffer } = require('buffer');

const AUDIO_CACHE = globalThis.__SHANTAT_TTS_CACHE__ || new Map();
globalThis.__SHANTAT_TTS_CACHE__ = AUDIO_CACHE;
const MAX_CACHE_ENTRIES = 100;

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 300;
const rlMap = globalThis.__SHANTAT_TTS_RL__ || {};
globalThis.__SHANTAT_TTS_RL__ = rlMap;

function checkRate(ip) {
  const now = Date.now();
  const key = String(ip || 'unknown').slice(0, 64);
  const entry = rlMap[key];
  if (!entry || now > entry.resetAt) {
    rlMap[key] = { count: 1, resetAt: now + RATE_WINDOW_MS };
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_MAX;
}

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

async function synthesizeAzureEgyptian(text, voice = 'shakir', rate = 1) {
  const key = String(process.env.AZURE_SPEECH_KEY || '').trim();
  const region = String(process.env.AZURE_SPEECH_REGION || 'westeurope').trim();
  if (!key) return null;

  const voiceName = voice === 'salma' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
  const ratePct = Math.round((Math.max(0.75, Math.min(1.5, Number(rate) || 1)) - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  const ssml = `<speak version='1.0' xml:lang='ar-EG'><voice name='${voiceName}'><prosody rate='${rateStr}'>${escapeXml(text)}</prosody></voice></speak>`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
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
      const timer = setTimeout(() => controller.abort(), 16000);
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
    const timer = setTimeout(() => controller.abort(), 10000);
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
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const text = String(body.text || '')
      .replace(/[*#_`~]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
    const voice = body.voice === 'salma' ? 'salma' : 'shakir';
    const rate = Math.max(0.75, Math.min(1.5, Number(body.rate) || 1));

    if (!text) return res.status(400).json({ ok: false });

    const cacheKey = crypto.createHash('sha1').update(`${voice}|${rate}|${text}`).digest('hex');
    if (AUDIO_CACHE.has(cacheKey)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
      return res.status(200).json({ ok: true, cached: true, ...AUDIO_CACHE.get(cacheKey) });
    }

    const ip = req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req?.socket?.remoteAddress || 'unknown';
    if (!checkRate(ip)) {
      return res.status(429).json({ ok: false, fallback: 'browser' });
    }

    let result = await synthesizeAzureEgyptian(text, voice, rate);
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

    if (AUDIO_CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = AUDIO_CACHE.keys().next().value;
      AUDIO_CACHE.delete(oldestKey);
    }
    AUDIO_CACHE.set(cacheKey, result);

    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    return res.status(200).json({ ok: true, ...result });
  } catch {
    return res.status(200).json({ ok: false, fallback: 'browser' });
  }
}

module.exports = handler;
module.exports.pcm16ToWav = pcm16ToWav;
