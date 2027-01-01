// Human Egyptian Arabic Voice Controller for Shantat Al-Tafawuq AI Tutor
// Priority:
//   1. Cloud Human Neural Voice via /api/tts (Azure ar-EG-ShakirNeural / ar-EG-SalmaNeural, Gemini TTS, or ElevenLabs)
//   2. High-quality Online Natural Browser Voices (Microsoft Shakir/Salma Online Natural in Edge, Google العربية in Chrome)
//   3. Graceful timed animation fallback if no voice is available

import { PUBLIC_APP_URL, getAuthToken } from './appBackend';

export const LIVE_TTS_TIMEOUT_MS = 12000;
export const PREFETCH_TTS_TIMEOUT_MS = 14000;

let activeFallbackTimer = null;
let activeAudioEl = null;
let sharedAudioEl = null;
function setActiveUtterance(utter) {
  if (typeof globalThis !== 'undefined') {
    globalThis.__SHANTAT_ACTIVE_UTTERANCE__ = utter || null;
  }
}

let activeSpeakDelayTimer = null;
let activeProgressRaf = null;
let activeSessionId = 0;

// In-memory cache & in-flight deduplication for Cloud Human TTS (enables 0ms beat transitions!)
const CLOUD_AUDIO_CACHE = new Map();
const CLOUD_AUDIO_INFLIGHT = new Map();
let cloudTtsCooldownUntil = 0;
let lastTtsFailureReason = null;
let voicesWaitDone = false;

// Static Pre-Generated Azure Neural MP3 Manifest (0ms, $0 per student, zero 429!)
let staticManifestPromise = null;
let staticManifestMap = null;

