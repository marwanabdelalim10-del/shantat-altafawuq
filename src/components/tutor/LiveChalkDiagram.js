import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';

/**
 * Dual-Scene 60 FPS Chalkboard Canvas:
 *   Right Half (الحياة الواقعية): Real-life visual chalk analogy (Car & Speedometer, Water Pipe, Mountain Tunnel, Air Bellows, Key Lens)
 *   Center Bridge: Glowing chalk transformation arrow (⟵ يعني في المنهج ⟵)
 *   Left Half (الرسم العلمي): Scientific curriculum diagram (Curve & Tangent, Circuit, Activation Energy, Lungs, 3-Pillar Map)
 *   Bottom Bar: 5-Second Hands-On Interactive Chalk Experiment ("جرّب بإيدك على السبورة")
 */

function pickDiagramKind(subjectId = '', title = '') {
  const subj = String(subjectId || '').trim().toLowerCase();
  if (subj === 'math') return 'math';
  if (subj === 'physics') return 'physics';
  if (subj === 'chemistry') return 'chemistry';
  if (subj === 'biology') return 'biology';
  if (subj && subj !== 'science' && subj !== 'integrated_science') return 'concept';

  const s = String(title || '').toLowerCase();
  if (/(اشتقاق|تفاضل|تكامل|مماس|دالة|منحنى|نهايات|مثلث)/.test(s)) return 'math';
  if (/(مقاومة|أوم|كيرشوف|تيار|دائرة|مغناطيس|جهد)/.test(s)) return 'physics';
  if (/(تفاعل|تنشيط|ألكان|عضوية|اتزان|كهربية|حفاز|انتقالية)/.test(s)) return 'chemistry';
  if (/(رئة|تنفس|دم|خلية|قلب|جهاز|دعامة|مناعة)/.test(s)) return 'biology';
  return 'concept';
}

function getInteractiveOptions(kind) {
  if (kind === 'math') {
    return [
      { id: 0, label: 'صعود (ميل موجب +)' },
      { id: 1, label: 'قمة الكوبري (الميل = 0)' },
      { id: 2, label: 'هبوط (ميل سالب -)' },
    ];
  }
  if (kind === 'physics') {
    return [
      { id: 0, label: 'سلك قياسي' },
      { id: 1, label: 'طوّل السلك L↑ (تيار أقل)' },
      { id: 2, label: 'وسّع المساحة A↑ (تيار أسرع)' },
    ];
  }
  if (kind === 'chemistry') {
    return [
      { id: 0, label: 'بدون عامل حفّاز' },
      { id: 1, label: '⚡ أضف عامل حفّاز (نفق الطاقة)' },
    ];
  }
  if (kind === 'biology') {
    return [
      { id: 0, label: 'شهيق (دخول O₂)' },
      { id: 1, label: 'زفير (خروج CO₂)' },
    ];
  }
  return [
    { id: 0, label: '١. المثال الواقعي' },
    { id: 1, label: '٢. القاعدة العلمية' },
    { id: 2, label: '٣. مفتاح الامتحان' },
  ];
}

