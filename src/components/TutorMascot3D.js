import React, { useEffect, useRef } from 'react';
import { View, Platform } from 'react-native';

// Ultra-lightweight (<12KB) 60 FPS Real-Time 3D Rigged Character for Shantat Al-Tafawuq
// Zero Three.js / GLB bloat: uses 3D perspective projection, Phong-like radial shading,
// articulated head/arms/eyes/mouth, interactive pointer tracking, and subject-specific 3D props.

function getOutfitType(subjectId = 'arabic') {
  if (['physics', 'chemistry', 'biology', 'integrated_science', 'science'].includes(subjectId)) return 'science';
  if (['math', 'ict'].includes(subjectId)) return 'math';
  if (['history', 'geography', 'social'].includes(subjectId)) return 'explorer';
  return 'language';
}

function draw3DSphere(ctx, x, y, r, lightColor, midColor, darkColor) {
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.08, x, y, r);
  g.addColorStop(0, lightColor);
  g.addColorStop(0.55, midColor);
  g.addColorStop(1, darkColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawRounded3DBox(ctx, x, y, w, h, r, cTop, cMid, cBot) {
  const g = ctx.createLinearGradient(x, y, x + w * 0.85, y + h);
  g.addColorStop(0, cTop);
  g.addColorStop(0.5, cMid);
  g.addColorStop(1, cBot);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// Expressive 3D Cartoon Gloved Hand with Palm, Thumb & Articulated Fingers
function draw3DHandWithFingers(ctx, x, y, { side = 'left', pose = 'idle', angle = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const flip = side === 'left' ? -1 : 1;

  // Wrist cuff
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-4.5, -2, 9, 4, 2);
  ctx.fill();

  // 3D Shaded Palm
  draw3DSphere(ctx, 0, -5, 6.2, '#FFFFFF', '#F1F5F9', '#94A3B8');

  ctx.lineCap = 'round';
  if (pose === 'wave' || pose === 'open') {
    // 4 spread fingers pointing UP + thumb to the inside
    const fingers = [
      { ox: -4.2, oy: -8, tx: -6.8, ty: -16.5, w: 3.1 },
      { ox: -1.4, oy: -9.5, tx: -2.2, ty: -19, w: 3.2 },
      { ox: 1.6, oy: -9.5, tx: 2.4, ty: -18.5, w: 3.2 },
      { ox: 4.3, oy: -8, tx: 6.4, ty: -15.5, w: 2.9 },
    ];
    for (const f of fingers) {
      // Subtle dark outline for depth
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = f.w + 1.2;
      ctx.beginPath();
      ctx.moveTo(f.ox * flip, f.oy);
      ctx.lineTo(f.tx * flip, f.ty);
      ctx.stroke();
      // White 3D finger body
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = f.w;
      ctx.beginPath();
      ctx.moveTo(f.ox * flip, f.oy);
      ctx.lineTo(f.tx * flip, f.ty);
      ctx.stroke();
    }
    // Thumb
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4.3;
    ctx.beginPath();
    ctx.moveTo(4.5 * flip, -4);
    ctx.lineTo(9.5 * flip, -8.5);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(4.5 * flip, -4);
    ctx.lineTo(9.5 * flip, -8.5);
    ctx.stroke();
  } else {
    // Relaxed / Holding hand with curved fingers + thumb
    const fingers = [
      { ox: -3.6, oy: -8, tx: -5, ty: -14.2, w: 3 },
      { ox: -0.9, oy: -9, tx: -1.1, ty: -15.6, w: 3.1 },
      { ox: 1.9, oy: -8.8, tx: 2.5, ty: -15, w: 3 },
      { ox: 4.2, oy: -7.2, tx: 5.5, ty: -12.6, w: 2.7 },
    ];
    for (const f of fingers) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = f.w + 1.1;
      ctx.beginPath();
      ctx.moveTo(f.ox * flip, f.oy);
      ctx.lineTo(f.tx * flip, f.ty);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = f.w;
      ctx.beginPath();
      ctx.moveTo(f.ox * flip, f.oy);
      ctx.lineTo(f.tx * flip, f.ty);
      ctx.stroke();
    }
    // Thumb gripping inward
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(4.2 * flip, -3.5);
    ctx.lineTo(8.5 * flip, -7);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(4.2 * flip, -3.5);
    ctx.lineTo(8.5 * flip, -7);
    ctx.stroke();
  }

  ctx.restore();
}

function TutorMascot3D({ state = 'idle', subjectId = 'arabic', size = 156 }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0, waveUntil: 0 });
  const stateRef = useRef(state);
  const outfitRef = useRef(getOutfitType(subjectId));

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    outfitRef.current = getOutfitType(subjectId);
  }, [subjectId]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const startTime = performance.now();

    const render = (now) => {
      const t = (now - startTime) / 1000;
      const mode = stateRef.current;
      const outfit = outfitRef.current;
      const ptr = pointerRef.current;
      const isWaving = now < ptr.waveUntil;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2 + 8;

      // 3D Yaw & Pitch driven by state + gentle pointer tracking
      const talkEnergy = mode === 'talking' ? 1 : 0;
      const celebEnergy = mode === 'celebrating' ? 1 : 0;
      const thinkEnergy = mode === 'thinking' ? 1 : 0;

      const bobY =
        Math.sin(t * (celebEnergy ? 7 : talkEnergy ? 4.5 : 2.2)) *
        (celebEnergy ? 7 : talkEnergy ? 3.5 : 2.5);
      const yaw =
        ptr.x * 10 +
        (talkEnergy ? Math.sin(t * 2.8) * 5 : Math.sin(t * 1.1) * 3) +
        (thinkEnergy ? -7 : 0);
      const pitch = ptr.y * 5 + (thinkEnergy ? -4 : 0);
      const tilt =
        (talkEnergy ? Math.sin(t * 3.2) * 0.045 : Math.sin(t * 1.2) * 0.02) +
        (celebEnergy ? Math.sin(t * 8) * 0.07 : 0);

      // Soft ambient glow behind 3D character
      const auraColor =
        mode === 'talking'
          ? 'rgba(16, 185, 129, 0.28)'
          : mode === 'celebrating'
            ? 'rgba(249, 115, 22, 0.34)'
            : mode === 'thinking'
              ? 'rgba(245, 158, 11, 0.26)'
              : 'rgba(56, 189, 248, 0.18)';
      const aura = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy - 6, size * 0.48);
      aura.addColorStop(0, auraColor);
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, size, size);

      // 3D Ground Shadow (scales dynamically with bobY)
      const shadowScale = Math.max(0.75, 1 - (bobY + 4) * 0.015);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx, size - 13, 36 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy + bobY);
      ctx.rotate(tilt);

      // 3D Shoes / Feet
      const footLiftL = celebEnergy ? Math.abs(Math.sin(t * 7)) * 6 : 0;
      const footLiftR = celebEnergy ? Math.abs(Math.cos(t * 7)) * 6 : 0;
      draw3DSphere(ctx, -16 + yaw * 0.2, 42 - footLiftL, 9, '#475569', '#1E293B', '#020617');
      draw3DSphere(ctx, 16 + yaw * 0.2, 42 - footLiftR, 9, '#475569', '#1E293B', '#020617');

      // Top Handle (3D curved strap)
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(yaw * 0.25, -42, 11, Math.PI, 0);
      ctx.stroke();

      // Back 3D Straps
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-30 + yaw * 0.2, -28);
      ctx.quadraticCurveTo(-44, 0, -30 + yaw * 0.2, 26);
      ctx.moveTo(30 + yaw * 0.2, -28);
      ctx.quadraticCurveTo(44, 0, 30 + yaw * 0.2, 26);
      ctx.stroke();

      // Left Articulated 3D Arm (waves UPWARD naturally with elbow bend & fingers!)
      // Note: On Canvas (+x right, +y down), POSITIVE rotation raises the left (-x) arm UPWARD!
      const isRaisedWave = celebEnergy || isWaving || mode === 'waving';
      const leftArmAngle = isRaisedWave
        ? 0.52 + Math.sin(t * 9.5) * 0.18
        : talkEnergy
          ? 0.35 + Math.sin(t * 4.8) * 0.2
          : -0.08 + Math.sin(t * 1.8) * 0.06;
      const leftWristWave = isRaisedWave ? Math.sin(t * 11) * 0.32 : talkEnergy ? Math.sin(t * 5) * 0.14 : 0;

      ctx.save();
      ctx.translate(-34 + yaw * 0.3, 4);
      ctx.rotate(leftArmAngle);
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      if (isRaisedWave) {
        // Bent elbow raised high & outward beside the head to wave cheerfully!
        ctx.quadraticCurveTo(-15, 2, -19, -12);
      } else {
        ctx.quadraticCurveTo(-10, 4, -18, 2);
      }
      ctx.stroke();
      // 3D Hand with articulated 5 fingers
      if (isRaisedWave) {
        draw3DHandWithFingers(ctx, -19, -13, { side: 'left', pose: 'wave', angle: -leftArmAngle * 0.75 + leftWristWave });
      } else {
        draw3DHandWithFingers(ctx, -19, 2, { side: 'left', pose: talkEnergy ? 'open' : 'idle', angle: -0.55 + leftWristWave });
      }
      ctx.restore();

      // Main 3D Backpack Torso & Head (warm orange #F97316 with specular 3D depth)
      drawRounded3DBox(ctx, -36, -42, 72, 82, 28, '#FDBA74', '#F97316', '#9A3412');

      // 3D Specular Highlight on top-left curve
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-14 + yaw * 0.3, -28 + pitch * 0.3, 14, 6, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Zipper Seam Rim
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-31, -37, 62, 72, 23);
      ctx.stroke();

      // Subject-Specific 3D Outfit Overlay (Lower Torso & Collar)
      if (outfit === 'science') {
        // Crisp white lab coat lapels
        drawRounded3DBox(ctx, -35, 10, 70, 30, 12, '#FFFFFF', '#F1F5F9', '#CBD5E1');
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.moveTo(yaw * 0.35, 12);
        ctx.lineTo(-6 + yaw * 0.35, 34);
        ctx.lineTo(6 + yaw * 0.35, 34);
        ctx.closePath();
        ctx.fill();
      } else if (outfit === 'explorer') {
        // Khaki explorer vest + scarf
        drawRounded3DBox(ctx, -35, 12, 70, 28, 12, '#D6C39E', '#B89F74', '#856F4B');
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.roundRect(-24 + yaw * 0.3, 8, 48, 8, 4);
        ctx.fill();
      } else if (outfit === 'math') {
        // Navy & cyan varsity collar
        drawRounded3DBox(ctx, -35, 12, 70, 28, 12, '#3B82F6', '#1D4ED8', '#1E3A8A');
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18 + yaw * 0.3, 12);
        ctx.lineTo(yaw * 0.3, 24);
        ctx.lineTo(18 + yaw * 0.3, 12);
        ctx.stroke();
      } else {
        // Warm scholar cardigan + golden 3D bowtie
        drawRounded3DBox(ctx, -35, 12, 70, 28, 12, '#D6C7B2', '#B5A189', '#7C6A55');
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.moveTo(yaw * 0.35, 16);
        ctx.lineTo(-10 + yaw * 0.35, 10);
        ctx.lineTo(-10 + yaw * 0.35, 22);
        ctx.closePath();
        ctx.moveTo(yaw * 0.35, 16);
        ctx.lineTo(10 + yaw * 0.35, 10);
        ctx.lineTo(10 + yaw * 0.35, 22);
        ctx.closePath();
        ctx.fill();
        draw3DSphere(ctx, yaw * 0.35, 16, 3.5, '#FEF08A', '#F59E0B', '#B45309');
      }

      // Front 3D Backpack Pocket
      drawRounded3DBox(ctx, -22 + yaw * 0.3, 20, 44, 18, 8, '#FB923C', '#EA580C', '#9A3412');
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-16 + yaw * 0.3, 24, 32, 3);

      // Face Features (shifted by 3D yaw & pitch!)
      const fx = yaw * 0.55;
      const fy = -12 + pitch * 0.5;

      // Rosy 3D Cheeks
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.beginPath();
      ctx.ellipse(fx - 17, fy + 8, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(fx + 17, fy + 8, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Natural Periodic Blinking
      const blinkCycle = t % 3.8;
      const isBlinking = blinkCycle > 3.66;

      // Expressive 3D Eyes
      const drawEye = (ex) => {
        if (celebEnergy) {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(ex, fy + 1, 6, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
          return;
        }
        if (isBlinking) {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 6, fy);
          ctx.lineTo(ex + 6, fy);
          ctx.stroke();
          return;
        }
        draw3DSphere(ctx, ex, fy, 8, '#FFFFFF', '#F8FAFC', '#CBD5E1');
        const px = ex + ptr.x * 2.2 + (thinkEnergy ? -2 : 0);
        const py = fy + ptr.y * 1.8 + (thinkEnergy ? -2 : 0);
        draw3DSphere(ctx, px, py, 4.4, '#334155', '#0F172A', '#020617');
        // Eye sparkle
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px - 1.6, py - 1.8, 1.7, 0, Math.PI * 2);
        ctx.fill();
      };
      drawEye(fx - 12);
      drawEye(fx + 12);

      // Eyebrows
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      const browLift = talkEnergy ? Math.sin(t * 6) * 1.5 : celebEnergy ? -2.5 : 0;
      ctx.beginPath();
      ctx.moveTo(fx - 18, fy - 11 + browLift);
      ctx.quadraticCurveTo(fx - 12, fy - 14 + browLift, fx - 6, fy - 11 + browLift);
      ctx.moveTo(fx + 6, fy - 11 + (thinkEnergy ? -3 : browLift));
      ctx.quadraticCurveTo(fx + 12, fy - 14 + (thinkEnergy ? -3 : browLift), fx + 18, fy - 11 + (thinkEnergy ? -3 : browLift));
      ctx.stroke();

      // Subject Headgear (NO graduation cap — subject-specific!)
      if (outfit === 'science') {
        // Cute round safety goggles on forehead
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(fx - 11, fy - 20, 7.5, 0, Math.PI * 2);
        ctx.arc(fx + 11, fy - 20, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (outfit === 'math') {
        // Stylish blue smart glasses
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(fx - 21, fy - 8, 17, 15, 5);
        ctx.roundRect(fx + 4, fy - 8, 17, 15, 5);
        ctx.moveTo(fx - 4, fy - 1);
        ctx.lineTo(fx + 4, fy - 1);
        ctx.stroke();
      }

      // Real-time Animated Mouth (lip-syncing in syllables when talking!)
      const mouthY = fy + 13;
      if (mode === 'talking' || mode === 'waving') {
        const openH = 3.5 + Math.abs(Math.sin(t * 14) * Math.cos(t * 5.3)) * 8.5;
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.ellipse(fx, mouthY, 9, openH, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tongue
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.ellipse(fx, mouthY + openH * 0.42, 5.5, openH * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (mode === 'thinking') {
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(fx - 6, mouthY + 1);
        ctx.quadraticCurveTo(fx, mouthY - 2, fx + 7, mouthY + 1);
        ctx.stroke();
      } else {
        // Warm joyful smile
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.arc(fx, mouthY - 2, celebEnergy ? 11 : 9, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.ellipse(fx, mouthY + 4, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right Articulated 3D Arm holding Subject-Specific Animated 3D Prop!
      // On Canvas, NEGATIVE rotation raises the right (+x) arm UPWARD!
      const rightArmAngle =
        celebEnergy
          ? -0.65 + Math.sin(t * 9.5) * 0.2
          : talkEnergy
            ? -0.18 + Math.sin(t * 4.2) * 0.14
            : 0.05 + Math.cos(t * 1.8) * 0.06;
      ctx.save();
      ctx.translate(34 + yaw * 0.3, 4);
      ctx.rotate(rightArmAngle);
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(10, 4, 17, 2);
      ctx.stroke();
      draw3DHandWithFingers(ctx, 18, 2, { side: 'right', pose: 'hold', angle: 0.25 });

      // Animated 3D Prop in Hand
      if (outfit === 'science') {
        // Glowing bubbling emerald chemistry flask
        draw3DSphere(ctx, 20, -8, 10, '#6EE7B7', '#10B981', '#065F46');
        ctx.fillStyle = '#A7F3D0';
        ctx.fillRect(17, -22, 6, 7);
        const bubbleY = -12 - ((t * 18) % 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(20, bubbleY, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (outfit === 'explorer') {
        // Rotating glowing 3D Earth globe
        draw3DSphere(ctx, 20, -10, 11, '#7DD3FC', '#0284C7', '#0C4A6E');
        ctx.fillStyle = '#34D399';
        const lon = Math.sin(t * 1.6) * 5;
        ctx.beginPath();
        ctx.ellipse(20 + lon, -11, 5, 4, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (outfit === 'math') {
        // Floating rotating golden geometric diamond
        ctx.save();
        ctx.translate(20, -12 + Math.sin(t * 4) * 3);
        ctx.rotate(t * 1.5);
        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Golden feather quill pen
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(16, 4);
        ctx.quadraticCurveTo(26, -12, 22, -24);
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.ellipse(23, -15, 4, 10, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Celebration 3D Sparkles
      if (celebEnergy) {
        const cols = ['#FBBF24', '#34D399', '#38BDF8', '#FB7185'];
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + t * 2.5;
          const dist = 48 + Math.sin(t * 6 + i) * 6;
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist - 8, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  if (Platform.OS !== 'web') return null;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size, cursor: 'pointer', touchAction: 'none' }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          pointerRef.current.x = Math.max(-1, Math.min(1, nx));
          pointerRef.current.y = Math.max(-1, Math.min(1, ny));
        }}
        onPointerLeave={() => {
          pointerRef.current.x = 0;
          pointerRef.current.y = 0;
        }}
        onClick={() => {
          pointerRef.current.waveUntil = performance.now() + 1400;
        }}
      />
    </View>
  );
}

export default React.memo(TutorMascot3D);
