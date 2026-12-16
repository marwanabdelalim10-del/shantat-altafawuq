import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import AppIcon from './AppIcon';
import { formatFormulaText } from '../utils/formulaText';

// Inject lightweight SVG stroke-draw keyframes once on Web
let svgAnimInjected = false;
function ensureSvgDrawStyles() {
  if (svgAnimInjected || Platform.OS !== 'web' || typeof document === 'undefined') return;
  svgAnimInjected = true;
  if (document.getElementById('shantat-wb-svg-anim')) return;
  const st = document.createElement('style');
  st.id = 'shantat-wb-svg-anim';
  st.textContent = `
    @keyframes wbDrawLine {
      from { stroke-dashoffset: 420; opacity: 0.3; }
      to { stroke-dashoffset: 0; opacity: 1; }
    }
    @keyframes wbPulseGlow {
      0%, 100% { opacity: 0.55; }
      50% { opacity: 1; }
    }
    .wb-draw {
      stroke-dasharray: 420;
      animation: wbDrawLine 1.1s ease-out forwards;
    }
    .wb-pulse {
      animation: wbPulseGlow 1.8s ease-in-out infinite;
    }
  `;
  document.head.appendChild(st);
}

function detectDiagramKind(subjectId = '', title = '', formula = '') {
  const hay = `${subjectId} ${title} ${formula}`.toLowerCase();
  if (/مقاومة|سلك|نوعية|ρ|pe/.test(hay) && (subjectId === 'physics' || /مقاومة/.test(hay))) {
    return 'wire_cylinder';
  }
  if (/أوم|كيرشوف|دائرة|تيار|جهد|مكثف|ملف/.test(hay) || subjectId === 'physics') {
    return 'ohm_circuit';
  }
  if (subjectId === 'chemistry' || /تفاعل|أكسدة|حديد|حمض|ذرة|عنصر/.test(hay)) {
    return 'chem_reaction';
  }
  if (subjectId === 'math' || /تفاضل|تكامل|مماس|منحنى|دالة|معادلة/.test(hay)) {
    return 'math_axes';
  }
  return 'mind_map';
}