function drawPartialLine(ctx, x1, y1, x2, y2, frac) {
  const f = Math.max(0, Math.min(1, frac));
  if (f <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
  ctx.stroke();
}

function drawArrow(ctx, x1, y1, x2, y2, color, frac) {
  const f = Math.max(0, Math.min(1, frac));
  if (f <= 0.02) return;
  const ex = x1 + (x2 - x1) * f;
  const ey = y1 + (y2 - y1) * f;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (f > 0.82) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 9;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - head * Math.cos(ang - 0.45), ey - head * Math.sin(ang - 0.45));
    ctx.lineTo(ex - head * Math.cos(ang + 0.45), ey - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCallout(ctx, text, x, y, color, alpha, fontSize = 14.5, noGlow = false) {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0.02 || !text) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `800 ${fontSize}px Cairo, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!noGlow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 4;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawDualStageHeaders(ctx, W, p) {
  drawCallout(ctx, '💡 في حياتنا اليومية', W * 0.77, 24, '#FDE047', p * 3, 14);
  drawCallout(ctx, '📐 على ورقة الامتحان', W * 0.24, 24, '#67E8F9', (p - 0.35) * 3, 14);

  // Center bridge transformation arrow (Right -> Left for Arabic RTL visual flow!)
  const bridgeP = Math.max(0, Math.min(1, (p - 0.32) * 3));
  if (bridgeP > 0.02) {
    drawArrow(ctx, W * 0.56, 165, W * 0.45, 165, '#C4B5FD', bridgeP);
    drawCallout(ctx, 'يُترجَم إلى', W * 0.505, 143, '#DDD6FE', bridgeP, 12.5);
  }
}

// 1. MATH: Car + Live Speedometer (Real Life) ⟵ Function Curve + Movable Tangent Slope (Science)
function drawMathCalculusDual(ctx, W, H, p, modeIdx) {
  drawDualStageHeaders(ctx, W, p);

  // --- RIGHT HALF: Real-life Car & Speedometer ---
  const rCx = W * 0.77;
  const rCy = 166;
  const lifeP = Math.max(0, Math.min(1, p * 2.4));

  if (lifeP > 0.02) {
    ctx.save();
    ctx.globalAlpha = lifeP;
    // Speedometer gauge arc
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rCx, rCy - 10, 56, Math.PI, 0, false);
    ctx.stroke();

    // Colored zones on speedometer
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rCx, rCy - 10, 48, Math.PI * 1.05, Math.PI * 1.95, false);
    ctx.stroke();

    // Needle angle based on interactive mode (0: climbing +, 1: peak 0, 2: descending -)
    const needleAngle = modeIdx === 0 ? -Math.PI * 0.25 : modeIdx === 1 ? -Math.PI * 0.5 : -Math.PI * 0.78;
    const nx = rCx + Math.cos(needleAngle) * 42;
    const ny = rCy - 10 + Math.sin(needleAngle) * 42;
    drawArrow(ctx, rCx, rCy - 10, nx, ny, '#FDE047', lifeP);

    // Chalk mini-car silhouette below gauge
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(rCx - 42, rCy + 20, 84, 24, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rCx - 24, rCy + 46, 8, 0, Math.PI * 2);
    ctx.arc(rCx + 24, rCy + 46, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const speedTxt =
      modeIdx === 0
        ? 'عدّاد اللحظة: صعود (+)'
        : modeIdx === 1
          ? 'عند القمة: الميل = صفر'
          : 'عدّاد اللحظة: هبوط (-)';
    drawCallout(ctx, speedTxt, rCx, H - 32, '#FDE047', lifeP, 13.5);
  }

  // --- LEFT HALF: Coordinate Axes + Parabola Curve + Live Tangent Line ---
  const sciP = Math.max(0, Math.min(1, (p - 0.36) * 2.1));
  if (sciP <= 0.02) return;

  const axX = 54;
  const axY = H - 52;
  const plotW = 290;
  const plotH = 195;

  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 2.2;
  drawPartialLine(ctx, axX, axY, axX + plotW, axY, sciP * 2.5);
  drawPartialLine(ctx, axX + 18, axY + 12, axX + 18, axY - plotH, sciP * 2.5);

  // Smooth hill curve: y = 4*u*(1-u)
  const curveFrac = Math.max(0, Math.min(1, (sciP - 0.15) * 1.8));
  const curvePt = (u) => {
    const x = axX + 34 + u * (plotW - 56);
    const hVal = 4 * u * (1 - u); // 0 -> 1 -> 0
    const y = axY - 22 - hVal * (plotH - 54);
    return { x, y, slope: 4 * (1 - 2 * u) };
  };

  if (curveFrac > 0) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3.4;
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    const steps = Math.floor(44 * curveFrac);
    for (let i = 0; i <= steps; i += 1) {
      const pt = curvePt(i / 44);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Tangent line at chosen u
  if (sciP > 0.55) {
    const u0 = modeIdx === 0 ? 0.22 : modeIdx === 1 ? 0.5 : 0.78;
    const center = curvePt(u0);
    // Screen dy/dx
    const dx = 62;
    const screenDy = -center.slope * 34;
    const tanColor = modeIdx === 0 ? '#34D399' : modeIdx === 1 ? '#FDE047' : '#FB7185';

    ctx.save();
    ctx.strokeStyle = tanColor;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.shadowColor = tanColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(center.x - dx, center.y - screenDy);
    ctx.lineTo(center.x + dx, center.y + screenDy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(center.x, center.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const slopeLabel =
      modeIdx === 0
        ? 'ميل المماس د′(س) > 0'
        : modeIdx === 1
          ? 'مماس أفقي د′(س) = 0'
          : 'ميل المماس د′(س) < 0';
    drawCallout(ctx, slopeLabel, axX + plotW * 0.54, H - 24, tanColor, (sciP - 0.55) * 3, 13.5);
  }
}

// 2. PHYSICS: Water Pipe Analogy (Real Life) ⟵ Electric Circuit + Flowing Electrons (Science)
function drawPhysicsDual(ctx, W, H, p, t, modeIdx) {
  drawDualStageHeaders(ctx, W, p);

  // modeIdx: 0 normal, 1 longer L (slower), 2 wider A (faster)
  const pipeLen = modeIdx === 1 ? 168 : 122;
  const pipeHalfH = modeIdx === 2 ? 32 : modeIdx === 1 ? 15 : 22;
  const flowSpeed = modeIdx === 2 ? 0.65 : modeIdx === 1 ? 0.18 : 0.38;

  // --- RIGHT HALF: Chalk Water Pipe ---
  const rCx = W * 0.77;
  const rCy = 165;
  const lifeP = Math.max(0, Math.min(1, p * 2.4));
  if (lifeP > 0.02) {
    ctx.save();
    ctx.globalAlpha = lifeP;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(rCx - pipeLen / 2, rCy - pipeHalfH, pipeLen, pipeHalfH * 2);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rCx - pipeLen / 2, rCy - pipeHalfH);
    ctx.lineTo(rCx + pipeLen / 2, rCy - pipeHalfH);
    ctx.moveTo(rCx - pipeLen / 2, rCy + pipeHalfH);
    ctx.lineTo(rCx + pipeLen / 2, rCy + pipeHalfH);
    ctx.stroke();

    // Animated water droplets inside pipe
    ctx.fillStyle = '#38BDF8';
    for (let d = 0; d < 4; d += 1) {
      const frac = ((t * flowSpeed + d * 0.25) % 1);
      const wx = rCx + pipeLen / 2 - frac * pipeLen;
      ctx.beginPath();
      ctx.arc(wx, rCy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const pipeMsg =
      modeIdx === 1
        ? 'ماسورة أطول وأضيق = زحمة أكبر'
        : modeIdx === 2
          ? 'ماسورة أوسع = تدفق أسرع!'
          : 'ضيق وطول الماسورة = المقاومة';
    drawCallout(ctx, pipeMsg, rCx, H - 30, '#FDE047', lifeP, 13.5);
  }

  // --- LEFT HALF: Electric Circuit ---
  const sciP = Math.max(0, Math.min(1, (p - 0.36) * 2.1));
  if (sciP <= 0.02) return;

  const cx = W * 0.23;
  const cy = 166;
  const rx = 122;
  const ry = 72;

  ctx.save();
  ctx.strokeStyle = '#F5F3FF';
  ctx.lineWidth = 2.8;
  drawPartialLine(ctx, cx - rx, cy - ry, cx + rx, cy - ry, sciP * 3);
  drawPartialLine(ctx, cx + rx, cy - ry, cx + rx, cy + ry, (sciP - 0.15) * 3);
  drawPartialLine(ctx, cx + rx, cy + ry, cx - rx, cy + ry, (sciP - 0.3) * 3);
  drawPartialLine(ctx, cx - rx, cy + ry, cx - rx, cy - ry, (sciP - 0.45) * 3);

  if (sciP > 0.3) {
    const zigHalf = modeIdx === 1 ? 62 : 44;
    ctx.fillStyle = '#0D1322';
    ctx.fillRect(cx - zigHalf, cy - ry - 14, zigHalf * 2, 28);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - zigHalf, cy - ry);
    const peaks = modeIdx === 1 ? 8 : 5;
    const step = (zigHalf * 2) / peaks;
    for (let i = 1; i < peaks; i += 1) {
      ctx.lineTo(cx - zigHalf + i * step, cy - ry + (i % 2 === 0 ? -11 : 11));
    }
    ctx.lineTo(cx + zigHalf, cy - ry);
    ctx.stroke();
  }
  ctx.restore();

  if (sciP > 0.5) {
    const phase = (t * flowSpeed) % 1;
    let ex = cx;
    let ey = cy - ry;
    if (phase < 0.25) {
      ex = cx - rx + (phase / 0.25) * (rx * 2);
      ey = cy - ry;
    } else if (phase < 0.5) {
      ex = cx + rx;
      ey = cy - ry + ((phase - 0.25) / 0.25) * (ry * 2);
    } else if (phase < 0.75) {
      ex = cx + rx - ((phase - 0.5) / 0.25) * (rx * 2);
      ey = cy + ry;
    } else {
      ex = cx - rx;
      ey = cy + ry - ((phase - 0.75) / 0.25) * (ry * 2);
    }
    ctx.save();
    ctx.shadowColor = '#34D399';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCallout(ctx, 'R = ρe × (L / A)', cx, cy - ry - 26, '#FDE047', (sciP - 0.5) * 3, 13.5);
    drawCallout(
      ctx,
      modeIdx === 1 ? 'المقاومة زادت ← التيار I قل' : modeIdx === 2 ? 'المقاومة قلت ← التيار I زاد' : 'قانون أوم: I = V / R',
      cx,
      H - 30,
      '#67E8F9',
      (sciP - 0.5) * 3,
      13.5
    );
  }
}

// 3. CHEMISTRY: Mountain Climb vs Shortcut Tunnel (Real Life) ⟵ Activation Energy Ea Curve (Science)
function drawChemistryDual(ctx, W, H, p, modeIdx) {
  drawDualStageHeaders(ctx, W, p);
  const withCatalyst = modeIdx === 1;

  // --- RIGHT HALF: Mountain & Shortcut Tunnel ---
  const rCx = W * 0.77;
  const baseY = 236;
  const lifeP = Math.max(0, Math.min(1, p * 2.4));

  if (lifeP > 0.02) {
    ctx.save();
    ctx.globalAlpha = lifeP;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rCx - 115, baseY);
    ctx.lineTo(rCx, 86);
    ctx.lineTo(rCx + 115, baseY);
    ctx.stroke();

    // Shortcut tunnel arch when catalyst is active (or dashed hint)
    ctx.strokeStyle = withCatalyst ? '#34D399' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = withCatalyst ? 3.5 : 2;
    ctx.setLineDash(withCatalyst ? [] : [6, 5]);
    ctx.beginPath();
    ctx.moveTo(rCx - 72, 178);
    ctx.lineTo(rCx + 72, 178);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawCallout(
      ctx,
      withCatalyst ? '⚡ النفق المختصر وفّر طاقة الصعود!' : 'تسلّق قمة الجبل = طاقة التنشيط',
      rCx,
      H - 30,
      withCatalyst ? '#34D399' : '#FDE047',
      lifeP,
      13.5
    );
  }

  // --- LEFT HALF: Activation Energy Graph ---
  const sciP = Math.max(0, Math.min(1, (p - 0.36) * 2.1));
  if (sciP <= 0.02) return;

  const lx = 48;
  const rx = 340;
  const botY = 246;
  const topY = 66;

  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.6)';
  ctx.lineWidth = 2.4;
  drawPartialLine(ctx, lx, botY, lx, topY, sciP * 2.5);
  drawPartialLine(ctx, lx, botY, rx, botY, sciP * 2.5);

  const drawHump = (peakHeight, color, dashed = false) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    if (dashed) ctx.setLineDash([7, 5]);
    ctx.beginPath();
    const steps = Math.floor(40 * Math.min(1, (sciP - 0.15) * 1.8));
    for (let i = 0; i <= steps; i += 1) {
      const u = i / 40;
      const x = lx + 16 + u * (rx - lx - 30);
      const y =
        u < 0.22
          ? 182
          : u < 0.72
            ? 182 - Math.sin(((u - 0.22) / 0.5) * Math.PI) * peakHeight
            : 214;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawHump(98, withCatalyst ? 'rgba(103, 232, 249, 0.38)' : '#67E8F9', false);
  if (withCatalyst) {
    drawHump(52, '#34D399', true);
  }
  ctx.restore();

  if (sciP > 0.55) {
    drawCallout(ctx, 'المتفاعلات', lx + 48, 166, '#FDE047', 1, 12.5);
    drawCallout(ctx, 'النواتج', rx - 42, 198, '#C4B5FD', 1, 12.5);
    drawCallout(
      ctx,
      withCatalyst ? 'انخفضت Ea وبقيت ΔH ثابتة ✓' : 'قمة طاقة التنشيط Ea',
      (lx + rx) / 2,
      H - 30,
      withCatalyst ? '#34D399' : '#67E8F9',
      1,
      13.5
    );
  }
}

// 4. BIOLOGY: Air Bellows Analogy (Real Life) ⟵ Lungs & Gas Exchange (Science)
function drawBiologyDual(ctx, W, H, p, modeIdx) {
  drawDualStageHeaders(ctx, W, p);
  const isExhale = modeIdx === 1;

  // --- RIGHT HALF: Simple Air Pump / Bellows ---
  const rCx = W * 0.77;
  const rCy = 166;
  const lifeP = Math.max(0, Math.min(1, p * 2.4));
  if (lifeP > 0.02) {
    const spread = isExhale ? 24 : 44;
    ctx.save();
    ctx.globalAlpha = lifeP;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(rCx, rCy, 56, spread, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawArrow(
      ctx,
      isExhale ? rCx - 56 : rCx - 106,
      rCy,
      isExhale ? rCx - 106 : rCx - 58,
      rCy,
      isExhale ? '#FB7185' : '#34D399',
      lifeP
    );
    drawCallout(
      ctx,
      isExhale ? 'انكماش = دفع الهواء للخارج' : 'اتساع = سحب الهواء للداخل',
      rCx,
      H - 30,
      '#FDE047',
      lifeP,
      13.5
    );
  }

  // --- LEFT HALF: Chalk Lungs ---
  const sciP = Math.max(0, Math.min(1, (p - 0.36) * 2.1));
  if (sciP <= 0.02) return;

  const cx = W * 0.23;
  const cy = 172;
  const rx = isExhale ? 34 : 43;
  const ry = isExhale ? 48 : 58;

  ctx.save();
  ctx.strokeStyle = '#F5F3FF';
  ctx.lineWidth = 3;
  drawPartialLine(ctx, cx - 7, cy - 95, cx - 7, cy - 36, sciP * 3);
  drawPartialLine(ctx, cx + 7, cy - 95, cx + 7, cy - 36, sciP * 3);
  const lungFrac = Math.max(0, Math.min(1, (sciP - 0.15) * 2.2));
  if (lungFrac > 0) {
    ctx.beginPath();
    ctx.ellipse(cx - 50, cy + 10, rx, ry, -0.15, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lungFrac);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 50, cy + 10, rx, ry, 0.15, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lungFrac);
    ctx.stroke();
  }
  ctx.restore();

  if (sciP > 0.55) {
    drawCallout(
      ctx,
      isExhale ? 'زفير: خروج CO₂ من الحويصلات' : 'شهيق: دخول O₂ للدم عبر الحويصلات',
      cx,
      H - 30,
      isExhale ? '#FB7185' : '#34D399',
      1,
      13.5
    );
  }
}

// 5. UNIVERSAL CONCEPT (Humanities / Arabic / English): Real-Life Situation ⟵ Clean 3-Step Scientific Rule (ZERO truncated copied sentences!)
function drawConceptDual(ctx, W, H, p, modeIdx) {
  drawDualStageHeaders(ctx, W, p);

  // Right: Real-life lightbulb / story frame
  const rCx = W * 0.77;
  const rCy = 162;
  const lifeP = Math.max(0, Math.min(1, p * 2.4));
  if (lifeP > 0.02) {
    ctx.save();
    ctx.globalAlpha = lifeP;
    ctx.strokeStyle = modeIdx === 0 ? '#FDE047' : 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = modeIdx === 0 ? 3.4 : 2.4;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.beginPath();
    ctx.arc(rCx, rCy, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCallout(ctx, 'الموقف في الواقع', rCx, rCy - 8, '#FEF08A', lifeP, 15);
    drawCallout(ctx, 'افهم المعنى بدون حفظ', rCx, rCy + 18, '#CBD5E1', lifeP, 12.5);
  }

  // Left: Crisp 2-pill Scientific Rule -> Exam Application (short fixed labels — zero clipped text!)
  const sciP = Math.max(0, Math.min(1, (p - 0.36) * 2.1));
  if (sciP <= 0.02) return;

  const lCx = W * 0.23;
  const drawCleanBox = (y, label, sub, color, active) => {
    ctx.save();
    ctx.globalAlpha = sciP;
    ctx.fillStyle = active ? 'rgba(124, 58, 237, 0.22)' : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.roundRect(lCx - 108, y - 28, 216, 56, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCallout(ctx, label, lCx, y - 7, '#FFFFFF', sciP, 14.5);
    drawCallout(ctx, sub, lCx, y + 14, color, sciP, 12);
  };

  drawCleanBox(118, 'القاعدة والشرط الأساسي', 'استنتج القاعدة من الفهم', '#67E8F9', modeIdx === 1);
  drawArrow(ctx, lCx, 148, lCx, 178, '#C4B5FD', (sciP - 0.25) * 2.5);
  drawCleanBox(210, 'مفتاح الحل في الامتحان', 'استبعد البدائل المخالفة للشرط', '#34D399', modeIdx === 2);
}

// ==================== BESPOKE PER-SCENE CHALKBOARD VISUALS (UNIFIED DARK & WHITE PALETTES) ====================

function getScenePalette(boardTheme = 'dark') {
  if (boardTheme === 'white') {
    return {
      isWhite: true,
      grid: 'rgba(109, 40, 217, 0.06)',
      header: '#4C1D95',
      ink: '#1E1B4B',
      muted: '#475569',
      cardFill: '#FFFFFF',
      cardAltFill: '#F5F3FF',
      cardBorder: '#C4B5FD',
      brand: '#6D28D9',
      brandSoft: '#EDE9FE',
      teal: '#0E7490',
      tealSoft: '#ECFEFF',
      emerald: '#047857',
      emeraldSoft: '#ECFDF5',
      rose: '#BE123C',
      roseSoft: '#FFF1F2',
      amber: '#B45309',
    };
  }
  return {
    isWhite: false,
    grid: 'rgba(196, 181, 253, 0.045)',
    header: '#EDE9FE',
    ink: '#F1F5F9',
    muted: '#CBD5E1',
    cardFill: 'rgba(21, 26, 48, 0.92)',
    cardAltFill: 'rgba(30, 27, 75, 0.52)',
    cardBorder: 'rgba(167, 139, 250, 0.35)',
    brand: '#A78BFA',
    brandSoft: 'rgba(124, 58, 237, 0.22)',
    teal: '#38BDF8',
    tealSoft: 'rgba(56, 189, 248, 0.12)',
    emerald: '#34D399',
    emeraldSoft: 'rgba(16, 185, 129, 0.14)',
    rose: '#FB7185',
    roseSoft: 'rgba(244, 63, 94, 0.12)',
    amber: '#FBBF24',
  };
}

function drawRoundedBox(ctx, x, y, w, h, r, fill, stroke, lineWidth = 2) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSceneConceptBridge(ctx, W, H, p, sv, pal) {
  drawCallout(ctx, sv.header || '', W / 2, 24, pal.header, p * 3.5, 15.5, pal.isWhite);

  const rightP = Math.max(0, Math.min(1, p * 2.4));
  const leftP = Math.max(0, Math.min(1, (p - 0.34) * 2.4));

  // Right column (RTL First)
  if (rightP > 0.02) {
    ctx.save();
    ctx.globalAlpha = rightP;
    drawRoundedBox(ctx, W * 0.54, 48, W * 0.42, 206, 16, pal.brandSoft, pal.brand, 2);
    drawCallout(ctx, sv.rightTitle || '', W * 0.75, 70, pal.brand, 1, 14.5, pal.isWhite);
    (sv.rightItems || []).slice(0, 3).forEach((item, i) => {
      const ip = Math.max(0, Math.min(1, (rightP - i * 0.18) * 2.4));
      drawCallout(ctx, item, W * 0.75, 112 + i * 44, pal.ink, ip, 14, pal.isWhite);
    });
    ctx.restore();
  }

  // Center bridge arrow
  drawArrow(ctx, W * 0.53, 150, W * 0.47, 150, pal.brand, (p - 0.28) * 3);

  // Left column
  if (leftP > 0.02) {
    ctx.save();
    ctx.globalAlpha = leftP;
    drawRoundedBox(ctx, W * 0.04, 48, W * 0.42, 206, 16, pal.tealSoft, pal.teal, 2);
    drawCallout(ctx, sv.leftTitle || '', W * 0.25, 70, pal.teal, 1, 14.5, pal.isWhite);
    (sv.leftItems || []).slice(0, 3).forEach((item, i) => {
      const ip = Math.max(0, Math.min(1, (leftP - i * 0.18) * 2.4));
      drawCallout(ctx, item, W * 0.25, 112 + i * 44, pal.ink, ip, 14, pal.isWhite);
    });
    ctx.restore();
  }

  if (sv.bottomNote && p > 0.65) {
    drawCallout(ctx, sv.bottomNote, W / 2, H - 22, pal.muted, (p - 0.65) * 3, 13.5, pal.isWhite);
  }
}

function drawSceneEvidenceChain(ctx, W, H, p, sv, pal) {
  drawCallout(ctx, sv.header || '', W / 2, 22, pal.header, p * 3.5, 15.5, pal.isWhite);
  const steps = (sv.steps || []).slice(0, 3);
  const colors = [pal.brand, pal.teal, pal.emerald];

  steps.forEach((st, idx) => {
    const sp = Math.max(0, Math.min(1, (p - idx * 0.22) * 2.8));
    if (sp <= 0.02) return;
    const y = 68 + idx * 66;
    const col = colors[idx % colors.length];

    ctx.save();
    ctx.globalAlpha = sp;
    drawRoundedBox(ctx, W - 268, y - 22, 232, 44, 12, pal.cardFill, col, 2);
    drawCallout(ctx, st.from, W - 152, y, pal.ink, 1, 13.5, pal.isWhite);

    drawArrow(ctx, W - 274, y, W - 344, y, col, sp);

    drawRoundedBox(ctx, 240, y - 22, W - 592, 44, 12, pal.cardAltFill, pal.cardBorder, 1.8);
    drawCallout(ctx, st.to, 240 + (W - 592) / 2, y, pal.ink, 1, 13.5, pal.isWhite);

    if (st.tag) {
      drawRoundedBox(ctx, 26, y - 18, 200, 36, 18, pal.emeraldSoft, pal.emerald, 1.4);
      drawCallout(ctx, st.tag, 126, y, pal.emerald, 1, 12.5, pal.isWhite);
    }
    ctx.restore();
  });

  if (sv.conclusion && p > 0.7) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (p - 0.7) * 3.5);
    drawRoundedBox(ctx, 40, H - 46, W - 80, 36, 12, pal.brandSoft, pal.brand, 1.8);
    drawCallout(ctx, sv.conclusion, W / 2, H - 28, pal.ink, 1, 13.5, pal.isWhite);
    ctx.restore();
  }
}

function drawSceneRhetoricMap(ctx, W, H, p, sv, pal) {
  drawCallout(ctx, sv.header || '', W / 2, 20, pal.header, p * 3.5, 15.5, pal.isWhite);

  drawRoundedBox(ctx, 24, 38, W - 48, 30, 8, pal.brandSoft, pal.brand, 1.4);
  drawCallout(ctx, 'التعبير من النص', W - 150, 53, pal.brand, 1, 13, pal.isWhite);
  drawCallout(ctx, 'نوع الصورة / العلاقة', W / 2 - 10, 53, pal.teal, 1, 13, pal.isWhite);
  drawCallout(ctx, 'سرّ الجمال والإيحاء', 175, 53, pal.emerald, 1, 13, pal.isWhite);

  const rows = (sv.rows || []).slice(0, 4);
  rows.forEach((row, idx) => {
    const rp = Math.max(0, Math.min(1, (p - 0.12 - idx * 0.18) * 3));
    if (rp <= 0.02) return;
    const y = 96 + idx * 52;
    ctx.save();
    ctx.globalAlpha = rp;
    drawRoundedBox(
      ctx,
      24,
      y - 20,
      W - 48,
      42,
      10,
      idx % 2 === 0 ? pal.cardFill : pal.cardAltFill,
      pal.cardBorder,
      1.2
    );
    drawCallout(ctx, row.quote, W - 150, y, pal.ink, 1, 13.5, pal.isWhite);
    drawCallout(ctx, row.kind, W / 2 - 10, y, pal.teal, 1, 13.5, pal.isWhite);
    drawCallout(ctx, row.effect, 175, y, pal.emerald, 1, 12.8, pal.isWhite);
    ctx.restore();
  });
}

function drawSceneGrammarTree(ctx, W, H, p, sv, pal) {
  drawCallout(ctx, sv.header || '', W / 2, 22, pal.header, p * 3.5, 15.5, pal.isWhite);

  const nodes = (sv.nodes || []).slice(0, 4);
  const cols = 2;
  const cardW = (W - 76) / cols;
  const cardH = 104;
  const accents = [pal.brand, pal.teal, pal.emerald, pal.amber];

  nodes.forEach((nd, idx) => {
    const np = Math.max(0, Math.min(1, (p - idx * 0.18) * 3));
    if (np <= 0.02) return;
    const colIdx = idx % 2;
    const rowIdx = Math.floor(idx / 2);
    const x = colIdx === 0 ? W - 26 - cardW : 26;
    const y = 50 + rowIdx * (cardH + 18);
    const acc = accents[idx % accents.length];

    ctx.save();
    ctx.globalAlpha = np;
    drawRoundedBox(ctx, x, y, cardW, cardH, 14, pal.cardFill, acc, 2);
    drawCallout(ctx, nd.word, x + cardW / 2, y + 26, pal.ink, 1, 15, pal.isWhite);
    drawRoundedBox(ctx, x + 26, y + 44, cardW - 52, 26, 13, pal.cardAltFill, acc, 1.2);
    drawCallout(ctx, nd.parse, x + cardW / 2, y + 57, acc, 1, 13.5, pal.isWhite);
    drawCallout(ctx, nd.note || '', x + cardW / 2, y + 86, pal.muted, 1, 12.2, pal.isWhite);
    ctx.restore();
  });
}

function drawSceneExamCompare(ctx, W, H, p, sv, pal) {
  drawCallout(ctx, sv.header || '', W / 2, 24, pal.header, p * 3.5, 15, pal.isWhite);

  const rP = Math.max(0, Math.min(1, p * 2.4));
  const wP = Math.max(0, Math.min(1, (p - 0.35) * 2.4));

  if (rP > 0.02) {
    ctx.save();
    ctx.globalAlpha = rP;
    drawRoundedBox(ctx, W * 0.52, 48, W * 0.44, 236, 16, pal.emeraldSoft, pal.emerald, 2);
    drawCallout(ctx, sv.rightTitle || '✔ الإجابة الدقيقة', W * 0.74, 72, pal.emerald, 1, 14.5, pal.isWhite);
    (sv.rightPoints || []).slice(0, 3).forEach((pt, i) => {
      drawCallout(ctx, `• ${pt}`, W * 0.74, 120 + i * 50, pal.ink, 1, 13.5, pal.isWhite);
    });
    ctx.restore();
  }

  if (wP > 0.02) {
    ctx.save();
    ctx.globalAlpha = wP;
    drawRoundedBox(ctx, W * 0.04, 48, W * 0.44, 236, 16, pal.roseSoft, pal.rose, 2);
    drawCallout(ctx, sv.wrongTitle || '✖ عبارات مستبعدة', W * 0.26, 72, pal.rose, 1, 14.5, pal.isWhite);
    (sv.wrongPoints || []).slice(0, 3).forEach((pt, i) => {
      drawCallout(ctx, `• ${pt}`, W * 0.26, 120 + i * 50, pal.ink, 1, 13.5, pal.isWhite);
    });
    ctx.restore();
  }
}

function drawCustomSceneVisual(ctx, W, H, p, sv, boardTheme = 'dark') {
  if (!sv || !sv.type) return false;
  const pal = getScenePalette(boardTheme);
  if (sv.type === 'concept_bridge') {
    drawSceneConceptBridge(ctx, W, H, p, sv, pal);
    return true;
  }
  if (sv.type === 'evidence_chain') {
    drawSceneEvidenceChain(ctx, W, H, p, sv, pal);
    return true;
  }
  if (sv.type === 'rhetoric_map') {
    drawSceneRhetoricMap(ctx, W, H, p, sv, pal);
    return true;
  }
  if (sv.type === 'grammar_tree') {
    drawSceneGrammarTree(ctx, W, H, p, sv, pal);
    return true;
  }
  if (sv.type === 'exam_compare') {
    drawSceneExamCompare(ctx, W, H, p, sv, pal);
    return true;
  }
  return false;
}

function LiveChalkDiagram({
  subjectId = '',
  lessonTitle = '',
  boardPoints = [],
  sceneVisual = null,
  progress = 1,
  isTalking = false,
  height = 310,
  boardTheme = 'dark',
  isStatic = false,
}) {
  const canvasRef = useRef(null);
  const [modeByLesson, setModeByLesson] = useState({});
  const modeKey = `${subjectId}::${lessonTitle}`;
  const interactiveIdx = modeByLesson[modeKey] ?? 0;
  const setInteractiveIdx = (nextIdx) => {
    setModeByLesson((prev) => ({ ...prev, [modeKey]: nextIdx }));
  };
  const kind = pickDiagramKind(subjectId, lessonTitle);
  const options = getInteractiveOptions(kind);
  const hasBespokeSceneVisual = Boolean(sceneVisual && sceneVisual.type);

  const propsRef = useRef({
    subjectId,
    lessonTitle,
    boardPoints,
    sceneVisual,
    progress,
    isTalking,
    interactiveIdx,
    boardTheme,
    isStatic,
  });

  useEffect(() => {
    propsRef.current = {
      subjectId,
      lessonTitle,
      boardPoints,
      sceneVisual,
      progress,
      isTalking,
      interactiveIdx,
      boardTheme,
      isStatic,
    };
  }, [subjectId, lessonTitle, boardPoints, sceneVisual, progress, isTalking, interactiveIdx, boardTheme, isStatic]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 860;
    const H = 310;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = null;
    const startTs = performance.now();

    const render = (now) => {
      const t = (now - startTs) / 1000;
      const cur = propsRef.current;
      const p = Math.max(0, Math.min(1, Number(cur.progress) || 0));

      ctx.clearRect(0, 0, W, H);

      // Subtle cohesive grid texture matching Dark Cinema OR Crisp White Board
      const isWhiteCanvas = cur.boardTheme === 'white' && Boolean(cur.sceneVisual && cur.sceneVisual.type);
      ctx.strokeStyle = isWhiteCanvas ? 'rgba(109, 40, 217, 0.06)' : 'rgba(196, 181, 253, 0.045)';
      ctx.lineWidth = 1;
      for (let x = 38; x < W; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 38; y < H; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      if (p > 0.01) {
        if (cur.sceneVisual && drawCustomSceneVisual(ctx, W, H, p, cur.sceneVisual, cur.boardTheme)) {
          // Bespoke scene-specific diagram rendered cleanly in matching Dark or White palette!
        } else {
          // Subtle chalk vertical divider between Real-Life half & Science half
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(W * 0.505, 42);
          ctx.lineTo(W * 0.505, H - 24);
          ctx.stroke();
          ctx.restore();

          const activeKind = pickDiagramKind(cur.subjectId, cur.lessonTitle);
          if (activeKind === 'math') {
            drawMathCalculusDual(ctx, W, H, p, cur.interactiveIdx);
          } else if (activeKind === 'physics') {
            drawPhysicsDual(ctx, W, H, p, t, cur.interactiveIdx);
          } else if (activeKind === 'chemistry') {
            drawChemistryDual(ctx, W, H, p, cur.interactiveIdx);
          } else if (activeKind === 'biology') {
            drawBiologyDual(ctx, W, H, p, cur.interactiveIdx);
          } else {
            drawConceptDual(ctx, W, H, p, cur.interactiveIdx);
          }
        }
      }

      if (!cur.isStatic) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isStatic, progress, sceneVisual, subjectId, lessonTitle, interactiveIdx, boardTheme]);

  if (Platform.OS !== 'web') return null;

  const isWhiteBoard = boardTheme === 'white';
  const useLightFrame = isWhiteBoard && hasBespokeSceneVisual;

  return (
    <View style={[styles.wrap, useLightFrame ? styles.wrapWhiteLight : isWhiteBoard ? styles.wrapWhitePlate : null]}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', maxWidth: 940, height, display: 'block', borderRadius: isWhiteBoard ? 16 : 0 }}
      />

      {/* 5-Second Hands-On Interactive Chalk Experiment Strip (ONLY for interactive science/math dual scenes, never generic boilerplate!) */}
      {!hasBespokeSceneVisual && kind !== 'concept' && progress > 0.45 && (
        <View style={styles.experimentRow}>
          <Text style={styles.experimentLabel}>👆 جرّب بإيدك على السبورة:</Text>
          <View style={styles.pillsWrap}>
            {options.map((opt) => {
              const active = interactiveIdx === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setInteractiveIdx(opt.id)}
                  style={[styles.expPill, active && styles.expPillActive]}
                >
                  <Text style={[styles.expPillTxt, active && styles.expPillTxtActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  wrapWhitePlate: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 8,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
  },
  wrapWhiteLight: {
    backgroundColor: '#F8F7FC',
    borderRadius: 18,
    padding: 8,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
  },
  experimentRow: {
    width: '100%',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
  },
  experimentLabel: {
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '900',
  },
  pillsWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  expPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
  },
  expPillActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.35)',
    borderColor: '#C4B5FD',
  },
  expPillTxt: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  expPillTxtActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
});

export default React.memo(LiveChalkDiagram);
