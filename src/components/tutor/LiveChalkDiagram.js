import React, { useEffect, useRef } from 'react';
import { View, Platform } from 'react-native';

/**
 * Live 60 FPS Chalkboard Diagram Canvas synced to tutor speech progress (0..1) and active step.
 * Draws clean chalk-white vector lines stroke-by-stroke, then pops glowing colored arrows & Arabic labels
 * in the exact style of modern AI whiteboard tutoring.
 */

function pickDiagramKind(subjectId = '', title = '') {
  const s = `${subjectId} ${title}`.toLowerCase();
  if (/(biology|أحياء|رئة|تنفس|دم|خلية|قلب|جهاز)/.test(s)) return 'biology';
  if (/(physics|فيزياء|مقاومة|أوم|كيرشوف|تيار|دائرة|مغناطيس|جهد)/.test(s)) return 'physics';
  if (/(chemistry|كيمياء|تفاعل|ألكان|عضوية|اتزان|كهربية|حفاز|انتقالية)/.test(s)) return 'chemistry';
  if (/(math|رياضيات|دالة|تفاضل|تكامل|مثلث|هندسة|منحنى)/.test(s)) return 'math';
  return 'concept';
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
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (f > 0.85) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 10;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - head * Math.cos(ang - 0.45), ey - head * Math.sin(ang - 0.45));
    ctx.lineTo(ex - head * Math.cos(ang + 0.45), ey - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCallout(ctx, text, x, y, color, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0.02 || !text) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '800 16px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawPhysicsCircuit(ctx, W, H, p, t) {
  const cx = W / 2;
  const cy = H / 2;
  const rx = Math.min(180, W * 0.32);
  const ry = Math.min(95, H * 0.32);

  // Chalk white circuit loop drawn progressively
  ctx.save();
  ctx.strokeStyle = '#F5F3FF';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(196,181,253,0.45)';
  ctx.shadowBlur = 6;
  drawPartialLine(ctx, cx - rx, cy - ry, cx + rx, cy - ry, p * 4);
  drawPartialLine(ctx, cx + rx, cy - ry, cx + rx, cy + ry, (p - 0.15) * 4);
  drawPartialLine(ctx, cx + rx, cy + ry, cx - rx, cy + ry, (p - 0.3) * 4);
  drawPartialLine(ctx, cx - rx, cy + ry, cx - rx, cy - ry, (p - 0.45) * 4);

  // Resistor zigzag on top branch
  if (p > 0.25) {
    ctx.fillStyle = '#11121F';
    ctx.fillRect(cx - 56, cy - ry - 14, 112, 28);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - ry);
    for (let i = 0; i < 6; i += 1) {
      ctx.lineTo(cx - 46 + i * 18, cy - ry + (i % 2 === 0 ? -12 : 12));
    }
    ctx.lineTo(cx + 56, cy - ry);
    ctx.stroke();
  }

  // Battery symbol on bottom branch
  if (p > 0.4) {
    ctx.fillStyle = '#11121F';
    ctx.fillRect(cx - 24, cy + ry - 18, 48, 36);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + ry - 16);
    ctx.lineTo(cx - 10, cy + ry + 16);
    ctx.stroke();
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy + ry - 9);
    ctx.lineTo(cx + 10, cy + ry + 9);
    ctx.stroke();
  }
  ctx.restore();

  // Animated glowing current electron dot moving around the loop
  if (p > 0.5) {
    const phase = (t * 0.35) % 1;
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
    ctx.shadowColor = '#67E8F9';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Timed glowing arrows & Arabic labels
  drawArrow(ctx, cx - rx - 30, cy - ry - 26, cx - 64, cy - ry - 16, '#FDE047', (p - 0.3) * 3);
  drawCallout(ctx, 'المقاومة R = ρe × (L / A)', cx, cy - ry - 34, '#FDE047', (p - 0.35) * 3);
  drawArrow(ctx, cx + rx + 26, cy - 28, cx + rx + 26, cy + 28, '#67E8F9', (p - 0.5) * 3);
  drawCallout(ctx, 'التيار I', cx + rx + 62, cy, '#67E8F9', (p - 0.52) * 3);
  drawCallout(ctx, 'البطارية V_B', cx, cy + ry + 32, '#C4B5FD', (p - 0.62) * 3);
}

function drawBiologyLungs(ctx, W, H, p) {
  const cx = W / 2;
  const cy = H / 2 + 8;

  ctx.save();
  ctx.strokeStyle = '#F5F3FF';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(245,243,255,0.35)';
  ctx.shadowBlur = 6;

  // Trachea
  drawPartialLine(ctx, cx - 8, cy - 102, cx - 8, cy - 36, p * 4);
  drawPartialLine(ctx, cx + 8, cy - 102, cx + 8, cy - 36, p * 4);

  // Left & Right Lungs chalk outlines
  const lungFrac = Math.max(0, Math.min(1, (p - 0.15) * 3));
  if (lungFrac > 0) {
    ctx.beginPath();
    ctx.ellipse(cx - 56, cy + 16, 44, 62, -0.18, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lungFrac);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 56, cy + 16, 44, 62, 0.18, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lungFrac);
    ctx.stroke();
  }
  ctx.restore();

  // Timed arrows & labels (exact visual clarity from the reference video!)
  drawArrow(ctx, cx - 85, cy - 78, cx - 16, cy - 68, '#FDE047', (p - 0.25) * 3.2);
  drawCallout(ctx, 'الهواء (شهيق)', cx - 138, cy - 78, '#FDE047', (p - 0.28) * 3.2);

  drawArrow(ctx, cx - 104, cy + 16, cx - 64, cy + 16, '#34D399', (p - 0.48) * 3.2);
  drawCallout(ctx, 'O₂ (أكسجين)', cx - 150, cy + 16, '#34D399', (p - 0.5) * 3.2);

  drawArrow(ctx, cx + 64, cy + 16, cx + 108, cy + 16, '#FB7185', (p - 0.65) * 3.2);
  drawCallout(ctx, 'CO₂ (زفير)', cx + 155, cy + 16, '#FB7185', (p - 0.67) * 3.2);

  drawCallout(ctx, 'الرئتان وتبادل الغازات مع الدم', cx, cy + 102, '#C4B5FD', (p - 0.72) * 3.2);
}