function WebSvgDiagram({ kind, activeBeat = 0, formulaText = '' }) {
  if (Platform.OS !== 'web') return null;

  const h1 = activeBeat % 3 === 0 ? '#67E8F9' : '#A78BFA';
  const h2 = activeBeat % 3 === 1 ? '#FDE68A' : '#67E8F9';
  const h3 = activeBeat % 3 === 2 ? '#34D399' : '#C4B5FD';

  if (kind === 'wire_cylinder') {
    return React.createElement(
      'svg',
      {
        viewBox: '0 0 520 148',
        style: { width: '100%', maxWidth: 460, height: 'auto', display: 'block', margin: '0 auto' },
        role: 'img',
        'aria-label': 'رسم تفاعلي لموصل أسطواني',
      },
      // Axis wire line
      React.createElement('line', {
        x1: 58, y1: 78, x2: 462, y2: 78,
        stroke: 'rgba(167,139,250,0.35)', strokeWidth: 2, strokeDasharray: '6 5',
      }),
      // Cylinder top & bottom lines
      React.createElement('line', { x1: 120, y1: 46, x2: 390, y2: 46, stroke: h1, strokeWidth: 2.6, className: 'wb-draw' }),
      React.createElement('line', { x1: 120, y1: 110, x2: 390, y2: 110, stroke: h1, strokeWidth: 2.6, className: 'wb-draw' }),
      // Cylinder fill body
      React.createElement('rect', { x: 120, y: 46, width: 270, height: 64, fill: 'rgba(103,232,249,0.08)' }),
      // Left ellipse (Cross-section A)
      React.createElement('ellipse', {
        cx: 120, cy: 78, rx: 16, ry: 32,
        fill: 'rgba(139,92,246,0.22)', stroke: h2, strokeWidth: 2.6, className: 'wb-draw',
      }),
      // Right ellipse
      React.createElement('ellipse', {
        cx: 390, cy: 78, rx: 16, ry: 32,
        fill: 'rgba(103,232,249,0.12)', stroke: h1, strokeWidth: 2.2,
      }),
      // Length dimension arrow L
      React.createElement('line', { x1: 126, y1: 24, x2: 384, y2: 24, stroke: h3, strokeWidth: 2, className: 'wb-draw' }),
      React.createElement('text', { x: 255, y: 18, fill: '#FDE68A', fontSize: 15, fontWeight: 700, textAnchor: 'middle', fontStyle: 'italic' }, 'L (طول السلك)'),
      // Area label A
      React.createElement('text', { x: 86, y: 83, fill: '#67E8F9', fontSize: 15, fontWeight: 700, textAnchor: 'end', fontStyle: 'italic' }, 'A'),
      // Electron flow arrow I
      React.createElement('line', { x1: 195, y1: 78, x2: 315, y2: 78, stroke: '#34D399', strokeWidth: 2.4, className: 'wb-pulse' }),
      React.createElement('polygon', { points: '315,72 328,78 315,84', fill: '#34D399' }),
      React.createElement('text', { x: 255, y: 134, fill: '#C4B5FD', fontSize: 13, fontWeight: 600, textAnchor: 'middle' }, formulaText || 'R = ρe · (L / A)')
    );
  }

  if (kind === 'ohm_circuit') {
    return React.createElement(
      'svg',
      {
        viewBox: '0 0 520 148',
        style: { width: '100%', maxWidth: 460, height: 'auto', display: 'block', margin: '0 auto' },
      },
      // Outer loop
      React.createElement('rect', {
        x: 95, y: 26, width: 330, height: 96, rx: 14,
        fill: 'none', stroke: h1, strokeWidth: 2.4, className: 'wb-draw',
      }),
      // Resistor zigzag on top
      React.createElement('polyline', {
        points: '205,26 218,14 232,38 246,14 260,38 274,14 288,38 302,14 315,26',
        fill: 'none', stroke: h2, strokeWidth: 3, className: 'wb-draw',
      }),
      React.createElement('text', { x: 260, y: 56, fill: '#FDE68A', fontSize: 14, fontWeight: 700, textAnchor: 'middle' }, 'R (المقاومة)'),
      // Battery badge on bottom
      React.createElement('rect', { x: 215, y: 108, width: 90, height: 26, rx: 8, fill: '#1F1B38', stroke: h3, strokeWidth: 2 }),
      React.createElement('text', { x: 260, y: 126, fill: '#67E8F9', fontSize: 13, fontWeight: 700, textAnchor: 'middle' }, 'V (البطارية)'),
      // Current indicator
      React.createElement('text', { x: 448, y: 78, fill: '#34D399', fontSize: 14, fontWeight: 700, textAnchor: 'start' }, 'I ↓')
    );
  }

  if (kind === 'chem_reaction') {
    return React.createElement(
      'svg',
      {
        viewBox: '0 0 520 140',
        style: { width: '100%', maxWidth: 460, height: 'auto', display: 'block', margin: '0 auto' },
      },
      React.createElement('circle', { cx: 120, cy: 70, r: 34, fill: 'rgba(139,92,246,0.18)', stroke: h1, strokeWidth: 2.4, className: 'wb-draw' }),
      React.createElement('text', { x: 120, y: 75, fill: '#F5F3FF', fontSize: 14, fontWeight: 700, textAnchor: 'middle' }, 'المتفاعلات'),
      React.createElement('line', { x1: 174, y1: 70, x2: 332, y2: 70, stroke: h2, strokeWidth: 2.8, className: 'wb-draw' }),
      React.createElement('polygon', { points: '332,63 346,70 332,77', fill: h2 }),
      React.createElement('text', { x: 256, y: 56, fill: '#FDE68A', fontSize: 12.5, fontWeight: 700, textAnchor: 'middle' }, 'شرط التفاعل / Δ'),
      React.createElement('circle', { cx: 400, cy: 70, r: 34, fill: 'rgba(16,185,129,0.16)', stroke: h3, strokeWidth: 2.4, className: 'wb-draw' }),
      React.createElement('text', { x: 400, y: 75, fill: '#ECFDF5', fontSize: 14, fontWeight: 700, textAnchor: 'middle' }, 'النواتج')
    );
  }

  if (kind === 'math_axes') {
    return React.createElement(
      'svg',
      {
        viewBox: '0 0 520 144',
        style: { width: '100%', maxWidth: 460, height: 'auto', display: 'block', margin: '0 auto' },
      },
      React.createElement('line', { x1: 70, y1: 118, x2: 450, y2: 118, stroke: 'rgba(203,213,225,0.45)', strokeWidth: 2 }),
      React.createElement('line', { x1: 110, y1: 18, x2: 110, y2: 132, stroke: 'rgba(203,213,225,0.45)', strokeWidth: 2 }),
      React.createElement('path', {
        d: 'M 110 118 Q 220 112 290 66 T 430 26',
        fill: 'none', stroke: h1, strokeWidth: 3.2, className: 'wb-draw',
      }),
      React.createElement('line', { x1: 215, y1: 96, x2: 365, y2: 36, stroke: h2, strokeWidth: 2, strokeDasharray: '6 4', className: 'wb-draw' }),
      React.createElement('circle', { cx: 290, cy: 66, r: 6, fill: '#FDE68A', className: 'wb-pulse' }),
      React.createElement('text', { x: 458, y: 122, fill: '#CBD5E1', fontSize: 13, fontWeight: 700 }, 'X'),
      React.createElement('text', { x: 104, y: 16, fill: '#CBD5E1', fontSize: 13, fontWeight: 700 }, 'Y')
    );
  }

  // Default: Serene 3-Node Animated Concept Mind-Map
  return React.createElement(
    'svg',
    {
      viewBox: '0 0 520 132',
      style: { width: '100%', maxWidth: 460, height: 'auto', display: 'block', margin: '0 auto' },
    },
    React.createElement('line', { x1: 260, y1: 42, x2: 115, y2: 96, stroke: h1, strokeWidth: 2.2, className: 'wb-draw' }),
    React.createElement('line', { x1: 260, y1: 42, x2: 260, y2: 96, stroke: h2, strokeWidth: 2.2, className: 'wb-draw' }),
    React.createElement('line', { x1: 260, y1: 42, x2: 405, y2: 96, stroke: h3, strokeWidth: 2.2, className: 'wb-draw' }),
    React.createElement('rect', { x: 175, y: 12, width: 170, height: 34, rx: 17, fill: 'rgba(124,58,237,0.3)', stroke: '#A78BFA', strokeWidth: 2 }),
    React.createElement('text', { x: 260, y: 34, fill: '#F5F3FF', fontSize: 13.5, fontWeight: 700, textAnchor: 'middle' }, 'الفكرة الأساسية للدرس'),
    React.createElement('rect', { x: 55, y: 88, width: 120, height: 30, rx: 12, fill: 'rgba(103,232,249,0.14)', stroke: h1, strokeWidth: 1.8 }),
    React.createElement('text', { x: 115, y: 108, fill: '#E0F2FE', fontSize: 12, fontWeight: 700, textAnchor: 'middle' }, 'المفهوم والقاعدة'),
    React.createElement('rect', { x: 200, y: 88, width: 120, height: 30, rx: 12, fill: 'rgba(251,191,36,0.14)', stroke: h2, strokeWidth: 1.8 }),
    React.createElement('text', { x: 260, y: 108, fill: '#FEF3C7', fontSize: 12, fontWeight: 700, textAnchor: 'middle' }, 'التطبيق والمثال'),
    React.createElement('rect', { x: 345, y: 88, width: 120, height: 30, rx: 12, fill: 'rgba(52,211,153,0.14)', stroke: h3, strokeWidth: 1.8 }),
    React.createElement('text', { x: 405, y: 108, fill: '#D1FAE5', fontSize: 12, fontWeight: 700, textAnchor: 'middle' }, 'فكرة الامتحان')
  );
}

