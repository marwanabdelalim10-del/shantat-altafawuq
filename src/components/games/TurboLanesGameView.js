import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

const LANE_LETTERS = ['أ', 'ب', 'ج', 'د'];
const MAX_LIVES = 3;

function TurboLanesGameView({ rounds = [], onFinish }) {
  const { width: winW, height: winH } = useWindowDimensions();
  const [roundIdx, setRoundIdx] = useState(0);
  const [lane, setLane] = useState(1);
  const [lives, setLives] = useState(MAX_LIVES);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState(null);

  const canvasRef = useRef(null);
  const stateRef = useRef({
    lane: 1,
    carX: 1,
    carVel: 0,
    gateY: 0,
    worldZ: 0,
    paused: false,
    speed: 0.2,
    flashColor: null,
    flashAlpha: 0,
    particles: [],
    finished: false,
  });
  const statsRef = useRef({ correct: 0, streak: 0, maxStreak: 0, lives: MAX_LIVES, missed: [], roundIdx: 0 });
  const timerRef = useRef(null);

  const currentRound = rounds[roundIdx] || null;
  const laneCount = Math.min(4, Math.max(2, currentRound?.options?.length || 4));
  const speedKmh = Math.round(110 + streak * 18);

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
    const isRight = st.lane === r.correctIndex;

    if (isRight) {
      cur.correct += 1;
      cur.streak += 1;
      if (cur.streak > cur.maxStreak) cur.maxStreak = cur.streak;
      st.speed = Math.min(0.34, 0.2 + cur.streak * 0.014);
      st.flashColor = '#10B981';
      st.flashAlpha = 0.45;
      for (let i = 0; i < 24; i += 1) {
        st.particles.push({
          x: st.carX,
          y: 0.84,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.3 - Math.random() * 0.6,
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
      st.speed = 0.2;
      st.flashColor = '#E11D48';
      st.flashAlpha = 0.52;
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
    }, isRight ? 720 : 1450);
  }, [rounds, onFinish]);

  // Full-Screen 60 FPS Perspective Highway Canvas Loop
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
      const st = stateRef.current;

      const prevCarX = st.carX;
      st.carX += (st.lane - st.carX) * Math.min(1, dt * 14);
      st.carVel = (st.carX - prevCarX) / Math.max(0.008, dt);

      if (!st.paused && !st.finished) {
        st.worldZ = (st.worldZ + dt * (2.6 + st.speed * 6.5)) % 1;
        st.gateY += dt * st.speed;
        if (st.gateY >= 0.82) {
          resolveGateHit();
        }
      }

      const horizonY = Math.round(H * 0.25);
      const roadBotY = H;

      // 1. Synthwave Lavender Night Sky
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 20);
      sky.addColorStop(0, '#070512');
      sky.addColorStop(0.55, '#190F38');
      sky.addColorStop(1, '#3B1D7A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, horizonY + 20);

      // Glowing Horizon Sun / AI Core Orb
      const sunGrad = ctx.createRadialGradient(W / 2, horizonY, 8, W / 2, horizonY, Math.min(W, H) * 0.26);
      sunGrad.addColorStop(0, 'rgba(167, 139, 250, 0.72)');
      sunGrad.addColorStop(0.45, 'rgba(109, 40, 217, 0.34)');
      sunGrad.addColorStop(1, 'rgba(13, 11, 26, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(W / 2, horizonY, Math.min(W, H) * 0.26, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling Stars
      ctx.fillStyle = 'rgba(237, 233, 254, 0.75)';
      for (let i = 0; i < 36; i += 1) {
        const sx = (i * 173 + 31) % W;
        const sy = (i * 71 + 13) % Math.max(20, horizonY - 8);
        const tw = 0.5 + 0.5 * Math.sin(t * 2.5 + i);
        ctx.globalAlpha = 0.35 + tw * 0.65;
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + (i % 2) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Ground Plane with Scrolling Perspective Grid Strips (unmistakable forward motion!)
      const groundGrad = ctx.createLinearGradient(0, horizonY, 0, roadBotY);
      groundGrad.addColorStop(0, '#120C29');
      groundGrad.addColorStop(1, '#090616');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, horizonY, W, roadBotY - horizonY);

      // 3. Perspective Highway Geometry
      const topW = Math.min(W * 0.26, 220);
      const botW = Math.min(W * 0.92, 860);
      const leftTop = (W - topW) / 2;
      const leftBot = (W - botW) / 2;

      const projectY = (z) => horizonY + (roadBotY - horizonY) * (z * z);
      const roadMetrics = (z) => {
        const y = projectY(z);
        const frac = (y - horizonY) / Math.max(1, roadBotY - horizonY);
        const w = topW + (botW - topW) * frac;
        const left = (W - w) / 2;
        return { y, w, left, right: left + w, frac };
      };

      // Alternating moving asphalt bands (gives instant strong feeling of high-speed movement!)
      const STRIPS = 12;
      for (let i = 0; i < STRIPS; i += 1) {
        const z0 = (i + st.worldZ) / STRIPS;
        const z1 = Math.min(1, (i + 1 + st.worldZ) / STRIPS);
        if (z0 >= 1) continue;
        const m0 = roadMetrics(z0);
        const m1 = roadMetrics(z1);

        // Side ground perspective pulse line
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, m0.y);
        ctx.lineTo(W, m0.y);
        ctx.stroke();

        // Alternating highway asphalt shade
        ctx.fillStyle = i % 2 === 0 ? '#1C163B' : '#241C4C';
        ctx.beginPath();
        ctx.moveTo(m0.left, m0.y);
        ctx.lineTo(m0.right, m0.y);
        ctx.lineTo(m1.right, m1.y);
        ctx.lineTo(m1.left, m1.y);
        ctx.closePath();
        ctx.fill();

        // Glowing red/lavender alternating rumble curbs on road shoulders
        const curb0 = Math.max(4, m0.w * 0.025);
        const curb1 = Math.max(4, m1.w * 0.025);
        ctx.fillStyle = i % 2 === 0 ? '#7C3AED' : '#67E8F9';
        // Left curb
        ctx.beginPath();
        ctx.moveTo(m0.left - curb0, m0.y);
        ctx.lineTo(m0.left, m0.y);
        ctx.lineTo(m1.left, m1.y);
        ctx.lineTo(m1.left - curb1, m1.y);
        ctx.closePath();
        ctx.fill();
        // Right curb
        ctx.beginPath();
        ctx.moveTo(m0.right, m0.y);
        ctx.lineTo(m0.right + curb0, m0.y);
        ctx.lineTo(m1.right + curb1, m1.y);
        ctx.lineTo(m1.right, m1.y);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Passing Neon Roadside Light Poles (rushing past on both sides!)
      const POLES = 6;
      for (let i = 0; i < POLES; i += 1) {
        const z = ((i + st.worldZ) / POLES);
        if (z <= 0.06 || z >= 1) continue;
        const m = roadMetrics(z);
        const poleH = 18 + m.frac * 110;
        const poleW = 2 + m.frac * 5;
        const offsetOut = 10 + m.frac * 36;
        const drawPole = (px) => {
          ctx.fillStyle = '#4C1D95';
          ctx.fillRect(px - poleW / 2, m.y - poleH, poleW, poleH);
          ctx.save();
          ctx.shadowColor = '#67E8F9';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#67E8F9';
          ctx.beginPath();
          ctx.arc(px, m.y - poleH, 2.5 + m.frac * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        drawPole(m.left - offsetOut);
        drawPole(m.right + offsetOut);
      }

      // 5. Animated Dashed Lane Dividers
      ctx.save();
      ctx.strokeStyle = 'rgba(221, 214, 254, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([22, 22]);
      ctx.lineDashOffset = -st.worldZ * 88;
      for (let i = 1; i < laneCount; i += 1) {
        const f = i / laneCount;
        ctx.beginPath();
        ctx.moveTo(leftTop + topW * f, horizonY);
        ctx.lineTo(leftBot + botW * f, roadBotY);
        ctx.stroke();
      }
      ctx.restore();

      const projectLane = (laneF, z) => {
        const m = roadMetrics(z);
        const lw = m.w / laneCount;
        return { x: m.left + lw * (laneF + 0.5), y: m.y, lw, frac: m.frac };
      };

      // 6. Approaching 3D Glowing Answer Gates (أ / ب / ج / د)
      const gZ = Math.max(0.12, Math.min(0.88, st.gateY));
      const gScale = 0.45 + gZ * 0.85;
      for (let i = 0; i < laneCount; i += 1) {
        const pt = projectLane(i, gZ);
        const gw = pt.lw * 0.84;
        const gh = 40 * gScale;
        const selected = i === st.lane;
        ctx.save();
        ctx.shadowColor = selected ? '#67E8F9' : '#8B5CF6';
        ctx.shadowBlur = selected ? 18 : 8;
        ctx.fillStyle = selected ? 'rgba(109, 40, 217, 0.94)' : 'rgba(20, 16, 48, 0.9)';
        ctx.strokeStyle = selected ? '#67E8F9' : '#A78BFA';
        ctx.lineWidth = selected ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.roundRect(pt.x - gw / 2, pt.y - gh, gw, gh, 12 * gScale);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.round(18 * gScale)}px Cairo, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_LETTERS[i] || String(i + 1), pt.x, pt.y - gh / 2 + 1);
        ctx.restore();
      }

      // 7. Sculpted 3D Neon Sports Car with Banking & Turbo Flame (z = 0.86)
      const carPt = projectLane(st.carX, 0.86);
      const cw = Math.min(82, carPt.lw * 0.54);
      const ch = cw * 0.92;
      const tilt = Math.max(-0.18, Math.min(0.18, st.carVel * 0.035));

      ctx.save();
      ctx.translate(carPt.x, carPt.y - ch * 0.35);
      ctx.rotate(tilt);

      // Headlight Beams
      const beam = ctx.createLinearGradient(0, -ch * 0.45, 0, -165);
      beam.addColorStop(0, 'rgba(103, 232, 249, 0.42)');
      beam.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.36, -ch * 0.45);
      ctx.lineTo(-cw * 0.95, -165);
      ctx.lineTo(cw * 0.95, -165);
      ctx.lineTo(cw * 0.36, -ch * 0.45);
      ctx.closePath();
      ctx.fill();

      // Ground Shadow + Underbody Neon Glow
      ctx.shadowColor = '#67E8F9';
      ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(10, 6, 24, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, ch * 0.44, cw * 0.55, ch * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Dynamic Exhaust Turbo Flame
      const flameH = 12 + Math.sin(t * 36) * 5 + (st.speed > 0.23 ? 10 : 0);
      const flame = ctx.createLinearGradient(0, ch * 0.45, 0, ch * 0.45 + flameH);
      flame.addColorStop(0, '#67E8F9');
      flame.addColorStop(0.5, '#A78BFA');
      flame.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.22, ch * 0.45);
      ctx.lineTo(-cw * 0.12, ch * 0.45 + flameH);
      ctx.lineTo(-cw * 0.04, ch * 0.45);
      ctx.moveTo(cw * 0.04, ch * 0.45);
      ctx.lineTo(cw * 0.12, ch * 0.45 + flameH);
      ctx.lineTo(cw * 0.22, ch * 0.45);
      ctx.fill();

      // Car Chassis
      const bodyGrad = ctx.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
      bodyGrad.addColorStop(0, '#DDD6FE');
      bodyGrad.addColorStop(0.45, '#7C3AED');
      bodyGrad.addColorStop(1, '#3B0764');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 16);
      ctx.fill();
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Cockpit Glass
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-cw * 0.34, -ch * 0.24, cw * 0.68, ch * 0.38, 8);
      ctx.fill();

      // Rear Spoiler + LED Tail Bar
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(-cw * 0.4, ch * 0.32, cw * 0.8, 5);
      ctx.restore();

      // 8. Burst Particles
      st.particles = st.particles.filter((p) => p.life > 0);
      for (const p of st.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.7;
        const pp = projectLane(p.x, Math.max(0.1, Math.min(0.96, p.y)));
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (st.flashAlpha > 0.01 && st.flashColor) {
        ctx.fillStyle = st.flashColor;
        ctx.globalAlpha = st.flashAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        st.flashAlpha *= 0.86;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [laneCount, resolveGateHit, winW, winH]);

  if (!currentRound) return null;

  return (
    <View
      style={[
        styles.fullRoot,
        Platform.OS === 'web'
          ? { width: '100vw', height: 'calc(100vh - 52px)', minHeight: Math.max(460, winH - 52) }
          : null,
      ]}
    >
      {/* Full-Viewport Live 60 FPS Highway Canvas */}
      {Platform.OS === 'web' ? (
        <canvas
          ref={canvasRef}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
        />
      ) : null}

      {/* Floating Translucent Top HUD & Question */}
      <View style={styles.topOverlay}>
        <View style={styles.hudBar}>
          <Text style={styles.hudHearts}>
            {'❤️'.repeat(Math.max(0, lives))}{'🤍'.repeat(Math.max(0, MAX_LIVES - lives))}
          </Text>
          <View style={styles.speedPill}>
            <Text style={styles.speedText}>{speedKmh} km/h • سلسلة x{streak}</Text>
          </View>
          <Text style={styles.hudScore}>
            سؤال {roundIdx + 1}/{rounds.length} • صح {correct}
          </Text>
        </View>

        <View style={styles.qOverlayCard}>
          <Text style={styles.qOverlayText}>{formatFormulaText(currentRound.question)}</Text>
        </View>

        {feedback ? (
          <View
            style={[
              styles.fbPill,
              { backgroundColor: feedback.ok ? 'rgba(16,185,129,0.92)' : 'rgba(225,29,72,0.94)' },
            ]}
          >
            <Text style={styles.fbText}>
              {feedback.ok ? 'تيربو! إجابة صحيحة 🚀' : `الإجابة الصح: ${formatFormulaText(feedback.rightText)}`}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Bottom Floating Translucent Lane Dock & Steering Controls */}
      <View style={styles.bottomDock}>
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
                    backgroundColor: active ? 'rgba(109, 40, 217, 0.92)' : 'rgba(15, 12, 34, 0.84)',
                    borderColor: active ? '#67E8F9' : 'rgba(196, 181, 253, 0.35)',
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                <View style={[styles.letterBadge, { backgroundColor: active ? '#67E8F9' : '#6D28D9' }]}>
                  <Text style={{ color: active ? '#0D0B1A' : '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                    {LANE_LETTERS[idx]}
                  </Text>
                </View>
                <Text style={styles.laneText} numberOfLines={2}>
                  {formatFormulaText(opt)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.steerRow}>
          <TouchableOpacity activeOpacity={0.8} onPress={() => moveLane(lane - 1)} style={styles.steerBtn}>
            <Text style={styles.steerText}>◀ يسار</Text>
          </TouchableOpacity>
          <Text style={styles.hintKey}>أسهم الكيبورد ← → أو اضغط على الحارة</Text>
          <TouchableOpacity activeOpacity={0.8} onPress={() => moveLane(lane + 1)} style={styles.steerBtn}>
            <Text style={styles.steerText}>يمين ▶</Text>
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
  speedPill: { backgroundColor: 'rgba(103, 232, 249, 0.16)', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  speedText: { color: '#67E8F9', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  hudScore: { color: '#F5F3FF', fontSize: TYPE_SCALE.caption, fontWeight: '800' },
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
  bottomDock: { paddingHorizontal: 14, paddingBottom: 14, gap: 8, zIndex: 5, maxWidth: 820, width: '100%', alignSelf: 'center' },
  lanesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  laneCard: {
    width: '48.5%',
    flexGrow: 1,
    padding: 10,
    borderRadius: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  letterBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  laneText: { flex: 1, color: '#F5F3FF', fontSize: TYPE_SCALE.caption, fontWeight: '800', textAlign: 'right' },
  steerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  steerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(109, 40, 217, 0.85)',
    borderWidth: 1,
    borderColor: '#C4B5FD',
  },
  steerText: { color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  hintKey: { color: '#DDD6FE', fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'center', flex: 1 },
});

export default React.memo(TurboLanesGameView);
