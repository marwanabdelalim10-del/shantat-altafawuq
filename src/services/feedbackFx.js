import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Original lightweight synthesized Web Audio chimes (zero third-party or look-alike audio files)
function playWebTone(notes = []) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    let offset = ctx.currentTime;
    for (const { freq, dur, vol = 0.08 } of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, offset);
      gain.gain.setValueAtTime(vol, offset);
      gain.gain.exponentialRampToValueAtTime(0.001, offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(offset);
      osc.stop(offset + dur);
      offset += dur * 0.85;
    }
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    // Audio playback blocked or unavailable — fail silently
  }
}

export function triggerSelectionHaptic(fxSettings = {}) {
  if (fxSettings.haptics === false) return;
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
}

export function triggerAnswerFeedback(isCorrect, fxSettings = {}) {
  if (fxSettings.haptics !== false && Platform.OS !== 'web') {
    Haptics.notificationAsync(
      isCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error
    ).catch(() => {});
  }
  if (fxSettings.sound !== false) {
    if (isCorrect) {
      playWebTone([
        { freq: 523.25, dur: 0.11 }, // C5
        { freq: 659.25, dur: 0.16 }, // E5
      ]);
    } else {
      playWebTone([{ freq: 240, dur: 0.18, vol: 0.06 }]);
    }
  }
}
