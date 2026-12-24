import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

const LANE_LETTERS = ['أ', 'ب', 'ج', 'د'];
const MAX_LIVES = 3;

function TurboLanesGameView({ theme, rounds = [], onFinish }) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [lane, setLane] = useState(1); // 0..3 (left-to-right on canvas)
  const [lives, setLives] = useState(MAX_LIVES);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState(null); // { ok, rightText }

  const canvasRef = useRef(null);
  const stateRef = useRef({
    lane: 1,
    carX: 1,
    gateY: 0,
    roadOffset: 0,
    paused: false,
    speed: 0.21,
    flashColor: null,
    flashAlpha: 0,
    particles: [],
    finished: false,
  });
  const statsRef = useRef({ correct: 0, streak: 0, maxStreak: 0, lives: MAX_LIVES, missed: [], roundIdx: 0 });
  const timerRef = useRef(null);

  const currentRound = rounds[roundIdx] || null;
  const laneCount = Math.min(4, Math.max(2, currentRound?.options?.length || 4));

  const moveLane = useCallback(
    (nextLane) => {
      const clamped = Math.max(0, Math.min(laneCount - 1, nextLane));
      stateRef.current.lane = clamped;
      setLane(clamped);
    },
    [laneCount]
  );

  // Keyboard arrow / A-D / 1-4 controls on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (ev) => {
      if (stateRef.current.paused || stateRef.current.finished) return;
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        ev.preventDefault();
        moveLane(stateRef.current.lane - 1);
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        ev.preventDefault();
        moveLane(stateRef.current.lane + 1);
      } else if (ev.key >= '1' && ev.key <= '4') {
        moveLane(Number(ev.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveLane]);

  const resolveGateHit = useCallback(() => {
    const st = stateRef.current;
    const cur = statsRef.current;
    const r = rounds[cur.roundIdx];
    if (!r || st.paused || st.finished) return;

    st.paused = true;
    const hitLane = st.lane;
    const isRight = hitLane === r.correctIndex;

    if (isRight) {
      cur.correct += 1;
      cur.streak += 1;
      if (cur.streak > cur.maxStreak) cur.maxStreak = cur.streak;
      st.speed = Math.min(0.36, 0.21 + cur.streak * 0.015);
      st.flashColor = '#10B981';
      st.flashAlpha = 0.55;
      for (let i = 0; i < 16; i += 1) {
        st.particles.push({
          x: st.carX,
          y: 0.82,
          vx: (Math.random() - 0.5) * 0.65,
          vy: -0.25 - Math.random() * 0.45,
          life: 1,
          color: i % 2 === 0 ? '#67E8F9' : '#FDE047',
        });
      }
      setCorrect(cur.correct);
      setStreak(cur.streak);
      setFeedback({ ok: true, rightText: r.options[r.correctIndex] });
    } else {
      cur.streak = 0;
      cur.lives -= 1;
      cur.missed.push({
        statement: r.question,
        correctAnswer: r.options[r.correctIndex] || '',
      });
      st.speed = 0.21;
      st.flashColor = '#E11D48';
      st.flashAlpha = 0.6;
      setStreak(0);
      setLives(cur.lives);
      setFeedback({ ok: false, rightText: r.options[r.correctIndex] });
    }

    timerRef.current = setTimeout(() => {
      if (cur.lives <= 0 || cur.roundIdx + 1 >= rounds.length) {
        st.finished = true;
        if (onFinish) {
          onFinish({
            correct: cur.correct,
            total: cur.roundIdx + 1,
            maxStreak: cur.maxStreak,
            missed: cur.missed,
          });
        }
        return;
      }
      cur.roundIdx += 1;
      st.gateY = 0;
      st.paused = false;
      setFeedback(null);
      setRoundIdx(cur.roundIdx);
    }, isRight ? 750 : 1450);
  }, [rounds, onFinish]);

  // Real-time 60 FPS Canvas Highway Render Loop
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 520;
    const H = 260;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = null;
    let lastTs = performance.now();

    const draw = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;

      // Smooth spring steering
      st.carX += (st.lane - st.carX) * Math.min(1, dt * 15);

      if (!st.paused && !st.finished) {
        st.roadOffset = (st.roadOffset + dt * (260 + st.speed * 420)) % 48;
        st.gateY += dt * st.speed;
        if (st.gateY >= 0.8) {
          resolveGateHit();
        }
      }

      // Sky & Twilight Lavender Horizon
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0D0B1A');
      sky.addColorStop(0.32, '#1E1344');
      sky.addColorStop(1, '#15102E');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Highway Trapezoid
      const topW = W * 0.56;
      const botW = W * 0.94;
      const roadTopY = 26;
      const roadBotY = H;
      const leftTop = (W - topW) / 2;
      const rightTop = leftTop + topW;
      const leftBot = (W - botW) / 2;
      const rightBot = leftBot + botW;

      const roadGrad = ctx.createLinearGradient(0, roadTopY, 0, roadBotY);
      roadGrad.addColorStop(0, '#1B163A');
      roadGrad.addColorStop(1, '#261E52');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(leftTop, roadTopY);
      ctx.lineTo(rightTop, roadTopY);
      ctx.lineTo(rightBot, roadBotY);
      ctx.lineTo(leftBot, roadBotY);
      ctx.closePath();
      ctx.fill();

      // Glowing Neon Road Edges
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(leftTop, roadTopY);
      ctx.lineTo(leftBot, roadBotY);
      ctx.moveTo(rightTop, roadTopY);
      ctx.lineTo(rightBot, roadBotY);
      ctx.stroke();

      // Dashed Lane Dividers
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 18]);
      ctx.lineDashOffset = -st.roadOffset;
      for (let i = 1; i < laneCount; i += 1) {
        const f = i / laneCount;
        ctx.beginPath();
        ctx.moveTo(leftTop + topW * f, roadTopY);
        ctx.lineTo(leftBot + botW * f, roadBotY);
        ctx.stroke();
      }
      ctx.restore();

      // Helper to map (laneFloat, progressY 0..1) -> screen (x, y, laneWidth)
      const project = (laneF, py) => {
        const y = roadTopY + (roadBotY - roadTopY) * py;
        const curW = topW + (botW - topW) * py;
        const curLeft = (W - curW) / 2;
        const lw = curW / laneCount;
        return { x: curLeft + lw * (laneF + 0.5), y, lw };
      };

      // Approaching Answer Gates (أ / ب / ج / د)
      const gY = Math.max(0.04, Math.min(0.86, st.gateY));
      const scale = 0.55 + gY * 0.55;
      for (let i = 0; i < laneCount; i += 1) {
        const pt = project(i, gY);
        const gw = pt.lw * 0.82;
        const gh = 30 * scale;
        const isSelectedLane = i === st.lane;
        ctx.save();
        ctx.fillStyle = isSelectedLane ? 'rgba(124, 58, 237, 0.92)' : 'rgba(30, 27, 75, 0.88)';
        ctx.strokeStyle = isSelectedLane ? '#67E8F9' : '#A78BFA';
        ctx.lineWidth = isSelectedLane ? 2.6 : 1.5;
        ctx.beginPath();
        ctx.roundRect(pt.x - gw / 2, pt.y - gh / 2, gw, gh, 9 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.round(14 * scale)}px Cairo, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_LETTERS[i] || String(i + 1), pt.x, pt.y + 1);
        ctx.restore();
      }

      // Sleek Neon Lavender Sports Car at bottom (py = 0.84)
      const carPt = project(st.carX, 0.84);
      const cw = Math.min(54, carPt.lw * 0.56);
      const ch = 44;

      // Headlight beams
      const beam = ctx.createLinearGradient(carPt.x, carPt.y - ch / 2, carPt.x, carPt.y - 95);
      beam.addColorStop(0, 'rgba(103, 232, 249, 0.35)');
      beam.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(carPt.x - cw * 0.38, carPt.y - ch * 0.45);
      ctx.lineTo(carPt.x - cw * 0.8, carPt.y - 95);
      ctx.lineTo(carPt.x + cw * 0.8, carPt.y - 95);
      ctx.lineTo(carPt.x + cw * 0.38, carPt.y - ch * 0.45);
      ctx.closePath();
      ctx.fill();

      // Car Body
      const bodyGrad = ctx.createLinearGradient(carPt.x - cw / 2, carPt.y - ch / 2, carPt.x + cw / 2, carPt.y + ch / 2);
      bodyGrad.addColorStop(0, '#C4B5FD');
      bodyGrad.addColorStop(0.5, '#7C3AED');
      bodyGrad.addColorStop(1, '#4C1D95');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(carPt.x - cw / 2, carPt.y - ch / 2, cw, ch, 12);
      ctx.fill();
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Windshield
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(carPt.x - cw * 0.34, carPt.y - ch * 0.24, cw * 0.68, ch * 0.34, 6);
      ctx.fill();

      // Tail lights
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(carPt.x - cw * 0.38, carPt.y + ch * 0.34, cw * 0.22, 4);
      ctx.fillRect(carPt.x + cw * 0.16, carPt.y + ch * 0.34, cw * 0.22, 4);

      // Turbo burst particles
      st.particles = st.particles.filter((p) => p.life > 0);
      for (const p of st.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.8;
        const pp = project(p.x, Math.max(0.05, Math.min(0.98, p.y)));
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Hit flash overlay
      if (st.flashAlpha > 0.01 && st.flashColor) {
        ctx.fillStyle = st.flashColor;
        ctx.globalAlpha = st.flashAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        st.flashAlpha *= 0.88;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [laneCount, resolveGateHit]);

  if (!currentRound) return null;

  return (
    <View style={styles.wrap}>
      {/* Top HUD */}
      <View style={styles.hud}>
        <Text style={[styles.hudText, { color: '#E11D48' }]}>
          {'❤️'.repeat(Math.max(0, lives))}{'🤍'.repeat(Math.max(0, MAX_LIVES - lives))}
        </Text>
        <Text style={[styles.hudText, { color: theme.primary }]}>
          سؤال {roundIdx + 1} / {rounds.length} • سلسلة x{streak}
        </Text>
        <Text style={[styles.hudText, { color: '#047857' }]}>صح: {correct}</Text>
      </View>

      {/* Question Banner */}
      <View style={[styles.qBox, { backgroundColor: theme.cardSoft, borderColor: theme.tealBorder || theme.border }]}>
        <Text style={[styles.qText, { color: theme.text }]}>{formatFormulaText(currentRound.question)}</Text>
      </View>

      {/* Live 60 FPS Highway Canvas */}
      {Platform.OS === 'web' ? (
        <View style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={{ width: '100%', height: 220, display: 'block', borderRadius: 14 }} />
        </View>
      ) : null}

      {/* Feedback Banner */}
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
            {feedback.ok ? 'تيربو! إجابة صحيحة 🚀' : `الإجابة الصح: ${formatFormulaText(feedback.rightText)}`}
          </Text>
        </View>
      ) : null}

      {/* 4 Interactive Lane Cards (Tap to Steer Directly!) */}
      <View style={styles.lanesGrid}>
        {currentRound.options.slice(0, 4).map((opt, idx) => {
          const active = lane === idx;
          return (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.85}
              onPress={() => moveLane(idx)}
              style={[
                styles.laneCard,
                {
                  backgroundColor: active ? theme.tealSoft || '#F3EEFF' : theme.card,
                  borderColor: active ? theme.teal || '#6D28D9' : theme.border,
                  borderWidth: active ? 2 : 1,
                },
              ]}
            >
              <View style={[styles.letterBadge, { backgroundColor: active ? theme.teal || '#6D28D9' : theme.cardSoft }]}>
                <Text style={{ color: active ? '#FFFFFF' : theme.text, fontSize: 12, fontWeight: '900' }}>
                  {LANE_LETTERS[idx]}
                </Text>
              </View>
              <Text style={[styles.laneText, { color: theme.text }]} numberOfLines={2}>
                {formatFormulaText(opt)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Steering Controls for Mobile / Quick Click */}
      <View style={styles.steerRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => moveLane(lane - 1)}
          style={[styles.steerBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
        >
          <Text style={[styles.steerText, { color: theme.text }]}>◀ يسار</Text>
        </TouchableOpacity>
        <Text style={[styles.hintKey, { color: theme.muted }]}>أسهم الكيبورد ← → أو اضغط على الحارة</Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => moveLane(lane + 1)}
          style={[styles.steerBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
        >
          <Text style={[styles.steerText, { color: theme.text }]}>يمين ▶</Text>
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
  lanesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  laneCard: {
    width: '48.5%',
    flexGrow: 1,
    padding: 9,
    borderRadius: 12,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  letterBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  laneText: { flex: 1, fontSize: TYPE_SCALE.caption, fontWeight: '800', textAlign: 'right' },
  steerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  steerBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  steerText: { fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  hintKey: { fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'center', flex: 1 },
});

export default React.memo(TurboLanesGameView);