// Transparent HTML5 Freehand Drawing Overlay for Web (Student Chalk/Pen Mode)
function WebDrawingOverlay({ active, penColor, strokes, setStrokes }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currentStrokeRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(100, Math.round(rect.width));
    const h = Math.max(100, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const s of strokes) {
      if (!s.points || s.points.length < 2) continue;
      ctx.strokeStyle = s.color || '#FDE68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }
  }, [strokes, active]);

  if (Platform.OS !== 'web') return null;

  const getPos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleStart = (e) => {
    if (!active) return;
    e.preventDefault();
    drawingRef.current = true;
    const pt = getPos(e);
    currentStrokeRef.current = { color: penColor, points: [pt, { x: pt.x + 0.5, y: pt.y + 0.5 }] };
    setStrokes((prev) => [...prev, currentStrokeRef.current]);
  };

  const handleMove = (e) => {
    if (!active || !drawingRef.current || !currentStrokeRef.current) return;
    e.preventDefault();
    const pt = getPos(e);
    currentStrokeRef.current = {
      ...currentStrokeRef.current,
      points: [...currentStrokeRef.current.points, pt],
    };
    const updated = currentStrokeRef.current;
    setStrokes((prev) => [...prev.slice(0, -1), updated]);
  };

  const handleEnd = () => {
    drawingRef.current = false;
    currentStrokeRef.current = null;
  };

  return React.createElement('canvas', {
    ref: canvasRef,
    onMouseDown: handleStart,
    onMouseMove: handleMove,
    onMouseUp: handleEnd,
    onMouseLeave: handleEnd,
    onTouchStart: handleStart,
    onTouchMove: handleMove,
    onTouchEnd: handleEnd,
    style: {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      zIndex: 12,
      pointerEvents: active ? 'auto' : 'none',
      cursor: active ? 'crosshair' : 'default',
      touchAction: active ? 'none' : 'auto',
      borderRadius: 20,
    },
  });
}

