// Arabic Voice Controller for Shantat Al-Tafawuq AI Tutor Pilot
// Uses Web Speech API (ar-EG / ar) when available, with a graceful timed fallback
// so the animated Mascot always synchronizes cleanly even if device TTS voices are absent.

let activeFallbackTimer = null;

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

export function stopTutorSpeech() {
  if (activeFallbackTimer) {
    clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser speech cancel errors
  }
}

export function speakTutorText(text, { rate = 1, onStart, onEnd } = {}) {
  stopTutorSpeech();
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    if (onEnd) onEnd();
    return;
  }

  if (isSpeechSupported()) {
    try {
      const utter = new window.SpeechSynthesisUtterance(cleanText);
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const egVoice =
        voices.find((v) => /ar[-_]EG/i.test(v.lang)) ||
        voices.find((v) => /^ar/i.test(v.lang));
      if (egVoice) utter.voice = egVoice;
      utter.lang = egVoice?.lang || 'ar-EG';
      utter.rate = Math.max(0.75, Math.min(1.6, Number(rate) || 1));
      utter.pitch = 1.04;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (activeFallbackTimer) {
          clearTimeout(activeFallbackTimer);
          activeFallbackTimer = null;
        }
        if (onEnd) onEnd();
      };

      utter.onstart = () => {
        if (onStart) onStart();
      };
      utter.onend = done;
      utter.onerror = done;

      // Safety fallback in case a mobile browser stalls onend
      const estMs = Math.max(2500, Math.min(25000, Math.round((cleanText.length * 75) / (utter.rate || 1))));
      activeFallbackTimer = setTimeout(done, estMs + 2500);

      if (onStart) onStart();
      window.speechSynthesis.speak(utter);
      return;
    } catch {
      // Fall through to timed reading fallback
    }
  }

  // Timed reading animation fallback (when native/headless browser has no SpeechSynthesis)
  if (onStart) onStart();
  const estMs = Math.max(2200, Math.min(12000, Math.round((cleanText.length * 60) / (Number(rate) || 1))));
  activeFallbackTimer = setTimeout(() => {
    activeFallbackTimer = null;
    if (onEnd) onEnd();
  }, estMs);
}
