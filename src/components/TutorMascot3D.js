import React, { useEffect, useRef } from 'react';
import { View, Image, Platform } from 'react-native';

const MASCOT_IMG = require('../../assets/mascot-3d.png');

// Supported emotions / states:
//   'idle' | 'normal'  -> calm friendly glowing eyes (عادي)
//   'happy' | 'celebrating' -> joyful bounce + bright cyan-gold sparkles (فرحان)
//   'sad'              -> soft downturned blue eyes + gentle droop (حزين)
//   'angry' | 'strict' -> sharp determined coral-amber eyes + intense glow (عصبي / حازم)
//   'talking'          -> lively pulsing eyes + rhythmic neural spark (بيشرح)
//   'thinking' | 'listening' -> curious eyes + scanning dots (بيفكر)

function normalizeEmotion(state = 'idle', mood = 'calm') {
  const s = String(state || 'idle').toLowerCase();
  const m = String(mood || 'calm').toLowerCase();
  if (s === 'celebrating' || s === 'happy' || s === 'joy' || s === 'excited') return 'happy';
  if (s === 'sad' || s === 'wrong' || s === 'sorry' || s === 'upset') return 'sad';
  if (s === 'angry' || s === 'strict' || s === 'mad' || s === 'stern') return 'angry';
  if (s === 'talking' || s === 'speaking') return 'talking';
  if (s === 'thinking' || s === 'listening') return 'thinking';
  if (m === 'strict' || m === 'angry') return 'angry';
  if (m === 'fun' || m === 'happy') return 'happy';
  return 'normal';
}

function getEffectiveMood(state = 'idle', mood = 'calm') {
  const s = String(state || 'idle').toLowerCase();
  const m = String(mood || 'calm').toLowerCase();
  if (s === 'angry' || s === 'strict' || s === 'mad' || s === 'stern' || m === 'strict' || m === 'angry') {
    return 'strict';
  }
  if (s === 'happy' || s === 'celebrating' || s === 'joy' || m === 'fun' || m === 'happy') {
    return 'fun';
  }
  return 'calm';
}

function getEmotionPalette(emotion) {
  switch (emotion) {
    case 'happy':
      return {
        eyeStart: '#67E8F9',
        eyeEnd: '#FDE047',
        aura: 'rgba(250, 204, 21, 0.34)',
        sparkCore: '#FDE047',
        sparkGlow: 'rgba(103, 232, 249, 0.72)',
        trace: '#67E8F9',
        visorRim: 'rgba(253, 224, 71, 0.45)',
      };
    case 'sad':
      return {
        eyeStart: '#93C5FD',
        eyeEnd: '#818CF8',
        aura: 'rgba(96, 165, 250, 0.24)',
        sparkCore: '#93C5FD',
        sparkGlow: 'rgba(96, 165, 250, 0.48)',
        trace: '#60A5FA',
        visorRim: 'rgba(147, 197, 253, 0.35)',
      };
    case 'angry':
      return {
        eyeStart: '#FB7185',
        eyeEnd: '#FBBF24',
        aura: 'rgba(244, 63, 94, 0.32)',
        sparkCore: '#FB7185',
        sparkGlow: 'rgba(251, 191, 36, 0.68)',
        trace: '#FB923C',
        visorRim: 'rgba(251, 113, 133, 0.52)',
      };
    case 'talking':
      return {
        eyeStart: '#67E8F9',
        eyeEnd: '#C084FC',
        aura: 'rgba(139, 92, 246, 0.32)',
        sparkCore: '#E879F9',
        sparkGlow: 'rgba(34, 211, 238, 0.72)',
        trace: '#22D3EE',
        visorRim: 'rgba(196, 181, 253, 0.45)',
      };
    case 'thinking':
      return {
        eyeStart: '#A5F3FC',
        eyeEnd: '#FBBF24',
        aura: 'rgba(56, 189, 248, 0.26)',
        sparkCore: '#FBBF24',
        sparkGlow: 'rgba(165, 243, 252, 0.62)',
        trace: '#A5B4FC',
        visorRim: 'rgba(165, 243, 252, 0.38)',
      };
    default:
      return {
        eyeStart: '#67E8F9',
        eyeEnd: '#A78BFA',
        aura: 'rgba(139, 92, 246, 0.26)',
        sparkCore: '#67E8F9',
        sparkGlow: 'rgba(196, 181, 253, 0.65)',
        trace: '#67E8F9',
        visorRim: 'rgba(196, 181, 253, 0.34)',
      };
  }
}