async function sha1HexWeb(input) {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle || typeof TextEncoder === 'undefined') {
    return null;
  }
  const bytes = new TextEncoder().encode(input);
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function ensureStaticAudioManifest() {
  if (staticManifestMap) return staticManifestMap;
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  if (!staticManifestPromise) {
    staticManifestPromise = fetch(`${PUBLIC_APP_URL}/audio/integrated_science/manifest.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        staticManifestMap = json && typeof json === 'object' ? json : {};
        return staticManifestMap;
      })
      .catch(() => {
        staticManifestMap = {};
        return staticManifestMap;
      });
  }
  return staticManifestPromise;
}

export async function resolveStaticAudioUrl(rawText, { voice = 'shakir', tutorMode = 'calm' } = {}) {
  const manifest = await ensureStaticAudioManifest();
  if (!manifest) return null;
  const clamped = clampTtsPayloadText(normalizeArabicMathSpeech(rawText), 480);
  if (!clamped) return null;
  const safeMode = tutorMode === 'fun' || tutorMode === 'strict' ? tutorMode : 'calm';
  const hash = await sha1HexWeb(`${voice || 'shakir'}|${safeMode}|${clamped}`);
  if (!hash) return null;
  const relPath = manifest[hash];
  if (!relPath) return null;
  return relPath.startsWith('http') ? relPath : `${PUBLIC_APP_URL}${relPath}`;
}

/**
 * Plays a short pre-recorded static reaction MP3 (e.g. `/audio/moataz/reactions/qa_normal_1.mp3`)
 * at 0ms with ZERO live TTS API calls and ZERO robotic browser fallback!
 */
export async function playStaticClipUrl(relPath, { rate = 1, onStart, onEnd, onProgress } = {}) {
  if (!relPath || typeof window === 'undefined' || typeof window.Audio !== 'function') {
    if (onEnd) onEnd(false);
    return false;
  }
  stopTutorSpeech();
  const mySession = activeSessionId;
  const fullUrl = relPath.startsWith('http') ? relPath : `${PUBLIC_APP_URL}${relPath}`;
  try {
    const audio = sharedAudioEl || new window.Audio();
    sharedAudioEl = audio;
    audio.muted = false;
    audio.volume = 1;
    audio.src = fullUrl;
    audio.playbackRate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
    activeAudioEl = audio;
    const emitProgress = (playing) => {
      if (mySession === activeSessionId && onProgress) {
        onProgress({
          currentTime: Number(audio.currentTime) || 0,
          duration: Number.isFinite(audio.duration) ? audio.duration : 0,
          playing: Boolean(playing),
        });
      }
    };
    audio.onloadedmetadata = () => emitProgress(!audio.paused);
    audio.ontimeupdate = () => emitProgress(!audio.paused);
    audio.onplay = () => {
      if (mySession === activeSessionId) {
        if (onStart) onStart();
        emitProgress(true);
      }
    };
    audio.onended = () => {
      if (mySession === activeSessionId) {
        emitProgress(false);
        activeAudioEl = null;
        if (onEnd) onEnd(true);
      }
    };
    audio.onerror = () => {
      if (mySession === activeSessionId) {
        emitProgress(false);
        activeAudioEl = null;
        if (onEnd) onEnd(false);
      }
    };
    await audio.play();
    return true;
  } catch {
    if (mySession === activeSessionId && onEnd) onEnd(false);
    return false;
  }
}

// Persona-aware 0ms filler bridges (played instantly when student releases Spacebar Push-to-Talk!)
export const PERSONA_FILLER_BRIDGES = {
  calm: [
    'سؤال ممتاز، ثانية واحدة وأوضحلك الفكرة ببساطة.',
    'تمام، خليني أراجع معاك النقطة دي بهدوء.',
    'حاضر، هاشرحهالك خطوة بخطوة حالا.',
  ],
  fun: [
    'الله عليك! سؤال جامد، ثانية وهقولك سرّه!',
    'أيوة بقى! تعال نفكك السؤال ده في ثانية!',
    'عاش إنك سألت! ركّز معايا في الإجابة الحلوة دي!',
  ],
  strict: [
    'سؤال مهم. ركّز معايا كويس وأنا بشرحلك الإجابة.',
    'اسمعني بدقة. النقطة دي بتتكرر في الامتحان.',
    'تمام، خُد الإجابة القاطعة وما تنسهاش تاني.',
  ],
};

export function getPersonaFillerBridge(tutorMode = 'calm', seed = 0) {
  const mode = tutorMode === 'fun' || tutorMode === 'strict' ? tutorMode : 'calm';
  const list = PERSONA_FILLER_BRIDGES[mode];
  const idx = Math.abs(Number(seed) || 0) % list.length;
  return { mode, id: `bridge-${mode}-${idx + 1}`, text: list[idx] };
}

function makeCacheKey(cleanText, voice, rate, tutorMode = 'calm') {
  return `${voice || 'shakir'}|${tutorMode || 'calm'}|${Number(rate) || 1}|${cleanText}`;
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function stopProgressLoop() {
  if (activeProgressRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(activeProgressRaf);
  }
  activeProgressRaf = null;
}

function clampTtsPayloadText(cleanText = '', maxLen = 480) {
  const s = String(cleanText || '').trim();
  if (s.length <= maxLen) return s;
  const slice = s.slice(0, maxLen);
  const lastBreak = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('،'), slice.lastIndexOf(' '));
  return (lastBreak > 200 ? slice.slice(0, lastBreak) : slice).trim();
}

// Pre-fetch Cloud Human Egyptian Audio in the background while the previous beat is speaking
export async function prefetchTutorAudio(
  rawText,
  { voice = 'shakir', rate = 1, tutorMode = 'calm', timeoutMs = PREFETCH_TTS_TIMEOUT_MS } = {}
) {
  if (typeof window === 'undefined' || typeof window.Audio !== 'function') return null;
  const cleanText = clampTtsPayloadText(normalizeArabicMathSpeech(rawText), 480);
  if (!cleanText) return null;
  const safeMode = tutorMode === 'fun' || tutorMode === 'strict' ? tutorMode : 'calm';
  const key = makeCacheKey(cleanText, voice, rate, safeMode);
  if (CLOUD_AUDIO_CACHE.has(key)) {
    lastTtsFailureReason = null;
    return CLOUD_AUDIO_CACHE.get(key);
  }
  if (Date.now() < cloudTtsCooldownUntil) return null;
  if (CLOUD_AUDIO_INFLIGHT.has(key)) return CLOUD_AUDIO_INFLIGHT.get(key);

  const reqPromise = (async () => {
    let abortTimer = null;
    try {
      let token = null;
      try {
        token = await getAuthToken();
      } catch {
        token = null;
      }
      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      if (controller) {
        abortTimer = setTimeout(() => controller.abort(), timeoutMs);
      }
      const res = await fetch(`${PUBLIC_APP_URL}/api/tts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: cleanText, voice, rate, tutorMode: safeMode }),
        signal: controller ? controller.signal : undefined,
      });
      if (abortTimer) clearTimeout(abortTimer);
      if (res.status === 429) {
        lastTtsFailureReason = 'rate-limited';
        cloudTtsCooldownUntil = Date.now() + 30000;
        return null;
      }
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.audioBase64) {
          lastTtsFailureReason = null;
          const entry = {
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/mpeg',
            provider: data.provider || 'cloud-egyptian',
          };
          if (CLOUD_AUDIO_CACHE.size > 40) {
            const firstKey = CLOUD_AUDIO_CACHE.keys().next().value;
            CLOUD_AUDIO_CACHE.delete(firstKey);
          }
          CLOUD_AUDIO_CACHE.set(key, entry);
          return entry;
        }
        if (data?.fallback === 'browser') {
          lastTtsFailureReason = 'fallback-browser';
          cloudTtsCooldownUntil = Date.now() + 45000;
        }
      } else {
        lastTtsFailureReason = 'http-error';
      }
    } catch (err) {
      if (abortTimer) clearTimeout(abortTimer);
      lastTtsFailureReason = err?.name === 'AbortError' ? 'timeout' : 'network-error';
    } finally {
      CLOUD_AUDIO_INFLIGHT.delete(key);
    }
    return null;
  })();

  CLOUD_AUDIO_INFLIGHT.set(key, reqPromise);
  return reqPromise;
}