function drawChemistryEnergy(ctx, W, H, p) {
  const cx = W / 2;
  const cy = H / 2 + 12;
  const lx = cx - 155;
  const rx = cx + 155;
  const botY = cy + 72;
  const topY = cy - 82;

  ctx.save();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2.8;
  drawPartialLine(ctx, lx, botY, lx, topY, p * 4);
  drawPartialLine(ctx, lx, botY, rx, botY, (p - 0.1) * 4);

  // Energy curve (Activation energy hump)
  const curveFrac = Math.max(0, Math.min(1, (p - 0.22) * 2.5));
  if (curveFrac > 0) {
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 3.6;
    ctx.shadowColor = '#67E8F9';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    const steps = Math.floor(40 * curveFrac);
    for (let i = 0; i <= steps; i += 1) {
      const u = i / 40;
      const x = lx + 20 + u * (rx - lx - 40);
      const y =
        u < 0.25
          ? cy + 12
          : u < 0.7
            ? cy + 12 - Math.sin(((u - 0.25) / 0.45) * Math.PI) * 86
            : cy + 44;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  drawCallout(ctx, 'المتفاعلات', lx + 52, cy - 8, '#FDE047', (p - 0.3) * 3);
  drawArrow(ctx, cx - 10, cy + 12, cx - 10, cy - 72, '#FB7185', (p - 0.48) * 3);
  drawCallout(ctx, 'طاقة التنشيط Ea', cx + 48, cy - 58, '#FB7185', (p - 0.5) * 3);
  drawCallout(ctx, 'النواتج (ΔH)', rx - 58, cy + 26, '#34D399', (p - 0.68) * 3);
}

function drawConceptFlow(ctx, W, H, p, points = []) {
  const cx = W / 2;
  const cy = H / 2;
  const items = (points.length > 0 ? points : ['الفكرة الأساسية', 'القانون والقاعدة', 'مثال تطبيقي', 'فخ الامتحان']).slice(0, 4);

  const boxW = Math.min(200, W * 0.36);
  const boxH = 44;
  const coords = [
    { x: cx - boxW * 0.62, y: cy - 56, color: '#A78BFA' },
    { x: cx + boxW * 0.62, y: cy - 56, color: '#67E8F9' },
    { x: cx + boxW * 0.62, y: cy + 56, color: '#FDE047' },
    { x: cx - boxW * 0.62, y: cy + 56, color: '#34D399' },
  ];

  items.forEach((raw, idx) => {
    const reveal = Math.max(0, Math.min(1, (p - idx * 0.2) * 3.5));
    if (reveal <= 0.02) return;
    const c = coords[idx];
    const label = String(raw || '').slice(0, 26);

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.fillStyle = 'rgba(24, 20, 52, 0.9)';
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(c.x - boxW / 2, c.y - boxH / 2, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 13px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, c.x, c.y + 1);
    ctx.restore();

    if (idx < items.length - 1) {
      const next = coords[idx + 1];
      drawArrow(
        ctx,
        c.x + (next.x > c.x ? boxW / 2 + 4 : next.x < c.x ? -boxW / 2 - 4 : 0),
        c.y + (next.y > c.y ? boxH / 2 + 4 : 0),
        next.x + (next.x > c.x ? -boxW / 2 - 4 : next.x < c.x ? boxW / 2 + 4 : 0),
        next.y + (next.y > c.y ? -boxH / 2 - 4 : 0),
        c.color,
        (p - (idx + 0.45) * 0.2) * 3.5
      );
    }
  });
}

function LiveChalkDiagram({
  subjectId = '',
  lessonTitle = '',
  boardPoints = [],
  progress = 1,
  isTalking = false,
  height = 310,
}) {
  const canvasRef = useRef(null);
  const propsRef = useRef({ subjectId, lessonTitle, boardPoints, progress, isTalking });

  useEffect(() => {
    propsRef.current = { subjectId, lessonTitle, boardPoints, progress, isTalking };
  }, [subjectId, lessonTitle, boardPoints, progress, isTalking]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 780;
    const H = 340;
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

      // Subtle chalkboard grid texture
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 36; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 36; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      if (p > 0.01) {
        const kind = pickDiagramKind(cur.subjectId, cur.lessonTitle);
        if (kind === 'physics') {
          drawPhysicsCircuit(ctx, W, H, p, t);
        } else if (kind === 'biology') {
          drawBiologyLungs(ctx, W, H, p);
        } else if (kind === 'chemistry') {
          drawChemistryEnergy(ctx, W, H, p);
        } else {
          drawConceptFlow(ctx, W, H, p, cur.boardPoints);
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (Platform.OS !== 'web') return null;

  return (
    <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', maxWidth: 920, height, display: 'block' }}
      />
    </View>
  );
}

export default React.memo(LiveChalkDiagram);
