import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

const MAX_LIVES = 3;

function GlassBridgeGameView({ theme, cards = [], onFinish }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState(null); // { ok, side, rightLabel }
  const [locked, setLocked] = useState(false);

  const canvasRef = useRef(null);
  const animRef = useRef({
    jumpSide: null, // 'right' | 'left' | null
    jumpProgress: 0,
    shatterSide: null,
    shards: [],
    bridgeScroll: 0,
    glowSide: null,
  });
  const statsRef = useRef({ correct: 0, streak: 0, maxStreak: 0, lives: MAX_LIVES, missed: [], stepIdx: 0 });
  const timerRef = useRef(null);

  const currentCard = cards[stepIdx] || null;

  const chooseSide = useCallback(
    (side) => {
      if (locked || !currentCard) return;
      setLocked(true);

      // Right panel = "صح ✓" (isTrue === true), Left panel = "غلط ✗" (isTrue === false)
      const pickedTrue = side === 'right';
      const isRight = pickedTrue === Boolean(currentCard.isTrue);
      const cur = statsRef.current;
      const anim = animRef.current;

      anim.jumpSide = side;
      anim.jumpProgress = 0.01;
      anim.shatterSide = null;
      anim.glowSide = null;

      if (isRight) {
        cur.correct += 1;
        cur.streak += 1;
        if (cur.streak > cur.maxStreak) cur.maxStreak = cur.streak;
        anim.glowSide = side;
        setCorrect(cur.correct);
        setStreak(cur.streak);
        setFeedback({ ok: true, side, rightLabel: currentCard.correctAnswer || '' });
      } else {
        cur.streak = 0;
        cur.lives -= 1;
        cur.missed.push({
          statement: currentCard.statement,
          correctAnswer: currentCard.correctAnswer || (currentCard.isTrue ? 'العبارة صحيحة' : 'العبارة خاطئة'),
        });
        anim.shatterSide = side;
        anim.shards = Array.from({ length: 14 }, (_, i) => ({
          x: side === 'right' ? 325 + (Math.random() - 0.5) * 90 : 195 + (Math.random() - 0.5) * 90,
          y: 125 + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 140,
          vy: -40 - Math.random() * 80,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 6,
          size: 8 + (i % 4) * 4,
          life: 1,
        }));
        setStreak(0);
        setLives(cur.lives);
        setFeedback({
          ok: false,
          side,
          rightLabel: currentCard.correctAnswer || (currentCard.isTrue ? 'العبارة صحيحة ✓' : 'العبارة خاطئة ✗'),
        });
      }

      timerRef.current = setTimeout(() => {
        if (cur.lives <= 0 || cur.stepIdx + 1 >= cards.length) {
          if (onFinish) {
            onFinish({
              correct: cur.correct,
              total: cur.stepIdx + 1,
              maxStreak: cur.maxStreak,
              missed: cur.missed,
            });
          }
          return;
        }
        cur.stepIdx += 1;
        anim.jumpSide = null;
        anim.jumpProgress = 0;
        anim.shatterSide = null;
        anim.glowSide = null;
        anim.bridgeScroll += 1;
        setFeedback(null);
        setLocked(false);
        setStepIdx(cur.stepIdx);
      }, isRight ? 850 : 1450);
    },
    [locked, currentCard, cards.length, onFinish]
  );

  // Keyboard ArrowLeft / ArrowRight on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (ev) => {
      if (locked) return;
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        chooseSide('right');
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        chooseSide('left');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, chooseSide]);

  // Real-time 60 FPS Perspective Glass Bridge Canvas
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 520;
    const H = 240;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = null;
    let lastTs = performance.now();

    const draw = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;
      const anim = animRef.current;

      if (anim.jumpSide && anim.jumpProgress < 1) {
        anim.jumpProgress = Math.min(1, anim.jumpProgress + dt * 3.4);
      }

      // Starry Velvety Indigo Abyss Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0D0B1A');
      bg.addColorStop(0.5, '#1A1138');
      bg.addColorStop(1, '#0A0816');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft ambient stars
      ctx.fillStyle = 'rgba(221, 214, 254, 0.55)';
      for (let i = 0; i < 18; i += 1) {
        const sx = (i * 97 + 23) % W;
        const sy = (i * 53 + 17) % (H * 0.65);
        const sr = 1 + (i % 2) * 0.8;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing Perspective Bridge Rails
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(155, 22);
      ctx.lineTo(75, H);
      ctx.moveTo(365, 22);
      ctx.lineTo(445, H);
      ctx.stroke();

      // Upcoming distant bridge rows (depth effect)
      const rows = [
        { y: 38, h: 24, w: 72, gap: 14, alpha: 0.25 },
        { y: 74, h: 32, w: 92, gap: 18, alpha: 0.42 },
      ];
      for (const r of rows) {
        ctx.fillStyle = `rgba(196, 181, 253, ${r.alpha * 0.35})`;
        ctx.strokeStyle = `rgba(196, 181, 253, ${r.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(W / 2 - r.gap / 2 - r.w, r.y, r.w, r.h, 8);
        ctx.roundRect(W / 2 + r.gap / 2, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.stroke();
      }

      // Active Glass Panels Row (Left = غلط ✗, Right = صح ✓)
      const panelY = 118;
      const panelH = 48;
      const panelW = 122;
      const gap = 22;
      const leftX = W / 2 - gap / 2 - panelW;
      const rightX = W / 2 + gap / 2;

      const drawPanel = (x, side, label) => {
        if (anim.shatterSide === side && anim.jumpProgress > 0.55) return; // Shattered!
        const isGlow = anim.glowSide === side && anim.jumpProgress > 0.5;
        ctx.save();
        ctx.fillStyle = isGlow ? 'rgba(16, 185, 129, 0.48)' : 'rgba(221, 214, 254, 0.22)';
        ctx.strokeStyle = isGlow ? '#34D399' : '#C4B5FD';
        ctx.lineWidth = isGlow ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(x, panelY, panelW, panelH, 12);
        ctx.fill();
        ctx.stroke();

        // Frosted diagonal glass highlight
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.roundRect(x + 6, panelY + 5, panelW - 12, 12, 6);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 15px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + panelW / 2, panelY + panelH / 2 + 2);
        ctx.restore();
      };

      drawPanel(leftX, 'left', 'غلط ✗');
      drawPanel(rightX, 'right', 'صح ✓');

      // Shattered Glass Shards Physics
      anim.shards = anim.shards.filter((s) => s.life > 0);
      for (const s of anim.shards) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 380 * dt;
        s.rot += s.vrot * dt;
        s.life -= dt * 1.1;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = '#FB7185';
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -s.size / 2);
        ctx.lineTo(s.size / 2, s.size / 3);
        ctx.lineTo(-s.size / 2, s.size / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Mini AI Backpack Mascot Leaping onto Chosen Panel
      const startX = W / 2;
      const startY = 204 + Math.sin(t * 4) * 3;
      let mx = startX;
      let my = startY;
      if (anim.jumpSide) {
        const p = anim.jumpProgress;
        const targetX = anim.jumpSide === 'right' ? rightX + panelW / 2 : leftX + panelW / 2;
        const targetY = anim.shatterSide === anim.jumpSide && p > 0.65 ? panelY + 60 : panelY + 12;
        mx = startX + (targetX - startX) * p;
        const arc = Math.sin(p * Math.PI) * 44;
        my = startY + (targetY - startY) * p - arc;
      }

      // Draw Mini Glass Lavender AI Backpack Character
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = '#7C3AED';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-18, -22, 36, 40, 12);
      ctx.fill();
      ctx.stroke();

      // Visor + glowing smiling eyes
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-13, -15, 26, 14, 5);
      ctx.fill();
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-5, -7, 3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, -7, 3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!currentCard) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.hud}>
        <Text style={[styles.hudText, { color: '#E11D48' }]}>
          {'❤️'.repeat(Math.max(0, lives))}{'🤍'.repeat(Math.max(0, MAX_LIVES - lives))}
        </Text>
        <Text style={[styles.hudText, { color: theme.primary }]}>
          خطوة {stepIdx + 1} / {cards.length} • سلسلة x{streak}
        </Text>
        <Text style={[styles.hudText, { color: '#047857' }]}>صح: {correct}</Text>
      </View>

      <View style={[styles.qBox, { backgroundColor: theme.cardSoft, borderColor: theme.tealBorder || theme.border }]}>
        <Text style={[styles.qText, { color: theme.text }]}>{formatFormulaText(currentCard.statement)}</Text>
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={{ width: '100%', height: 215, display: 'block', borderRadius: 14 }} />
        </View>
      ) : null}

      {feedback ? (
        <View
          style={[
            styles.fbBox,
            {
              backgroundColor: feedback.ok ? '#ECFDF5' : '#FFF1F2',
              borderColor: feedback.ok ? '#10B981' : '#E11D48',
            },
          ]}
        >
          <Text style={[styles.fbText, { color: feedback.ok ? '#047857' : '#BE123C' }]}>
            {feedback.ok
              ? 'اللوح ثبت! قفزة بطل ✨'
              : `الزجاج اتكسر! الصح: ${formatFormulaText(feedback.rightLabel)}`}
          </Text>
        </View>
      ) : null}

      <View style={styles.btnRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={locked}
          onPress={() => chooseSide('left')}
          style={[styles.choiceBtn, { backgroundColor: '#FFF1F2', borderColor: '#E11D48' }]}
        >
          <Text style={[styles.choiceTitle, { color: '#BE123C' }]}>اللوح الأيسر: غلط ✗</Text>
          <Text style={[styles.choiceSub, { color: '#9F1239' }]}>سهم يسار ←</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={locked}
          onPress={() => chooseSide('right')}
          style={[styles.choiceBtn, { backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}
        >
          <Text style={[styles.choiceTitle, { color: '#047857' }]}>اللوح الأيمن: صح ✓</Text>
          <Text style={[styles.choiceSub, { color: '#065F46' }]}>سهم يمين →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', gap: 10 },
  hud: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hudText: { fontSize: TYPE_SCALE.secondary, fontWeight: '800' },
  qBox: { padding: 12, borderRadius: 14, borderWidth: 1 },
  qText: { fontSize: TYPE_SCALE.bodySm, fontWeight: '900', textAlign: 'right', lineHeight: 23 },
  canvasWrap: { width: '100%', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(139,92,246,0.4)' },
  fbBox: { padding: 9, borderRadius: 12, borderWidth: 1.5, alignItems: 'center' },
  fbText: { fontSize: TYPE_SCALE.secondary, fontWeight: '900', textAlign: 'center' },
  btnRow: { flexDirection: 'row', gap: 10 },
  choiceBtn: { flex: 1, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', gap: 2 },
  choiceTitle: { fontSize: TYPE_SCALE.bodySm, fontWeight: '900' },
  choiceSub: { fontSize: TYPE_SCALE.caption, fontWeight: '700' },
});

export default React.memo(GlassBridgeGameView);