// Live Typewriter Writer for the currently active whiteboard step (Knowunity-style live writing!)
function LiveWritingText({ text, active, baseStyle, renderFull }) {
  const full = formatFormulaText(String(text || ''));
  const [charCount, setCharCount] = useState(full.length);

  useEffect(() => {
    if (!active) return undefined;
    let idx = 0;
    const stepSize = Math.max(1, Math.ceil(full.length / 42));
    const timer = setInterval(() => {
      idx += stepSize;
      if (idx >= full.length) {
        setCharCount(full.length);
        clearInterval(timer);
      } else {
        setCharCount(idx);
      }
    }, 38);
    return () => clearInterval(timer);
  }, [active, full]);

  if (!active || charCount >= full.length) {
    return renderFull ? renderFull(text, baseStyle) : <Text style={baseStyle}>{full}</Text>;
  }

  return (
    <Text style={baseStyle}>
      {full.slice(0, charCount)}
      <Text style={{ color: '#FDE68A', fontWeight: '900' }}> ✎</Text>
    </Text>
  );
}

const SKETCH_STEP_META = [
  { tag: '1 • الفكرة والتأسيس', color: '#67E8F9', bg: 'rgba(103, 232, 249, 0.14)' },
  { tag: '2 • القاعدة والقانون', color: '#FDE68A', bg: 'rgba(253, 230, 138, 0.14)' },
  { tag: '3 • الشرح والتطبيق', color: '#C4B5FD', bg: 'rgba(196, 181, 253, 0.16)' },
  { tag: '4 • مثال وحل عملي', color: '#6EE7B7', bg: 'rgba(110, 231, 183, 0.14)' },
  { tag: '5 • الخلاصة الذهبية', color: '#F9A8D4', bg: 'rgba(249, 168, 212, 0.14)' },
];