// Wait briefly (max 350ms, once) for Chrome/Edge Online Natural Arabic voices to load
async function getLoadedVoices(synth) {
  if (!synth || typeof synth.getVoices !== 'function') return [];
  const list = synth.getVoices();
  if ((list && list.length > 0) || voicesWaitDone) return list || [];
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      voicesWaitDone = true;
      resolve(synth.getVoices ? synth.getVoices() : []);
    };
    const t = setTimeout(finish, 350);
    try {
      const prev = synth.onvoiceschanged;
      synth.onvoiceschanged = () => {
        clearTimeout(t);
        if (typeof prev === 'function') prev();
        finish();
      };
    } catch {
      clearTimeout(t);
      finish();
    }
  });
}

// Call synchronously inside user click handler ("ابدأ الدرس") to unlock Chrome/Edge audio & speechSynthesis
export function unlockTutorAudio() {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.Audio === 'function') {
      if (!sharedAudioEl) {
        sharedAudioEl = new window.Audio();
        sharedAudioEl.preload = 'auto';
      }
      // Prime audio element silently during the user gesture so subsequent Beats play without autoplay block
      sharedAudioEl.muted = true;
      sharedAudioEl.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      const p = sharedAudioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          sharedAudioEl.pause();
          sharedAudioEl.muted = false;
        }).catch(() => {
          sharedAudioEl.muted = false;
        });
      } else {
        sharedAudioEl.muted = false;
      }
    }
  } catch {
    // Ignore audio prime errors
  }
  try {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }
  } catch {
    // Ignore speechSynthesis prime errors
  }
}