function drawFourPointSpark(ctx, cx, cy, outerR, innerR, color) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawIridescentRim(ctx, x, y, w, h, r) {
  const grad = ctx.createLinearGradient(x, y + h, x + w, y);
  grad.addColorStop(0, '#38BDF8');
  grad.addColorStop(0.32, '#A78BFA');
  grad.addColorStop(0.65, '#F472B6');
  grad.addColorStop(1, '#FDE047');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
}

function drawZipperPull(ctx, x, y, angle = 0.22) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(-4, 0, 4, 15);
  g.addColorStop(0, '#FDE68A');
  g.addColorStop(0.55, '#F59E0B');
  g.addColorStop(1, '#B45309');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-3.6, 0, 7.2, 13.5, 3);
  ctx.fill();
  ctx.fillStyle = '#4C1D95';
  ctx.beginPath();
  ctx.roundRect(-1.5, 6.5, 3, 4.2, 1.2);
  ctx.fill();
  ctx.restore();
}

function drawNeuralPocket(ctx, cx, cy, t, palette, emotion) {
  const pulse = 0.72 + Math.sin(t * (emotion === 'talking' || emotion === 'happy' ? 6 : 2.6)) * 0.28;

  // Pocket base (frosted glass lavender)
  const px = cx - 44;
  const py = cy;
  const pw = 88;
  const ph = 52;

  const pg = ctx.createLinearGradient(px, py, px + pw, py + ph);
  pg.addColorStop(0, '#A78BFA');
  pg.addColorStop(0.52, '#7C3AED');
  pg.addColorStop(1, '#6D28D9');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  ctx.fill();

  // Inner glass highlight border
  drawIridescentRim(ctx, px + 2, py + 2, pw - 4, ph - 4, 14);

  // Gloss top sheen
  const sheen = ctx.createLinearGradient(px, py, px, py + 20);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(px + 3, py + 3, pw - 6, 20, 12);
  ctx.fill();

  // Symmetrical neural circuit traces
  const midY = py + ph * 0.52;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.trace;
  ctx.globalAlpha = 0.65 + pulse * 0.3;

  const tracePairs = [
    [-1, -13],
    [-1, 0],
    [-1, 13],
    [1, -13],
    [1, 0],
    [1, 13],
  ];
  for (const [dir, dy] of tracePairs) {
    const startX = cx + dir * 13;
    const elbowX = cx + dir * 24;
    const endX = cx + dir * (dy === 0 ? 33 : 29);
    const endY = midY + dy;
    ctx.beginPath();
    ctx.moveTo(startX, midY + dy * 0.25);
    if (dy !== 0) {
      ctx.lineTo(elbowX, midY + dy * 0.25);
      ctx.lineTo(elbowX + dir * 3, endY);
    }
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(endX, endY, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = dy === 0 ? '#FDE047' : palette.trace;
    ctx.fill();
  }
  ctx.restore();

  // Central glowing 4-point AI spark
  ctx.save();
  ctx.shadowColor = palette.sparkGlow;
  ctx.shadowBlur = 12 * pulse;
  const sparkGrad = ctx.createLinearGradient(cx - 12, midY - 12, cx + 12, midY + 12);
  sparkGrad.addColorStop(0, '#FDE047');
  sparkGrad.addColorStop(0.5, '#67E8F9');
  sparkGrad.addColorStop(1, '#F472B6');
  const outer = (emotion === 'happy' ? 14.5 : 12.8) + pulse * 1.4;
  drawFourPointSpark(ctx, cx, midY, outer, outer * 0.36, sparkGrad);
  ctx.restore();

  // Pocket gold zipper pull on the left
  drawZipperPull(ctx, px + 4, py + 15, 0.08);
}

function drawTalkingMouth(ctx, cx, my, t, mood) {
  // Smooth rhythmic syllable lip-sync wave
  const wave = Math.abs(Math.sin(t * 11.5)) * 0.65 + Math.abs(Math.sin(t * 19.3 + 0.8)) * 0.35;
  const openH = Math.max(3.2, 3.2 + wave * (mood === 'fun' ? 8.2 : mood === 'strict' ? 6.2 : 6.8));
  const halfW = mood === 'fun' ? 11.5 : mood === 'strict' ? 9.5 : 10.2;

  ctx.save();
  if (mood === 'fun') {
    // Cheerful open laughing talking mouth
    ctx.beginPath();
    ctx.moveTo(cx - halfW, my - 2);
    ctx.quadraticCurveTo(cx, my - 3.5, cx + halfW, my - 2);
    ctx.quadraticCurveTo(cx + halfW * 0.85, my + openH + 2.5, cx, my + openH + 3.2);
    ctx.quadraticCurveTo(cx - halfW * 0.85, my + openH + 2.5, cx - halfW, my - 2);
    ctx.closePath();
    ctx.fill();
  } else if (mood === 'strict') {
    // Determined sharp talking mouth
    ctx.beginPath();
    ctx.roundRect(cx - halfW, my - openH * 0.42 + 1.2, halfW * 2, openH * 0.88, 3.5);
    ctx.fill();
  } else {
    // Friendly rounded oval talking lips
    ctx.beginPath();
    ctx.ellipse(cx, my + 1.5, halfW, openH * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVisorEyes(ctx, cx, cy, t, lookX, lookY, emotion, palette, mood = 'calm') {
  const vx = cx - 49;
  const vy = cy;
  const vw = 98;
  const vh = 54;

  // Glossy curved bezel
  const bezelGrad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
  bezelGrad.addColorStop(0, '#EDE9FE');
  bezelGrad.addColorStop(1, '#7C3AED');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.roundRect(vx - 3, vy - 3, vw + 6, vh + 6, 22);
  ctx.fill();

  // Obsidian-indigo glass screen
  const screenGrad = ctx.createRadialGradient(cx, vy + 10, 6, cx, vy + vh * 0.6, vw * 0.7);
  screenGrad.addColorStop(0, '#1E1B4B');
  screenGrad.addColorStop(0.55, '#0F0E26');
  screenGrad.addColorStop(1, '#070617');
  ctx.fillStyle = screenGrad;
  ctx.beginPath();
  ctx.roundRect(vx, vy, vw, vh, 19);
  ctx.fill();

  // Subtle rim glow matching current emotion
  ctx.strokeStyle = palette.visorRim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(vx + 1, vy + 1, vw - 2, vh - 2, 18);
  ctx.stroke();

  // Diagonal glass reflection
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(vx, vy, vw, vh, 19);
  ctx.clip();
  const ref = ctx.createLinearGradient(vx + 6, vy, vx + 48, vy + 36);
  ref.addColorStop(0, 'rgba(255,255,255,0.22)');
  ref.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  ref.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ref;
  ctx.beginPath();
  ctx.ellipse(vx + 26, vy + 12, 34, 15, -0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eye positioning with subtle pointer tracking
  const eyeCenterY = vy + vh * 0.44 + lookY * 2.2;
  const mouthY = vy + vh * 0.74;
  const eyeOffsetX = 21;
  const lx = cx - eyeOffsetX + lookX * 4;
  const rx = cx + eyeOffsetX + lookX * 4;

  // Periodic natural blink in normal/thinking modes
  const blinkPhase = t % 4.4;
  const isBlinking = (emotion === 'normal' || emotion === 'thinking') && blinkPhase > 4.18;

  const eyeGrad = ctx.createLinearGradient(lx - 12, eyeCenterY, rx + 12, eyeCenterY);
  eyeGrad.addColorStop(0, palette.eyeStart);
  eyeGrad.addColorStop(1, palette.eyeEnd);

  ctx.save();
  ctx.strokeStyle = eyeGrad;
  ctx.fillStyle = eyeGrad;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = palette.eyeStart;
  ctx.shadowBlur = emotion === 'angry' || emotion === 'happy' || mood === 'strict' ? 14 : 10;

  if (isBlinking) {
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(lx - 9, eyeCenterY);
    ctx.lineTo(lx + 9, eyeCenterY);
    ctx.moveTo(rx - 9, eyeCenterY);
    ctx.lineTo(rx + 9, eyeCenterY);
    ctx.stroke();
    // Soft resting mouth during blink
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, mouthY - 3, 7, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  } else if (emotion === 'happy') {
    // Joyful laughing ^ ^ curved eyes + glowing cheeks + wide laugh mouth
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.arc(lx, eyeCenterY + 5, 10.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeCenterY + 5, 10.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.ellipse(lx - 13, eyeCenterY + 10, 6.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 13, eyeCenterY + 10, 6.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big cheerful laughing D-shaped mouth
    ctx.shadowBlur = 8;
    ctx.fillStyle = eyeGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 11.5, mouthY - 3);
    ctx.quadraticCurveTo(cx, mouthY - 4.5, cx + 11.5, mouthY - 3);
    ctx.quadraticCurveTo(cx + 9, mouthY + 8.5, cx, mouthY + 9);
    ctx.quadraticCurveTo(cx - 9, mouthY + 8.5, cx - 11.5, mouthY - 3);
    ctx.closePath();
    ctx.fill();
  } else if (emotion === 'sad') {
    // Soft droopy downturned eyes + tiny glowing teardrop + sad mouth
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.arc(lx, eyeCenterY - 4, 9.2, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeCenterY - 4, 9.2, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();

    // Sad downturned mouth
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cx, mouthY + 6.5, 8.5, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Animated tiny teardrop shimmer
    const dropY = eyeCenterY + 6 + ((t * 14) % 9);
    const dropAlpha = 1 - ((t * 14) % 9) / 9;
    ctx.globalAlpha = dropAlpha * 0.9;
    ctx.fillStyle = '#93C5FD';
    ctx.beginPath();
    ctx.arc(lx - 9, dropY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (emotion === 'angry') {
    // Fierce angled brows + intense eyes + firm stern frown
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(lx - 10, eyeCenterY - 7);
    ctx.lineTo(lx + 9, eyeCenterY - 1);
    ctx.moveTo(rx + 10, eyeCenterY - 7);
    ctx.lineTo(rx - 9, eyeCenterY - 1);
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(lx - 6.5, eyeCenterY + 1, 13, 7.6, 3.8);
    ctx.roundRect(rx - 6.5, eyeCenterY + 1, 13, 7.6, 3.8);
    ctx.fill();

    // Angry/strict grimace frown
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(cx - 11, mouthY + 4);
    ctx.lineTo(cx - 4, mouthY);
    ctx.lineTo(cx + 4, mouthY);
    ctx.lineTo(cx + 11, mouthY + 4);
    ctx.stroke();
  } else if (emotion === 'talking') {
    // Combine EYES with active mood (strict = angry brows while talking, fun = laughing eyes while talking!)
    if (mood === 'strict') {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lx - 10, eyeCenterY - 6.5);
      ctx.lineTo(lx + 9, eyeCenterY - 0.5);
      ctx.moveTo(rx + 10, eyeCenterY - 6.5);
      ctx.lineTo(rx - 9, eyeCenterY - 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(lx - 6.2, eyeCenterY + 1, 12.4, 7.4, 3.6);
      ctx.roundRect(rx - 6.2, eyeCenterY + 1, 12.4, 7.4, 3.6);
      ctx.fill();
    } else if (mood === 'fun') {
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.arc(lx, eyeCenterY + 5, 10, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, eyeCenterY + 5, 10, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(244, 114, 182, 0.38)';
      ctx.beginPath();
      ctx.ellipse(lx - 13, eyeCenterY + 10, 5.8, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(rx + 13, eyeCenterY + 10, 5.8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 12;
      ctx.fillStyle = eyeGrad;
    } else {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(lx, eyeCenterY + 4, 9.2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, eyeCenterY + 4, 9.2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    // Live animated lip-sync mouth synced to speech rhythm!
    drawTalkingMouth(ctx, cx, mouthY, t, mood);
  } else if (emotion === 'thinking') {
    // Curious asymmetric eye arcs + subtle pulsing dots
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.arc(lx, eyeCenterY + 2, 8.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeCenterY - 1, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 3; i += 1) {
      const active = Math.floor(t * 4) % 3 === i;
      ctx.globalAlpha = active ? 0.95 : 0.35;
      ctx.beginPath();
      ctx.arc(cx - 8 + i * 8, mouthY + 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Default friendly smiling cyan-lavender arcs + soft gentle smile
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(lx, eyeCenterY + 4, 9.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeCenterY + 4, 9.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, mouthY - 3, 7.6, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }
  ctx.restore();
}

function TutorMascot3D({ state = 'idle', mood = 'calm', size = 160 }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const stateRef = useRef(state);
  const moodRef = useRef(mood);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 220;
    const H = 220;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const onMove = (ev) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((ev.clientX - (rect.left + rect.width / 2)) / (rect.width * 1.8));
      const ny = ((ev.clientY - (rect.top + rect.height / 2)) / (rect.height * 1.8));
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = null;
    const startTs = performance.now();

    const render = (now) => {
      const t = (now - startTs) / 1000;
      const emotion = normalizeEmotion(stateRef.current, moodRef.current);
      const effectiveMood = getEffectiveMood(stateRef.current, moodRef.current);
      const palette = getEmotionPalette(
        emotion === 'talking'
          ? effectiveMood === 'strict'
            ? 'angry'
            : effectiveMood === 'fun'
              ? 'happy'
              : 'talking'
          : emotion
      );

      ctx.clearRect(0, 0, W, H);

      const lookX = pointerRef.current.x;
      const lookY = pointerRef.current.y;

      // Motion dynamics per emotion + active mood
      let floatY = Math.sin(t * 2.2) * 4.2;
      let tilt = Math.sin(t * 1.3) * 0.015;
      let shakeX = 0;
      if (emotion === 'happy' || (emotion === 'talking' && effectiveMood === 'fun')) {
        floatY = -Math.abs(Math.sin(t * 5.2)) * (emotion === 'talking' ? 7 : 9);
        tilt = Math.sin(t * 5.2) * 0.04;
      } else if (emotion === 'sad') {
        floatY = Math.sin(t * 1.2) * 2 + 4;
        tilt = -0.055;
      } else if (emotion === 'angry' || (emotion === 'talking' && effectiveMood === 'strict')) {
        floatY = Math.sin(t * 3.8) * 1.8;
        shakeX = Math.sin(t * 32) * (emotion === 'talking' ? 1.8 : 1.5);
        tilt = Math.sin(t * 16) * 0.018;
      } else if (emotion === 'talking') {
        floatY = Math.sin(t * 4.6) * 4.5;
        tilt = Math.sin(t * 3.1) * 0.028;
      }

      const cx = W / 2 + shakeX;
      const cy = H / 2 + 6 + floatY;

      // Soft ambient aura glow
      const auraGrad = ctx.createRadialGradient(cx, cy - 2, 16, cx, cy, 88);
      auraGrad.addColorStop(0, palette.aura);
      auraGrad.addColorStop(1, 'rgba(139,92,246,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.fill();

      // Ground soft shadow
      ctx.fillStyle = 'rgba(23, 19, 43, 0.16)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 14, 52 - floatY * 0.8, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      // Top carry handle
      ctx.strokeStyle = '#6D28D9';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -68, 17, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -69, 17, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Top shoulder straps peeking behind
      const drawStrap = (sx) => {
        ctx.save();
        ctx.translate(sx, -58);
        ctx.fillStyle = '#5B21B6';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 22, sx < 0 ? -0.35 : 0.35, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#A78BFA';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      };
      drawStrap(-33);
      drawStrap(33);

      // Side pockets
      const sideGrad = ctx.createLinearGradient(-76, -10, -54, 62);
      sideGrad.addColorStop(0, '#7C3AED');
      sideGrad.addColorStop(1, '#4C1D95');
      ctx.fillStyle = sideGrad;
      ctx.beginPath();
      ctx.roundRect(-72, 8, 22, 52, 11);
      ctx.roundRect(50, 8, 22, 52, 11);
      ctx.fill();

      // Main 3D rounded backpack shell
      const bodyGrad = ctx.createLinearGradient(-56, -72, 58, 72);
      bodyGrad.addColorStop(0, '#C4B5FD');
      bodyGrad.addColorStop(0.28, '#8B5CF6');
      bodyGrad.addColorStop(0.72, '#6D28D9');
      bodyGrad.addColorStop(1, '#4C1D95');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-58, -70, 116, 138, 42);
      ctx.fill();

      // Soft iridescent outer piping seam
      drawIridescentRim(ctx, -56, -68, 112, 134, 40);

      // Subtle glossy top highlight
      const topGloss = ctx.createLinearGradient(0, -68, 0, -24);
      topGloss.addColorStop(0, 'rgba(255,255,255,0.42)');
      topGloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = topGloss;
      ctx.beginPath();
      ctx.roundRect(-48, -64, 96, 44, 28);
      ctx.fill();

      // Main gold zipper pull on the left shoulder
      drawZipperPull(ctx, -59, -6, 0.25);

      // Visor screen with expressive emotion eyes & live lip-sync mouth
      drawVisorEyes(ctx, 0, -45, t, lookX, lookY, emotion, palette, effectiveMood);

      // Front pocket with neural spark & traces
      drawNeuralPocket(ctx, 0, 16, t, palette, emotion);

      ctx.restore();

      // Floating upper-right AI sparkles
      const spPulse = 0.8 + Math.sin(t * (emotion === 'happy' ? 8 : 3.2)) * 0.24;
      const sx1 = cx + 68 + lookX * 3;
      const sy1 = cy - 58 + Math.sin(t * 2.8) * 3;
      ctx.save();
      ctx.shadowColor = palette.sparkGlow;
      ctx.shadowBlur = 8;
      drawFourPointSpark(ctx, sx1, sy1, 10.5 * spPulse, 3.6 * spPulse, emotion === 'angry' ? '#FB7185' : '#A78BFA');
      drawFourPointSpark(ctx, sx1 + 14, sy1 + 17, 6.8 * spPulse, 2.3 * spPulse, '#FDE047');
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  if (Platform.OS !== 'web') {
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={MASCOT_IMG} style={{ width: size, height: size }} resizeMode="contain" />
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size, display: 'block', pointerEvents: 'none' }}
      />
    </View>
  );
}

export default React.memo(TutorMascot3D);
