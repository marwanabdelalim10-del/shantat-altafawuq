import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

const MAX_LIVES = 3;

function GlassBridgeGameView({ cards = [], onFinish }) {
  const { width: winW, height: winH } = useWindowDimensions();
  const [stepIdx, setStepIdx] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [locked, setLocked] = useState(false);

  const canvasRef = useRef(null);
  const animRef = useRef({
    jumpSide: null,
    jumpProgress: 0,
    shatterSide: null,
    shards: [],
    bridgeScroll: 0,
    targetScroll: 0,
    glowSide: null,
  });
  const statsRef = useRef({ correct: 0, streak: 0, maxStreak: 0, lives: MAX_LIVES, missed: [], stepIdx: 0 });
  const timerRef = useRef(null);

  const currentCard = cards[stepIdx] || null;

  const chooseSide = useCallback(
    (side) => {
      if (locked || !currentCard) return;
      setLocked(true);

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
        setFeedback({ ok: true, rightLabel: currentCard.correctAnswer || '' });
      } else {
        cur.streak = 0;
        cur.lives -= 1;
        cur.missed.push({
          statement: currentCard.statement,
          correctAnswer: currentCard.correctAnswer || (currentCard.isTrue ? 'العبارة صحيحة' : 'العبارة خاطئة'),
        });
        anim.shatterSide = side;
        anim.shards = Array.from({ length: 22 }, (_, i) => ({
          x: side === 'right' ? 0.62 + (Math.random() - 0.5) * 0.16 : 0.38 + (Math.random() - 0.5) * 0.16,
          y: 0.56 + (Math.random() - 0.5) * 0.06,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.18 - Math.random() * 0.25,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 8,
          size: 10 + (i % 5) * 4,
          life: 1,
        }));
        setStreak(0);
        setLives(cur.lives);
        setFeedback({
          ok: false,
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
        anim.targetScroll += 1;
        setFeedback(null);
        setLocked(false);
        setStepIdx(cur.stepIdx);
      }, isRight ? 820 : 1450);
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

  // Full-Screen 60 FPS Perspective Glass Bridge Canvas
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(420, Math.min(1280, Math.round(winW)));
    const H = Math.max(420, Math.min(920, Math.round(winH - 54)));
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
      anim.bridgeScroll += (anim.targetScroll - anim.bridgeScroll) * Math.min(1, dt * 6);

      // Deep Starry Nebula Sky
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070512');
      bg.addColorStop(0.45, '#1B103C');
      bg.addColorStop(1, '#090616');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Drifting Stars
      ctx.fillStyle = '#EDE9FE';
      for (let i = 0; i < 42; i += 1) {
        const sx = (i * 191 + 29) % W;
        const sy = ((i * 89 + anim.bridgeScroll * 28) % H);
        ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + (i % 2) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const horizonY = Math.round(H * 0.24);
      const railTopW = Math.min(W * 0.24, 210);
      const railBotW = Math.min(W * 0.72, 620);

      // Glowing Perspective Bridge Cables & Side Rails
      ctx.save();
      ctx.shadowColor = '#8B5CF6';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo((W - railTopW) / 2, horizonY);
      ctx.lineTo((W - railBotW) / 2, H);
      ctx.moveTo((W + railTopW) / 2, horizonY);
      ctx.lineTo((W + railBotW) / 2, H);
      ctx.stroke();
      ctx.restore();

      // Receding Distant Glass Rows (smooth perspective scroll!)
      const fracScroll = anim.bridgeScroll % 1;
      for (let r = 0; r < 4; r += 1) {
        const z = 0.14 + (r + fracScroll * 0.5) * 0.12;
        if (z >= 0.54) continue;
        const y = horizonY + (H - horizonY) * (z * z * 1.45);
        const spanW = railTopW + (railBotW - railTopW) * ((y - horizonY) / (H - horizonY));
        const pw = spanW * 0.42;
        const ph = 18 + z * 42;
        const gap = spanW * 0.08;
        ctx.fillStyle = `rgba(196, 181, 253, ${0.12 + z * 0.22})`;
        ctx.strokeStyle = `rgba(196, 181, 253, ${0.28 + z * 0.4})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(W / 2 - gap / 2 - pw, y, pw, ph, 9);
        ctx.roundRect(W / 2 + gap / 2, y, pw, ph, 9);
        ctx.fill();
        ctx.stroke();
      }

      // Active Glass Panels Row (Center Foreground)
      const panelY = Math.round(H * 0.5);
      const panelH = Math.round(Math.min(82, H * 0.13));
      const spanActive = railTopW + (railBotW - railTopW) * ((panelY - horizonY) / (H - horizonY));
      const panelW = spanActive * 0.44;
      const gap = spanActive * 0.08;
      const leftX = W / 2 - gap / 2 - panelW;
      const rightX = W / 2 + gap / 2;

      const drawPanel = (x, side, label) => {
        if (anim.shatterSide === side && anim.jumpProgress > 0.55) return;
        const isGlow = anim.glowSide === side && anim.jumpProgress > 0.45;
        ctx.save();
        ctx.shadowColor = isGlow ? '#34D399' : '#8B5CF6';
        ctx.shadowBlur = isGlow ? 24 : 12;
        ctx.fillStyle = isGlow ? 'rgba(16, 185, 129, 0.55)' : 'rgba(221, 214, 254, 0.24)';
        ctx.strokeStyle = isGlow ? '#34D399' : '#DDD6FE';
        ctx.lineWidth = isGlow ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.roundRect(x, panelY, panelW, panelH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.roundRect(x + 8, panelY + 7, panelW - 16, 14, 7);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 18px Cairo, sans-serif';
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
        s.vy += 0.95 * dt;
        s.rot += s.vrot * dt;
        s.life -= dt * 1.1;
        ctx.save();
        ctx.translate(s.x * W, s.y * H);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = '#FB7185';
        ctx.strokeStyle = '#FFE4E6';
        ctx.lineWidth = 1.4;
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

      // Leaping AI Backpack Mascot
      const startX = W / 2;
      const startY = Math.round(H * 0.72) + Math.sin(t * 4.2) * 4;
      let mx = startX;
      let my = startY;
      if (anim.jumpSide) {
        const p = anim.jumpProgress;
        const targetX = anim.jumpSide === 'right' ? rightX + panelW / 2 : leftX + panelW / 2;
        const targetY = anim.shatterSide === anim.jumpSide && p > 0.65 ? panelY + 95 : panelY + panelH * 0.25;
        mx = startX + (targetX - startX) * p;
        const arc = Math.sin(p * Math.PI) * 68;
        my = startY + (targetY - startY) * p - arc;
      }

      ctx.save();
      ctx.translate(mx, my);
      ctx.shadowColor = '#67E8F9';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#7C3AED';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-24, -28, 48, 52, 16);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-17, -19, 34, 18, 7);
      ctx.fill();
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-6.5, -9, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.5, -9, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [winW, winH]);

  if (!currentCard) return null;

  return (
    <View
      style={[
        styles.fullRoot,
        Platform.OS === 'web'
          ? { width: '100vw', height: 'calc(100vh - 52px)', minHeight: Math.max(460, winH - 52) }
          : null,
      ]}
    >
      {Platform.OS === 'web' ? (
        <canvas
          ref={canvasRef}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
        />
      ) : null}

      <View style={styles.topOverlay}>
        <View style={styles.hudBar}>
          <Text style={styles.hudHearts}>
            {'❤️'.repeat(Math.max(0, lives))}{'🤍'.repeat(Math.max(0, MAX_LIVES - lives))}
          </Text>
          <Text style={styles.hudMid}>
            خطوة {stepIdx + 1} / {cards.length} • سلسلة x{streak}
          </Text>
          <Text style={styles.hudScore}>صح: {correct}</Text>
        </View>

        <View style={styles.qOverlayCard}>
          <Text style={styles.qOverlayText}>{formatFormulaText(currentCard.statement)}</Text>
        </View>

        {feedback ? (
          <View
            style={[
              styles.fbPill,
              { backgroundColor: feedback.ok ? 'rgba(16,185,129,0.92)' : 'rgba(225,29,72,0.94)' },
            ]}
          >
            <Text style={styles.fbText}>
              {feedback.ok
                ? 'اللوح ثبت! قفزة بطل ✨'
                : `الزجاج اتكسر! الصح: ${formatFormulaText(feedback.rightLabel)}`}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.bottomDock}>
        <View style={styles.btnRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={locked}
            onPress={() => chooseSide('left')}
            style={[styles.choiceBtn, { backgroundColor: 'rgba(190, 18, 60, 0.88)', borderColor: '#FDA4AF' }]}
          >
            <Text style={styles.choiceTitle}>اللوح الأيسر: غلط ✗</Text>
            <Text style={styles.choiceSub}>سهم يسار ←</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={locked}
            onPress={() => chooseSide('right')}
            style={[styles.choiceBtn, { backgroundColor: 'rgba(4, 120, 87, 0.9)', borderColor: '#6EE7B7' }]}
          >
            <Text style={styles.choiceTitle}>اللوح الأيمن: صح ✓</Text>
            <Text style={styles.choiceSub}>سهم يمين →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullRoot: { flex: 1, width: '100%', height: '100%', position: 'relative', justifyContent: 'space-between', overflow: 'hidden' },
  topOverlay: { paddingHorizontal: 14, paddingTop: 10, gap: 8, zIndex: 5, maxWidth: 820, width: '100%', alignSelf: 'center' },
  hudBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(13, 11, 26, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  hudHearts: { fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  hudMid: { color: '#67E8F9', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  hudScore: { color: '#6EE7B7', fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  qOverlayCard: {
    backgroundColor: 'rgba(15, 12, 34, 0.86)',
    borderWidth: 1.5,
    borderColor: 'rgba(196, 181, 253, 0.45)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  qOverlayText: { color: '#FFFFFF', fontSize: TYPE_SCALE.bodySm, fontWeight: '900', textAlign: 'right', lineHeight: 23 },
  fbPill: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, alignSelf: 'center' },
  fbText: { color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '900', textAlign: 'center' },
  bottomDock: { paddingHorizontal: 14, paddingBottom: 16, zIndex: 5, maxWidth: 820, width: '100%', alignSelf: 'center' },
  btnRow: { flexDirection: 'row', gap: 12 },
  choiceBtn: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', gap: 2 },
  choiceTitle: { color: '#FFFFFF', fontSize: TYPE_SCALE.bodySm, fontWeight: '900' },
  choiceSub: { color: '#F5F3FF', fontSize: TYPE_SCALE.caption, fontWeight: '700' },
});

export default React.memo(GlassBridgeGameView);