export function stopTutorSpeech() {
  activeSessionId += 1;
  stopProgressLoop();
  if (activeFallbackTimer) {
    clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeSpeakDelayTimer) {
    clearTimeout(activeSpeakDelayTimer);
    activeSpeakDelayTimer = null;
  }
  setActiveUtterance(null);
  if (activeAudioEl) {
    try {
      activeAudioEl.onplay = null;
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {}
    activeAudioEl = null;
  }
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  } catch {
    // Ignore browser speech cancel errors
  }
}

// STRICT HUMAN-ONLY VOICE PICKER:
// Prefers Online Neural / Natural voices (Microsoft Shakir/Salma Online Natural in Edge, Google العربية).
// When cloud TTS is rate-limited/unavailable, falls back to Egyptian/Arabic system voice so the student is never left in silence.
function pickBestEgyptianVoice(voices = [], voicePref = 'shakir') {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const wantFemale = voicePref === 'salma';
  const arVoices = voices.filter((v) => /^ar/i.test(v.lang || ''));
  if (arVoices.length === 0) return null;

  // 1. Prefer Microsoft Neural Online Egyptian voices (Edge has ultra-natural ar-EG Shakir & Salma!)
  const neuralEg = arVoices.find((v) => {
    const n = `${v.name || ''} ${v.lang || ''}`.toLowerCase();
    const isNatural = n.includes('natural') || n.includes('online') || n.includes('neural');
    const isEg = n.includes('eg') || n.includes('egypt') || n.includes('shakir') || n.includes('salma');
    if (!isNatural || !isEg) return false;
    return wantFemale ? n.includes('salma') : n.includes('shakir') || !n.includes('salma');
  });
  if (neuralEg) return neuralEg;

  // 2. Any Online Neural/Natural or Google Arabic voice (still human-sounding)
  const anyNatural = arVoices.find((v) => /natural|online|neural|google/i.test(v.name || ''));
  if (anyNatural) return anyNatural;

  // 3. Fallback to Egyptian Arabic (ar-EG) or any Arabic voice when cloud TTS returned 429/fallback
  const egFallback = arVoices.find((v) => /ar-eg|egypt|hoda|shakir|salma/i.test(`${v.name || ''} ${v.lang || ''}`));
  if (egFallback) return egFallback;
  if (arVoices[0]) return arVoices[0];

  return null;
}