export default function SmartWhiteboard({
  theme,
  subjectId,
  segment,
  revealedCount = 1,
  activeBeat = 0,
  isTalking = false,
  activeBeatKind = 'idle', // 'idle' | 'welcome' | 'diagram' | 'step' | 'trap'
  activeStepIndex = -1,
  welcomeBannerText = '',
  liveSpokenText = '',
  glossary = [],
  activeTerm = null,
  onSelectTerm,
  onRevealAll,
  onSpeakLine,
  renderInteractiveLine,
}) {
  const [penMode, setPenMode] = useState(false);
  const [penColor, setPenColor] = useState('#FDE68A');
  const [strokesBySeg, setStrokesBySeg] = useState({});

  useEffect(() => {
    ensureSvgDrawStyles();
  }, []);

  if (!segment) return null;

  const segKey = segment.title || 'default';
  const strokes = strokesBySeg[segKey] || [];
  const setStrokes = (updater) => {
    setStrokesBySeg((prev) => {
      const curr = prev[segKey] || [];
      const next = typeof updater === 'function' ? updater(curr) : updater;
      return { ...prev, [segKey]: next };
    });
  };

  const pts = Array.isArray(segment.boardPoints) ? segment.boardPoints : [];
  const visiblePts = pts.slice(0, Math.max(1, revealedCount));
  const isExample = segment.blockType === 'example';
  const keywords = Array.isArray(segment.examKeywords) ? segment.examKeywords : [];

  let formulaDisplay = null;
  for (const p of pts) {
    const m = String(p).match(/([A-Za-zρΩΔλσθμ][A-Za-z0-9ρΩΔλσθμ\s]*=\s*[A-Za-z0-9ρΩΔλσθμπ()×·/+\-^²³\s]{2,34})/);
    if (m && m[1]) {
      formulaDisplay = m[1].trim();
      break;
    }
  }

  const diagramKind = detectDiagramKind(subjectId, segment.boardTitle || segment.title, formulaDisplay || '');

  return (
    <View style={styles.container}>
      {/* PURE COSMIC GRAPH-PAPER LIVE WHITEBOARD */}
      <View style={[styles.board, { position: 'relative', overflow: 'hidden' }]}>
        {/* Student Interactive Drawing Overlay (Active only when Pen Mode is ON) */}
        <WebDrawingOverlay
          active={penMode}
          penColor={penColor}
          strokes={strokes}
          setStrokes={setStrokes}
        />

        {/* Top Row: Pen Mode Toolbar (Left) + Centered Frosted Title Pill */}
        <View style={styles.boardTopBar}>
          {Platform.OS === 'web' && (
            <View style={styles.penBar}>
              <TouchableOpacity
                style={[styles.penBtn, penMode && styles.penBtnActive]}
                onPress={() => setPenMode((v) => !v)}
                accessibilityLabel="وضع القلم والرسم على السبورة"
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: penMode ? '#1E1B4B' : '#E2E8F0' }}>
                  {penMode ? '✓ إنهاء الرسم' : '✏️ قلم السبورة'}
                </Text>
              </TouchableOpacity>
              {penMode && (
                <>
                  {['#FFFFFF', '#FDE68A', '#67E8F9'].map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setPenColor(c)}
                      style={[
                        styles.colorDot,
                        { backgroundColor: c },
                        penColor === c && { borderWidth: 2, borderColor: '#A78BFA', transform: [{ scale: 1.15 }] },
                      ]}
                    />
                  ))}
                  {strokes.length > 0 && (
                    <>
                      <TouchableOpacity
                        style={styles.penMiniBtn}
                        onPress={() => setStrokes((prev) => prev.slice(0, -1))}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#E2E8F0' }}>تراجع</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.penMiniBtn}
                        onPress={() => setStrokes([])}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#FDA4AF' }}>مسح</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}
            </View>
          )}

          <View style={styles.titlePill}>
            <Text style={styles.titlePillTxt} numberOfLines={2}>
              {formatFormulaText(segment.boardTitle || segment.title)}
            </Text>
          </View>
        </View>

        {/* Warm Welcome & Lesson Introduction Banner (Shown when Tutor greets student at Beat 0) */}
        {activeBeatKind === 'welcome' && welcomeBannerText ? (
          <View style={styles.welcomeBanner}>
            <Text style={styles.welcomeBannerTxt}>{welcomeBannerText}</Text>
          </View>
        ) : null}

        {/* Live Animated Vector SVG Diagram (Knowunity-Style Synced Visual!) */}
        <View
          style={[
            styles.diagramBox,
            activeBeatKind === 'diagram' && styles.diagramBoxActive,
          ]}
        >
          {activeBeatKind === 'diagram' && (
            <View style={styles.livePenPill}>
              <Text style={styles.livePenTxt}>✏️ سَند AI يرسم ويشرح القانون الآن</Text>
            </View>
          )}
          <WebSvgDiagram
            key={`${segment.title}_${diagramKind}`}
            kind={diagramKind}
            activeBeat={activeBeat}
            formulaText={formulaDisplay || ''}
          />
        </View>

        {/* Centerpiece Formula (if present) */}
        {formulaDisplay ? (
          <View style={[styles.formulaWrap, activeBeatKind === 'diagram' && styles.formulaWrapActive]}>
            <Text
              style={[
                styles.formulaTxt,
                Platform.OS === 'web'
                  ? {
                      fontFamily: "'STIX Two Text', Georgia, serif",
                      fontStyle: 'italic',
                      textShadow:
                        activeBeatKind === 'diagram'
                          ? '0 0 28px rgba(253, 230, 138, 0.7)'
                          : '0 0 22px rgba(103, 232, 249, 0.35)',
                    }
                  : null,
              ]}
              selectable
            >
              {formulaDisplay}
            </Text>
          </View>
        ) : null}

        {/* Knowunity-Style Connected Visual Sketch Flow (Each step writes live while teacher explains!) */}
        <View style={styles.pointsList}>
          {visiblePts.map((pt, idx) => {
            const isActive = activeBeatKind === 'step' ? idx === activeStepIndex : false;
            const meta = SKETCH_STEP_META[idx % SKETCH_STEP_META.length];
            return (
              <React.Fragment key={idx}>
                {idx > 0 && (
                  <View style={styles.sketchArrowWrap}>
                    <Text style={[styles.sketchArrowTxt, isActive && { color: '#FDE68A' }]}>↓</Text>
                  </View>
                )}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onSpeakLine && onSpeakLine(pt, idx)}
                  style={[
                    styles.pointRow,
                    styles.sketchCard,
                    { borderColor: isActive ? '#FDE68A' : 'rgba(167, 139, 250, 0.22)' },
                    isActive && styles.pointRowActive,
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <View style={styles.sketchCardHead}>
                      {isActive && (
                        <Text style={styles.liveStepBadge}>✏️ يكتب ويشرح الآن</Text>
                      )}
                      <View style={[styles.sketchTagPill, { backgroundColor: meta.bg, borderColor: meta.color }]}>
                        <Text style={[styles.sketchTagTxt, { color: meta.color }]}>{meta.tag}</Text>
                      </View>
                    </View>

                    <LiveWritingText
                      text={pt}
                      active={isActive && isTalking}
                      baseStyle={styles.pointTxt}
                      renderFull={renderInteractiveLine}
                    />

                    {/* Detailed Spoken Explanation Callout synced right under the active written step */}
                    {isActive && liveSpokenText ? (
                      <View style={styles.liveExplainBox}>
                        <Text style={styles.liveExplainLbl}>🎙️ شرح سَند AI التفصيلي:</Text>
                        <Text style={styles.liveExplainTxt}>{formatFormulaText(liveSpokenText)}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={[styles.stepDot, isActive && styles.stepDotActive]}>
                    <Text style={styles.stepDotTxt}>{isExample ? idx + 1 : idx + 1}</Text>
                  </View>
                </TouchableOpacity>
              </React.Fragment>
            );
          })}
        </View>

        {visiblePts.length < pts.length && (
          <TouchableOpacity onPress={onRevealAll} style={styles.revealBtn}>
            <Text style={styles.revealTxt}>
              إظهار باقي الخطوات ({pts.length - visiblePts.length}) ↓
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 4 COMPACT RESPONSIVE SYMBOL KEYCAP CARDS (OUTSIDE BOARD — ZERO OVERFLOW) */}
      {glossary.length > 0 && (
        <View style={styles.keycapGrid}>
          {glossary.slice(0, 4).map((g, gIdx) => {
            const isSel = activeTerm?.key === g.key;
            const isGold = gIdx % 2 === 0;
            const isLight = theme?.mode === 'light';
            return (
              <TouchableOpacity
                key={g.key}
                onPress={() => onSelectTerm && onSelectTerm(isSel ? null : g)}
                style={[
                  styles.keycapCard,
                  isGold
                    ? (isLight ? styles.keycapGoldLight : styles.keycapGoldDark)
                    : (isLight ? styles.keycapLavLight : styles.keycapLavDark),
                  isSel && styles.keycapActive,
                ]}
              >
                <View style={[styles.keycapBadge, isGold ? styles.badgeGold : styles.badgeLav]}>
                  <Text
                    style={[
                      styles.keycapBadgeTxt,
                      { color: isGold ? '#451A03' : '#2E1065', fontSize: String(g.key).length > 5 ? 12 : 16 },
                    ]}
                    numberOfLines={1}
                  >
                    {g.key}
                  </Text>
                </View>
                <Text style={[styles.keycapLabel, { color: theme?.text || '#F5F3FF' }]} numberOfLines={1}>
                  {g.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* SLIM FROSTED EXAM-TRAP BAR */}
      {segment.trapWrong && segment.trapRight ? (
        <View
          style={[
            styles.trapBar,
            {
              backgroundColor: activeBeatKind === 'trap' ? 'rgba(245, 158, 11, 0.16)' : theme?.cardSoft,
              borderColor: activeBeatKind === 'trap' ? '#F59E0B' : theme?.border,
              borderWidth: activeBeatKind === 'trap' ? 1.5 : 1,
            },
          ]}
        >
          <Text style={[styles.trapTxt, { color: theme?.text }]}>
            <Text style={{ color: '#F59E0B', fontWeight: '800' }}>فخ الامتحان: </Text>
            {formatFormulaText(segment.trapWrong)} —{' '}
            <Text style={{ color: theme?.teal || '#8B5CF6', fontWeight: '800' }}>
              الصح: {formatFormulaText(segment.trapRight)}
            </Text>
          </Text>
          <AppIcon name="award" size={16} color="#F59E0B" />
        </View>
      ) : keywords.length > 0 ? (
        <View style={[styles.trapBar, { backgroundColor: theme?.cardSoft, borderColor: theme?.border }]}>
          <Text style={[styles.trapTxt, { color: theme?.text }]}>
            <Text style={{ color: theme?.teal || '#8B5CF6', fontWeight: '800' }}>مفتاح الحل: </Text>
            لو شفت «{keywords[0].clue}» ← {keywords[0].action}
          </Text>
          <AppIcon name="zap" size={16} color={theme?.teal || '#8B5CF6'} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 12 },
  board: {
    width: '100%',
    backgroundColor: '#131630',
    borderColor: 'rgba(167, 139, 250, 0.45)',
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 10,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(6, 182, 212, 0.16), transparent 55%), radial-gradient(circle at 82% 75%, rgba(139, 92, 246, 0.22), transparent 58%), linear-gradient(rgba(196, 181, 253, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(196, 181, 253, 0.055) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 24px 24px, 24px 24px',
          boxShadow: 'inset 0 0 42px rgba(8, 6, 18, 0.45), 0 12px 32px rgba(13, 11, 26, 0.28)',
        }
      : null),
  },
  titlePill: {
    maxWidth: '100%',
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.36)',
  },
  titlePillTxt: { fontSize: 14.5, fontWeight: '800', color: '#F5F3FF', textAlign: 'center' },
  boardTopBar: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 20,
  },
  penBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    zIndex: 25,
  },
  penBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(196,181,253,0.35)',
  },
  penBtnActive: {
    backgroundColor: '#FDE68A',
    borderColor: '#F59E0B',
  },
  penMiniBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(196,181,253,0.3)',
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  welcomeBanner: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(124, 58, 237, 0.24)',
    borderWidth: 1,
    borderColor: '#A78BFA',
  },
  welcomeBannerTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#F5F3FF',
    textAlign: 'right',
    lineHeight: 22,
  },
  diagramBox: { width: '100%', paddingVertical: 4, borderRadius: 14 },
  diagramBoxActive: {
    backgroundColor: 'rgba(103, 232, 249, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.45)',
    padding: 8,
  },
  livePenPill: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(253, 230, 138, 0.16)',
    borderColor: 'rgba(253, 230, 138, 0.5)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  livePenTxt: { fontSize: 12, fontWeight: '800', color: '#FDE68A' },
  formulaWrap: { width: '100%', alignItems: 'center', paddingVertical: 4, borderRadius: 12 },
  formulaWrapActive: { backgroundColor: 'rgba(253, 230, 138, 0.1)' },
  formulaTxt: { fontSize: 28, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  liveStepBadge: { fontSize: 12, fontWeight: '800', color: '#FDE68A', textAlign: 'right' },
  sketchArrowWrap: { alignItems: 'center', marginVertical: -3 },
  sketchArrowTxt: { fontSize: 15, fontWeight: '900', color: 'rgba(167, 139, 250, 0.55)' },
  sketchCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  sketchCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  sketchTagPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    marginLeft: 'auto',
  },
  sketchTagTxt: { fontSize: 12, fontWeight: '800' },
  liveExplainBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(124, 58, 237, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.45)',
    gap: 4,
  },
  liveExplainLbl: { fontSize: 12, fontWeight: '800', color: '#C4B5FD', textAlign: 'right' },
  liveExplainTxt: { fontSize: 13.5, fontWeight: '600', color: '#F5F3FF', textAlign: 'right', lineHeight: 22 },
  pointsList: { width: '100%', gap: 8 },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pointRowActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    borderColor: 'rgba(167, 139, 250, 0.42)',
  },
  pointTxt: { fontSize: 14, fontWeight: '600', color: '#F1F5F9', textAlign: 'right', lineHeight: 23 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(167, 139, 250, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  stepDotActive: { backgroundColor: '#A78BFA' },
  stepDotTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  revealBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginTop: 2,
  },
  revealTxt: { fontSize: 12, fontWeight: '700', color: '#E9D5FF' },
  keycapGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  keycapCard: {
    flexBasis: '23%',
    minWidth: 120,
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  keycapGoldDark: { backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(251, 191, 36, 0.45)' },
  keycapLavDark: { backgroundColor: 'rgba(139, 92, 246, 0.15)', borderColor: 'rgba(167, 139, 250, 0.48)' },
  keycapGoldLight: { backgroundColor: '#FEF7E6', borderColor: 'rgba(217, 119, 6, 0.35)' },
  keycapLavLight: { backgroundColor: '#F3EEFF', borderColor: 'rgba(109, 40, 217, 0.28)' },
  keycapActive: { borderWidth: 2, borderColor: '#A78BFA' },
  keycapBadge: {
    minWidth: 36,
    minHeight: 32,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGold: { backgroundColor: '#FDE68A' },
  badgeLav: { backgroundColor: '#DDD6FE' },
  keycapBadgeTxt: { fontWeight: '800' },
  keycapLabel: { fontSize: 12, fontWeight: '700', textAlign: 'center', width: '100%' },
  trapBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  trapTxt: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '600', textAlign: 'right', lineHeight: 20 },
});
