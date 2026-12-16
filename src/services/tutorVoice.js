// Human Egyptian Arabic Voice Controller for Shantat Al-Tafawuq AI Tutor
// Priority:
//   1. Cloud Human Neural Voice via /api/tts (Azure ar-EG-ShakirNeural / ar-EG-SalmaNeural, Gemini TTS, or ElevenLabs)
//   2. High-quality Online Natural Browser Voices (Microsoft Shakir/Salma Online Natural in Edge, Google العربية in Chrome)
//   3. Graceful timed animation fallback if no voice is available

import { PUBLIC_APP_URL } from './appBackend';

let activeFallbackTimer = null;
let activeAudioEl = null;
let activeSessionId = 0;

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

export function stopTutorSpeech() {
  activeSessionId += 1;
  if (activeFallbackTimer) {
    clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {}
    activeAudioEl = null;
  }
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser speech cancel errors
  }
}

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

  // 2. Any Neural/Online Arabic voice
  const anyNatural = arVoices.find((v) => /natural|online|neural|google/i.test(v.name || ''));
  if (anyNatural) return anyNatural;

  // 3. Any ar-EG voice
  const anyEg = arVoices.find((v) => /ar[-_]eg/i.test(v.lang || ''));
  if (anyEg) return anyEg;

  return arVoices[0];
}

// Normalize scientific formulas & symbols into natural spoken Egyptian Arabic
export function normalizeArabicMathSpeech(raw = '') {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s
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

export async function speakTutorText(text, { voice = 'shakir', rate = 1, onStart, onEnd, onProvider } = {}) {
  stopTutorSpeech();
  const mySession = activeSessionId;
  const cleanText = normalizeArabicMathSpeech(text);
  if (!cleanText) {
    if (onEnd) onEnd();
    return;
  }

  // 1. Try Cloud Human Egyptian Arabic TTS first (/api/tts)
  if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
    try {
      const res = await fetch(`${PUBLIC_APP_URL}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voice, rate }),
      });
      if (mySession !== activeSessionId) return;
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.audioBase64) {
          const audio = new window.Audio(`data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`);
          audio.playbackRate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
          activeAudioEl = audio;
          if (onProvider) onProvider(data.provider || 'cloud-egyptian');
          audio.onplay = () => {
            if (mySession === activeSessionId && onStart) onStart();
          };
          audio.onended = () => {
            if (mySession === activeSessionId) {
              activeAudioEl = null;
              if (onEnd) onEnd();
            }
          };
          audio.onerror = () => {
            if (mySession === activeSessionId) {
              activeAudioEl = null;
              if (onEnd) onEnd();
            }
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // Fall through cleanly to browser voice
    }
  }

  if (mySession !== activeSessionId) return;

  // 2. Browser Natural Arabic Voice Fallback
  if (isSpeechSupported()) {
    try {
      const utter = new window.SpeechSynthesisUtterance(cleanText);
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const chosen = pickBestEgyptianVoice(voices, voice);
      if (chosen) {
        utter.voice = chosen;
        utter.lang = chosen.lang;
        const isNatural = /natural|online|neural|google/i.test(chosen.name || '');
        if (onProvider) onProvider(isNatural ? 'browser-natural' : 'browser-local');
      } else {
        utter.lang = 'ar-EG';
        if (onProvider) onProvider('browser-local');
      }
      utter.rate = Math.max(0.75, Math.min(1.5, Number(rate) || 1));
      utter.pitch = voice === 'salma' ? 1.08 : 0.98;

      let finished = false;
      const done = () => {
        if (finished || mySession !== activeSessionId) return;
        finished = true;
        if (activeFallbackTimer) {
          clearTimeout(activeFallbackTimer);
          activeFallbackTimer = null;
        }
        if (onEnd) onEnd();
      };

      utter.onstart = () => {
        if (mySession === activeSessionId && onStart) onStart();
      };
      utter.onend = done;
      utter.onerror = done;

      const estMs = Math.max(2500, Math.min(25000, Math.round((cleanText.length * 75) / (utter.rate || 1))));
      activeFallbackTimer = setTimeout(done, estMs + 2500);

      if (onStart) onStart();
      window.speechSynthesis.speak(utter);
      return;
    } catch {
      // Fall through to timed reading fallback
    }
  }

  // 3. Timed reading animation fallback
  if (onProvider) onProvider('silent-timer');
  if (onStart) onStart();
  const estMs = Math.max(2200, Math.min(12000, Math.round((cleanText.length * 60) / (Number(rate) || 1))));
  activeFallbackTimer = setTimeout(() => {
    activeFallbackTimer = null;
    if (mySession === activeSessionId && onEnd) onEnd();
  }, estMs);
}