// Normalize scientific formulas, chemical compounds, physics units & symbols into natural spoken Egyptian Arabic
export function normalizeArabicMathSpeech(raw = '') {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s
    // Strip guillemets & markdown artifacts
    .replace(/[«»*_`#]/g, ' ')
    // Chemical formulas (longest-first to avoid partial overlaps!)
    .replace(/NH[₄4]HCO[₃3]/g, ' بيكربونات الأمونيوم ')
    .replace(/NH[₄4]Cl/g, ' كلوريد الأمونيوم ')
    .replace(/NH[₄4]OH/g, ' هيدروكسيد الأمونيوم ')
    .replace(/NaHCO[₃3]/g, ' بيكربونات الصوديوم ')
    .replace(/Na[₂2]CO[₃3]/g, ' كربونات الصوديوم ')
    .replace(/Na[₂2]SO[₄4]/g, ' كبريتات الصوديوم ')
    .replace(/Na[₃3]PO[₄4]/g, ' فوسفات الصوديوم ')
    .replace(/CaCO[₃3]/g, ' كربونات الكالسيوم ')
    .replace(/CaCl[₂2]/g, ' كلوريد الكالسيوم ')
    .replace(/AlCl[₃3]/g, ' كلوريد الألومنيوم ')
    .replace(/KNO[₃3]/g, ' نترات البوتاسيوم ')
    .replace(/NaCl/g, ' كلوريد الصوديوم ')
    .replace(/NaOH/g, ' هيدروكسيد الصوديوم ')
    .replace(/H[₂2]CO[₃3]/g, ' حمض الكربونيك ')
    .replace(/H[₂2]SO[₄4]/g, ' حمض الكبريتيك ')
    .replace(/HNO[₃3]/g, ' حمض النيتريك ')
    .replace(/HCl/g, ' حمض الهيدروكلوريك ')
    .replace(/C[₆6]H[₁1][₂2]O[₆6]/g, ' الجلوكوز ')
    .replace(/H[₂2]O/g, ' الماء ')
    .replace(/H[₂2]S/g, ' كبريتيد الهيدروجين ')
    .replace(/CO[₂2]/g, ' ثاني أكسيد الكربون ')
    .replace(/SO[₂2]/g, ' ثاني أكسيد الكبريت ')
    .replace(/NO[₂2]/g, ' ثاني أكسيد النيتروجين ')
    .replace(/N[₂2]O/g, ' أكسيد النيتروز ')
    .replace(/\bNOx\b/g, ' أكاسيد النيتروجين ')
    .replace(/CH[₄4]/g, ' غاز الميثان ')
    .replace(/O[₃3]/g, ' غاز الأوزون ')
    .replace(/O[₂2]/g, ' غاز الأكسجين ')
    .replace(/N[₂2]/g, ' غاز النيتروجين ')
    .replace(/H[₂2]/g, ' غاز الهيدروجين ')
    .replace(/\bCO\b/g, ' أول أكسيد الكربون ')
    .replace(/\bAr\b/g, ' الأرجون ')
    .replace(/\bHe\b/g, ' الهيليوم ')
    .replace(/\bCFCs\b/g, ' مركبات الفريون ')
    .replace(/\bVOCs\b/g, ' المركبات العضوية المتطايرة ')
    .replace(/\bATP\b/g, ' إيه تي بي ')
    .replace(/\bDNA\b/g, ' دي إن إيه ')
    .replace(/\[H[⁺+]\]/g, ' تركيز أيونات الهيدروجين ')
    .replace(/\[OH[⁻-]\]/g, ' تركيز أيونات الهيدروكسيد ')
    .replace(/NH[₄4][⁺+]/g, ' أيون الأمونيوم ')
    .replace(/HCO[₃3][⁻-]/g, ' أيون البيكربونات ')
    .replace(/CO[₃3][²2][⁻-]/g, ' أيون الكربونات ')
    .replace(/SO[₄4][²2][⁻-]/g, ' أيون الكبريتات ')
    .replace(/Ca[²2][⁺+]/g, ' أيون الكالسيوم ')
    .replace(/Al[³3][⁺+]/g, ' أيون الألومنيوم ')
    .replace(/Na[⁺+]/g, ' أيون الصوديوم ')
    .replace(/Cl[⁻-]/g, ' أيون الكلوريد ')
    .replace(/H[⁺+]/g, ' أيون الهيدروجين ')
    .replace(/OH[⁻-]/g, ' أيون الهيدروكسيد ')
    .replace(/\bpH\b/g, ' بي إتش ')
    // Radiation & Physics units
    .replace(/UV-C/g, ' الأشعة فوق البنفسجية سي ')
    .replace(/UV-B/g, ' الأشعة فوق البنفسجية بي ')
    .replace(/UV-A/g, ' الأشعة فوق البنفسجية إيه ')
    .replace(/\bUV\b/g, ' الأشعة فوق البنفسجية ')
    .replace(/\bIR\b/g, ' الأشعة تحت الحمراء ')
    .replace(/J\s*\/\s*kg\s*[·.]\s*K/g, ' جول لكل كيلوجرام كلفن ')
    .replace(/kg\s*\/\s*m[³3]/g, ' كيلوجرام لكل متر مكعب ')
    .replace(/g\s*\/\s*cm[³3]/g, ' جرام لكل سنتيمتر مكعب ')
    .replace(/g\s*\/\s*mol/g, ' جرام لكل مول ')
    .replace(/km\s*\/\s*s/g, ' كيلومتر في الثانية ')
    .replace(/m\s*\/\s*s[²2]/g, ' متر لكل ثانية تربيع ')
    .replace(/N\s*\/\s*m[²2]/g, ' نيوتن لكل متر مربع ')
    .replace(/°\s*C/g, ' درجة مئوية ')
    .replace(/°\s*F/g, ' درجة فهرنهايت ')
    .replace(/(\d+)\s*°(?!\s*[CF])/g, '$1 درجة ')
    .replace(/(\d+)\s*K\b/g, '$1 كلفن ')
    .replace(/\batm\b/g, ' ضغط جوي ')
    .replace(/\bcmHg\b/g, ' سنتيمتر زئبق ')
    .replace(/\bmmHg\b/g, ' ملليمتر زئبق ')
    .replace(/\bPa\b/g, ' باسكال ')
    .replace(/\bnm\b/g, ' نانومتر ')
    .replace(/\bkm\b/g, ' كيلومتر ')
    .replace(/\bkg\b/g, ' كيلوجرام ')
    .replace(/v_rms|vrms/g, ' السرعة الفعالة للجزيئات ')
    .replace(/\bv_e\b|\bve\b/g, ' سرعة الإفلات ')
    .replace(/10⁻⁷/g, ' عشرة أس سالب سبعة ')
    .replace(/10⁵/g, ' عشرة أس خمسة ')
    .replace(/ΔT/g, ' دلتا تي ')
    .replace(/ρe|ρ_e|pe/g, ' رو إي ')
    .replace(/ρ/g, ' رو ')
    .replace(/Ω\s*[·.]\s*m/g, ' أوم متر ')
    .replace(/Ω/g, ' أوم ')
    .replace(/π/g, ' باي ')
    .replace(/Δ/g, ' دلتا ')
    .replace(/Σ|∑/g, ' سيجما ')
    .replace(/λ/g, ' لامدا ')
    .replace(/μ/g, ' ميو ')
    .replace(/θ/g, ' سيتا ')
    .replace(/→|←|⇒/g, ' يؤدي إلى ')
    .replace(/≤/g, ' أصغر من أو يساوي ')
    .replace(/≥/g, ' أكبر من أو يساوي ')
    .replace(/≠/g, ' لا يساوي ')
    .replace(/≈/g, ' يساوي تقريبًا ')
    .replace(/</g, ' أقل من ')
    .replace(/>/g, ' أكبر من ')
    .replace(/×/g, ' في ')
    .replace(/÷/g, ' على ')
    .replace(/=/g, ' يساوي ')
    .replace(/²/g, ' تربيع ')
    .replace(/³/g, ' تكعيب ')
    .replace(/\s*\/\s*/g, ' على ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return s;
}

export async function speakTutorText(
  text,
  { voice = 'shakir', rate = 1, tutorMode = 'calm', onStart, onProgress, onEnd, onProvider } = {}
) {
  stopTutorSpeech();
  const mySession = activeSessionId;
  const safeMode = tutorMode === 'fun' || tutorMode === 'strict' ? tutorMode : 'calm';
  const cleanText = normalizeArabicMathSpeech(text);
  if (!cleanText) {
    if (onEnd) onEnd();
    return;
  }

  // 0. Static Pre-Generated Azure Egyptian MP3 Manifest (0ms, $0 per student, zero 429!)
  if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
    try {
      const staticUrl = await resolveStaticAudioUrl(cleanText, { voice, tutorMode: safeMode });
      if (mySession !== activeSessionId) return;
      if (staticUrl) {
        const audio = sharedAudioEl || new window.Audio();
        sharedAudioEl = audio;
        audio.muted = false;
        audio.volume = 1;
        audio.src = staticUrl;
        audio.playbackRate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
        activeAudioEl = audio;
        if (onProvider) onProvider('static-azure-ar-EG');

        const pumpStatic = () => {
          if (mySession !== activeSessionId || !activeAudioEl) return;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            const p = Math.max(0, Math.min(1, audio.currentTime / audio.duration));
            if (onProgress) onProgress(p);
          }
          if (!audio.paused && !audio.ended && typeof requestAnimationFrame === 'function') {
            activeProgressRaf = requestAnimationFrame(pumpStatic);
          }
        };

        audio.onplay = () => {
          if (mySession !== activeSessionId) return;
          if (onStart) onStart();
          if (onProgress) onProgress(0.01);
          if (typeof requestAnimationFrame === 'function') {
            activeProgressRaf = requestAnimationFrame(pumpStatic);
          }
        };
        audio.onended = () => {
          stopProgressLoop();
          if (mySession === activeSessionId) {
            if (onProgress) onProgress(1);
            activeAudioEl = null;
            if (onEnd) onEnd();
          }
        };
        audio.onerror = () => {
          stopProgressLoop();
          if (mySession === activeSessionId) {
            activeAudioEl = null;
            if (onEnd) onEnd();
          }
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall through cleanly to live /api/tts
    }
  }

  // 1. Human Neural Voice First (/api/tts — uses pre-fetched cache for 0ms latency, 12s live cap for Gemini TTS)
  if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
    try {
      const entry = await prefetchTutorAudio(cleanText, {
        voice,
        rate,
        tutorMode: safeMode,
        timeoutMs: LIVE_TTS_TIMEOUT_MS,
      });
      if (mySession !== activeSessionId) return;
      if (entry && entry.audioBase64) {
        const audio = sharedAudioEl || new window.Audio();
        sharedAudioEl = audio;
        audio.muted = false;
        audio.volume = 1;
        audio.src = `data:${entry.mimeType};base64,${entry.audioBase64}`;
        audio.playbackRate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
        activeAudioEl = audio;
        if (onProvider) onProvider(entry.provider || 'cloud-egyptian');

        const pumpProgress = () => {
          if (mySession !== activeSessionId || !activeAudioEl) return;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            const p = Math.max(0, Math.min(1, audio.currentTime / audio.duration));
            if (onProgress) onProgress(p);
          }
          if (!audio.paused && !audio.ended && typeof requestAnimationFrame === 'function') {
            activeProgressRaf = requestAnimationFrame(pumpProgress);
          }
        };

        audio.onplay = () => {
          if (mySession !== activeSessionId) return;
          if (onStart) onStart();
          if (onProgress) onProgress(0.01);
          if (typeof requestAnimationFrame === 'function') {
            activeProgressRaf = requestAnimationFrame(pumpProgress);
          }
        };
        audio.onended = () => {
          stopProgressLoop();
          if (mySession === activeSessionId) {
            if (onProgress) onProgress(1);
            activeAudioEl = null;
            if (onEnd) onEnd();
          }
        };
        audio.onerror = () => {
          stopProgressLoop();
          if (mySession === activeSessionId) {
            activeAudioEl = null;
            if (onEnd) onEnd();
          }
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall through cleanly to browser Natural voice
    }
  }

  if (mySession !== activeSessionId) return;

  // 2. Browser Online Natural Egyptian Voice Fallback (awaits voiceschanged so robotic SAPI voice is avoided!)
  if (isSpeechSupported()) {
    try {
      const synth = window.speechSynthesis;
      if (synth.paused) synth.resume();
      const voices = await getLoadedVoices(synth);
      if (mySession !== activeSessionId) return;

      const chosen = pickBestEgyptianVoice(voices, voice);
      // Speak with the best available Arabic voice (or browser default ar-EG when voice list hasn't populated yet)
      if (chosen || voices.length === 0) {
        const speakNow = () => {
          if (mySession !== activeSessionId) return;
          const utter = new window.SpeechSynthesisUtterance(cleanText);
          setActiveUtterance(utter); // Prevent Chrome GC mid-speech!
          if (chosen) {
            utter.voice = chosen;
            utter.lang = chosen.lang;
          } else {
            utter.lang = 'ar-EG';
          }
          if (onProvider) onProvider('browser-natural');
          utter.volume = 1;
          utter.rate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
          const modePitchOffset = safeMode === 'fun' ? 0.08 : safeMode === 'strict' ? -0.07 : 0;
          utter.pitch = Math.max(0.75, Math.min(1.25, (voice === 'salma' ? 1.04 : 0.98) + modePitchOffset));

          let finished = false;
          let started = false;
          let startTs = 0;
          const estMs = Math.max(2800, Math.min(28000, Math.round((cleanText.length * 76) / (utter.rate || 1))));

          const fireStartOnce = () => {
            if (started || mySession !== activeSessionId) return;
            started = true;
            startTs = Date.now();
            if (onStart) onStart();
            if (onProgress) onProgress(0.02);
            const pumpSpeech = () => {
              if (finished || mySession !== activeSessionId) return;
              const elapsed = Date.now() - startTs;
              const estP = Math.max(0.02, Math.min(0.96, elapsed / estMs));
              if (onProgress) onProgress(estP);
              if (typeof requestAnimationFrame === 'function') {
                activeProgressRaf = requestAnimationFrame(pumpSpeech);
              }
            };
            if (typeof requestAnimationFrame === 'function') {
              activeProgressRaf = requestAnimationFrame(pumpSpeech);
            }
          };

          const done = () => {
            if (finished || mySession !== activeSessionId) return;
            finished = true;
            stopProgressLoop();
            setActiveUtterance(null);
            if (activeFallbackTimer) {
              clearTimeout(activeFallbackTimer);
              activeFallbackTimer = null;
            }
            if (onProgress) onProgress(1);
            if (onEnd) onEnd();
          };

          const handleEndOrError = () => {
            if (mySession !== activeSessionId || finished) return;
            if (!started || Date.now() - startTs < 500) {
              fireStartOnce();
              if (activeFallbackTimer) clearTimeout(activeFallbackTimer);
              const safeMs = Math.min(8500, Math.max(3000, estMs));
              activeFallbackTimer = setTimeout(done, safeMs);
            } else {
              done();
            }
          };

          utter.onstart = fireStartOnce;
          utter.onboundary = (ev) => {
            if (mySession !== activeSessionId || finished) return;
            if (!started) fireStartOnce();
            if (typeof ev?.charIndex === 'number' && cleanText.length > 0 && onProgress) {
              onProgress(Math.max(0.02, Math.min(0.98, ev.charIndex / cleanText.length)));
            }
          };
          utter.onend = handleEndOrError;
          utter.onerror = handleEndOrError;

          setTimeout(() => {
            if (!started && !finished && mySession === activeSessionId) {
              fireStartOnce();
            }
          }, 220);

          activeFallbackTimer = setTimeout(done, estMs + 3500);
          synth.speak(utter);
        };

        activeSpeakDelayTimer = setTimeout(speakNow, 45);
        return;
      }
    } catch {
      // Fall through to timed reading fallback
    }
  }

  // 3. Timed visual animation fallback (ZERO robotic SAPI voice ever!)
  if (onProvider) {
    onProvider(lastTtsFailureReason === 'rate-limited' ? 'rate-limited' : 'silent-timer');
  }
  const startTs = Date.now();
  const estMs = Math.max(2600, Math.min(11000, Math.round((cleanText.length * 60) / (Number(rate) || 1))));
  if (onStart) onStart();
  if (onProgress) onProgress(0.02);
  const pumpSilent = () => {
    if (mySession !== activeSessionId) return;
    const p = Math.max(0.02, Math.min(0.98, (Date.now() - startTs) / estMs));
    if (onProgress) onProgress(p);
    if (p < 0.98 && typeof requestAnimationFrame === 'function') {
      activeProgressRaf = requestAnimationFrame(pumpSilent);
    }
  };
  if (typeof requestAnimationFrame === 'function') {
    activeProgressRaf = requestAnimationFrame(pumpSilent);
  }
  activeFallbackTimer = setTimeout(() => {
    stopProgressLoop();
    activeFallbackTimer = null;
    if (mySession === activeSessionId) {
      if (onProgress) onProgress(1);
      if (onEnd) onEnd();
    }
  }, estMs);
}
