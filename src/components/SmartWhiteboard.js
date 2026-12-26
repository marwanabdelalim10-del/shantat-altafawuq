import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import AppIcon from './AppIcon';
import LiveChalkDiagram from './tutor/LiveChalkDiagram';
import { BoardLiveCheckCard, BoardSmartInsightCard } from './tutor/BoardLiveCheckCard';
import { formatFormulaText } from '../utils/formulaText';

// Segment a master 0..1 progress into a sub-window [start..end] -> 0..1
function subProgress(p, start, end) {
  if (p <= start) return 0;
  if (p >= end) return 1;
  return (p - start) / Math.max(0.001, end - start);
}

// Hand-drawn curved dashed SVG connector between Knowunity sketch nodes
function WebCurvedConnector({ index = 0, active = false }) {
  if (Platform.OS !== 'web') {
    return (
      <View style={styles.sketchArrowWrap}>
        <Text style={[styles.sketchArrowTxt, active && { color: '#FDE68A' }]}>↓</Text>
      </View>
    );
  }
  const curveLeft = index % 2 === 0;
  const d = curveLeft ? 'M 60 2 Q 42 15 60 28' : 'M 60 2 Q 78 15 60 28';
  const stroke = active ? '#FDE68A' : 'rgba(167, 139, 250, 0.55)';
  return React.createElement(
    'svg',
    {
      viewBox: '0 0 120 34',
      style: { width: 92, height: 28, display: 'block', alignSelf: 'center', marginVertical: -2 },
      'aria-hidden': 'true',
    },
    React.createElement('path', {
      d,
      fill: 'none',
      stroke,
      strokeWidth: 2.2,
      strokeDasharray: '4 3',
      strokeLinecap: 'round',
    }),
    React.createElement('polygon', {
      points: '55,25 60,32 65,25',
      fill: stroke,
    })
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
      borderRadius: 22,
    },
  });
}

// Extract an inline equation / rule sticker from a whiteboard point if present (Knowunity sticker callout!)
function extractPointCallout(pt = '') {
  const s = String(pt || '');
  const eq = s.match(/([A-Za-zρΩΔλσθμ][A-Za-z0-9ρΩΔλσθμ\s]*=\s*[A-Za-z0-9ρΩΔλσθμπ()×·/+\-^²³\s]{2,34})/);
  if (eq && eq[1]) return eq[1].trim();
  const arrow = s.match(/([^.،:]{3,28}\s*(?:→|←|↔|∝)\s*[^.،:]{3,28})/);
  if (arrow && arrow[1]) return arrow[1].trim();
  return null;
}

// Fast-Write-Then-Explain Chalk Text:
// Writes the concise board cue swiftly in the first ~20% of the beat, then STOPS writing while the teacher explains by voice!
function LiveWritingText({ text, active, progress = 1, writeRatio = 0.2, baseStyle, renderFull }) {
  const full = formatFormulaText(String(text || '').trim());
  const fastRatio = Math.min(0.24, Math.max(0.14, Number(writeRatio) || 0.2));
  const writeP = active ? subProgress(progress, 0, fastRatio) : 1;

  if (!active || writeP >= 0.98) {
    return renderFull ? renderFull(text, baseStyle) : <Text style={baseStyle}>{full}</Text>;
  }

  // Snap to whole words where possible so Arabic ligatures never flicker mid-character!
  const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.04, writeP))));
  const nextSpace = full.indexOf(' ', rawCut);
  const prevSpace = full.lastIndexOf(' ', rawCut);
  const cut =
    rawCut >= full.length - 2
      ? full.length
      : prevSpace > 0 && rawCut - prevSpace <= 3
        ? rawCut
        : nextSpace > 0 && nextSpace - rawCut <= 2
          ? nextSpace
          : rawCut;

  return (
    <Text style={baseStyle}>
      {full.slice(0, cut)}
      <Text style={{ color: '#FDE68A', fontWeight: '900' }}> ✒</Text>
    </Text>
  );
}

const SKETCH_STEP_META = [
  { tag: '1 • الفكرة والتشبيه', color: '#38BDF8', border: 'rgba(56, 189, 248, 0.45)', bg: 'rgba(56, 189, 248, 0.14)' },
  { tag: '2 • القاعدة والقانون', color: '#FACC15', border: 'rgba(250, 204, 21, 0.48)', bg: 'rgba(250, 204, 21, 0.14)' },
  { tag: '3 • التفسير والعلاقات', color: '#C4B5FD', border: 'rgba(196, 181, 253, 0.48)', bg: 'rgba(196, 181, 253, 0.16)' },
  { tag: '4 • تطبيق وحل عملي', color: '#34D399', border: 'rgba(52, 211, 153, 0.45)', bg: 'rgba(52, 211, 153, 0.14)' },
  { tag: '5 • خلاصة الامتحان', color: '#F472B6', border: 'rgba(244, 114, 182, 0.45)', bg: 'rgba(244, 114, 182, 0.14)' },
];

function SmartWhiteboard({
  theme,
  subjectId,
  lessonTitle = '',
  segIdx = 0,
  tutorMode = 'calm',
  segment,
  revealedCount = 0,
  isTalking = false,
  activeBeatKind = 'idle', // 'idle' | 'welcome' | 'diagram' | 'step' | 'interactive_check' | 'trap'
  activeStepIndex = -1,
  beatProgress = 1,
  beatWriteRatio = 0.5,
  boardQaNote = null,
  liveInteraction = null,
  onSelectInteractionOption,
  onConfirmFocused,
  intuitionQuestion = null,
  onRestartFromBeginning,
  onResumeLesson,
  glossary = [],
  activeTerm = null,
  onSelectTerm,
  onRevealAll,
  onStartLesson,
  onSpeakLine,
  renderInteractiveLine,
}) {
  const [penMode, setPenMode] = useState(false);
  const [penColor, setPenColor] = useState('#FDE68A');
  const [strokesBySeg, setStrokesBySeg] = useState({});
  const [pickedBySeg, setPickedBySeg] = useState({});

  if (!segment) return null;

  const segKey = segment.title || 'default';
  const pickedIntuition = Object.prototype.hasOwnProperty.call(pickedBySeg, segKey)
    ? pickedBySeg[segKey]
    : null;
  const setPickedIntuition = (val) => {
    setPickedBySeg((prev) => ({ ...prev, [segKey]: val }));
  };
  const strokes = strokesBySeg[segKey] || [];
  const setStrokes = (updater) => {
    setStrokesBySeg((prev) => {
      const curr = prev[segKey] || [];
      const next = typeof updater === 'function' ? updater(curr) : updater;
      return { ...prev, [segKey]: next };
    });
  };

  const pts = Array.isArray(segment.boardPoints) ? segment.boardPoints : [];
  const visiblePts = pts.slice(0, Math.max(0, revealedCount));
  const keywords = Array.isArray(segment.examKeywords) ? segment.examKeywords : [];

  let formulaDisplay = null;
  for (const p of pts) {
    const m = String(p).match(/([A-Za-zρΩΔλσθμ][A-Za-z0-9ρΩΔλσθμ\s]*=\s*[A-Za-z0-9ρΩΔλσθμπ()×·/+\-^²³\s]{2,34})/);
    if (m && m[1]) {
      formulaDisplay = m[1].trim();
      break;
    }
  }

  // Strict Chalkboard Staging:
  // 1) Before Start AND during Spoken Intro ('welcome'): NOTHING is written on the chalkboard!
  const isFreshUnstarted = revealedCount === 0 && activeBeatKind === 'idle';
  const isIntroWelcome = activeBeatKind === 'welcome';
  const hasStartedBoardWriting =
    !isFreshUnstarted &&
    !isIntroWelcome &&
    (activeBeatKind === 'diagram' ||
      activeBeatKind === 'step' ||
      activeBeatKind === 'interactive_check' ||
      activeBeatKind === 'trap' ||
      revealedCount > 0);
  const showDiagramStage = hasStartedBoardWriting;
  const titleWriteProgress = !hasStartedBoardWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.0, 0.32)
      : 1;
  const diagramProgress = !hasStartedBoardWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.22, 1.0)
      : 1;
  const showTrapOnBoard =
    hasStartedBoardWriting &&
    (activeBeatKind === 'trap' || (pts.length > 0 && revealedCount >= pts.length));

  return (
    <View style={styles.container}>
      {/* KNOWUNITY / GOODNOTES IPAD DARK-SLATE DOT-GRID ILLUSTRATED WHITEBOARD */}
      <View style={[styles.board, { position: 'relative', overflow: 'hidden' }]}>
        {/* Student Interactive Drawing Overlay (Active only when Pen Mode is ON) */}
        <WebDrawingOverlay
          active={penMode}
          penColor={penColor}
          strokes={strokes}
          setStrokes={setStrokes}
        />

        {/* Top Row: Pen Mode Toolbar (Left) + Live-Sketched Lesson Title Pill */}
        <View style={styles.boardTopBar}>
          <View style={styles.penBar}>
            {Platform.OS === 'web' && (
              <TouchableOpacity
                style={[styles.penBtn, penMode && styles.penBtnActive]}
                onPress={() => setPenMode((v) => !v)}
                accessibilityLabel="وضع القلم والرسم على السبورة"
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: penMode ? '#1E1B4B' : '#E2E8F0' }}>
                  {penMode ? '✓ إنهاء الرسم' : '✒️ قلم الطالب'}
                </Text>
              </TouchableOpacity>
            )}
            {hasStartedBoardWriting && onRestartFromBeginning && (
              <TouchableOpacity
                style={styles.penBtn}
                onPress={() => {
                  setPickedIntuition(null);
                  onRestartFromBeginning();
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#67E8F9' }}>
                  🔄 مسح وإعادة من الأول
                </Text>
              </TouchableOpacity>
            )}
            {penMode && (
              <>
                {['#FFFFFF', '#FDE68A', '#38BDF8'].map((c) => (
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
        </View>

        {/* CHALK TITLE WRITTEN FIRST ONLY WHEN EXPLANATION STARTS (NEVER DURING INTRO!) */}
        {hasStartedBoardWriting && (
          <View style={styles.chalkBoardTitleBlock}>
            <LiveWritingText
              text={segment.boardTitle || segment.title}
              active={activeBeatKind === 'diagram' && isTalking}
              progress={titleWriteProgress}
              writeRatio={1}
              baseStyle={styles.chalkBoardTitleTxt}
            />
            <View
              style={[
                styles.chalkBoardTitleLine,
                { width: `${Math.round(Math.max(14, titleWriteProgress * 100))}%` },
              ]}
            />
          </View>
        )}

        {/* STATE A: FRESH CLEAN CANVAS BEFORE LESSON STARTS (Click right on board to launch live sketch!) */}
        {isFreshUnstarted && (
          <View style={styles.freshCanvasHero}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={onStartLesson || onRevealAll}
              style={styles.freshStartCard}
            >
              <View style={styles.freshPlayCircle}>
                <AppIcon name="play" size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end', gap: 3 }}>
                <Text style={styles.freshStartTitle}>ابدأ الرسم والشرح التفاعلي على السبورة</Text>
                <Text style={styles.freshStartSub}>
                  سَند AI هيرسم المخطط ويكتب القوانين ويشرحها بالصوت خطوة بخطوة قدام عينك
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity onPress={onRevealAll} style={styles.revealBtn}>
              <Text style={styles.revealTxt}>أو اعرض تخطيط السبورة كاملًا بدون صوت ↓</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STATE B: SPOKEN INTRO ('welcome') — CHALKBOARD STAYS 100% CLEAN WITH ZERO WRITING */}
        {isIntroWelcome && (
          <View style={styles.openingWaveStage}>
            <View style={styles.openingPulseBadge}>
              <Text style={styles.openingPulseTxt}>
                🎙️ سَند يمهّد للدرس صوتيًا... سيبدأ كتابة العنوان والشرح المنظّم على السبورة فور انتهاء المقدمة
              </Text>
            </View>
          </View>
        )}

        {/* STAGE 1: LIVE PROGRESSIVE VECTOR ILLUSTRATION + FORMULA HIGHLIGHT */}
        {showDiagramStage && (
          <View
            style={[
              styles.diagramBox,
              activeBeatKind === 'diagram' && styles.diagramBoxActive,
            ]}
          >
            <View style={styles.diagramHeaderRow}>
              {activeBeatKind === 'diagram' ? (
                <View style={styles.livePenRow}>
                  <View style={styles.livePenTrack}>
                    <View
                      style={[
                        styles.livePenFill,
                        { width: `${Math.round(Math.max(5, Math.min(100, diagramProgress * 100)))}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.livePenTxt}>✒️ يرسم المخطط العلمي الآن</Text>
                </View>
              ) : (
                <View style={styles.sketchSectionChip}>
                  <Text style={styles.sketchSectionChipTxt}>📐 المخطط البصري للدرس</Text>
                </View>
              )}
            </View>

            <LiveChalkDiagram
              subjectId={subjectId}
              lessonTitle={segment.boardTitle || segment.title}
              boardPoints={pts}
              sceneVisual={segment.sceneVisual || null}
              progress={diagramProgress}
              isTalking={activeBeatKind === 'diagram' && isTalking}
              height={295}
            />

            {/* Quick Intuition Prediction before Law! */}
            {intuitionQuestion && diagramProgress > 0.65 && (
              <View style={styles.intuitionInlineCard}>
                <Text style={styles.intuitionInlineTitle}>
                  💡 توقّع بنفسك قبل القانون: {intuitionQuestion.prompt}
                </Text>
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                  {(intuitionQuestion.options || []).map((opt, oIdx) => {
                    const isPicked = pickedIntuition === oIdx;
                    const isOk = oIdx === intuitionQuestion.correctIndex;
                    return (
                      <TouchableOpacity
                        key={oIdx}
                        onPress={() => setPickedIntuition(oIdx)}
                        style={[
                          styles.penBtn,
                          isPicked && {
                            borderColor: isOk ? '#34D399' : '#FB7185',
                            backgroundColor: isOk ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.18)',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {pickedIntuition !== null && (
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#6EE7B7', textAlign: 'right' }}>
                    ✨ {intuitionQuestion.takeaway}
                  </Text>
                )}
              </View>
            )}

            {/* Centerpiece Neon Formula with Sweeping Golden Marker Highlight */}
            {formulaDisplay && diagramProgress > 0.55 ? (
              <View style={styles.formulaWrap}>
                <View style={styles.formulaSticker}>
                  <View
                    style={[
                      styles.formulaMarkerSweep,
                      {
                        width: `${Math.round(
                          100 *
                            (activeBeatKind === 'diagram'
                              ? subProgress(diagramProgress, 0.58, 0.98)
                              : 1)
                        )}%`,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.formulaTxt,
                      Platform.OS === 'web'
                        ? {
                            fontFamily: "'STIX Two Text', Georgia, serif",
                            fontStyle: 'italic',
                            textShadow: '0 0 24px rgba(56, 189, 248, 0.45)',
                          }
                        : null,
                    ]}
                    selectable
                  >
                    {formulaDisplay}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* STAGES 2..N: ORGANIZED CHALKBOARD EXPLANATION LINES (Clean numbered chalk writing — no boxy zig-zag cards!) */}
        {hasStartedBoardWriting && visiblePts.length > 0 && (
          <View style={styles.pointsList}>
            {visiblePts.map((pt, idx) => {
              const isActive = activeBeatKind === 'step' && idx === activeStepIndex;
              const meta = SKETCH_STEP_META[idx % SKETCH_STEP_META.length];
              const callout = extractPointCallout(pt);
              const isWritingPhase = isActive && isTalking && beatProgress < beatWriteRatio;

              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.86}
                  onPress={() => onSpeakLine && onSpeakLine(pt, idx)}
                  style={[
                    styles.organizedChalkRow,
                    { borderRightWidth: 3, borderRightColor: isActive ? '#FDE047' : meta.color },
                    isActive && styles.organizedChalkRowActive,
                  ]}
                >
                  <Text style={[styles.organizedChalkNum, { color: isActive ? '#FDE047' : meta.color }]}>
                    {idx + 1}.
                  </Text>

                  <View style={{ flex: 1, gap: 6 }}>
                    <LiveWritingText
                      text={pt}
                      active={isActive && isTalking}
                      progress={beatProgress}
                      writeRatio={beatWriteRatio}
                      baseStyle={[
                        styles.pointTxt,
                        isActive && { color: '#FFFFFF' },
                      ]}
                      renderFull={renderInteractiveLine}
                    />

                    {callout && (!isWritingPhase || beatProgress > beatWriteRatio * 0.7) ? (
                      <View style={[styles.inlineCalloutChip, { borderColor: meta.color, backgroundColor: meta.bg }]}>
                        <Text style={[styles.inlineCalloutTxt, { color: '#FFFFFF' }]}>
                          {formatFormulaText(callout)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* LIVE MID-EXPLANATION INTERACTIVE CHECK-IN ("كمّل الكلمة معايا على السبورة!") */}
        {hasStartedBoardWriting && liveInteraction ? (
          <BoardLiveCheckCard
            liveInteraction={liveInteraction}
            tutorMode={tutorMode}
            onSelectOption={onSelectInteractionOption}
            onConfirmFocused={onConfirmFocused}
          />
        ) : null}

        {/* TEACHER INLINE Q&A CLARIFICATION ON CHALKBOARD (When student interrupts with Spacebar!) */}
        {boardQaNote && (boardQaNote.status === 'thinking' || boardQaNote.answer) ? (
          <View
            style={[
              styles.boardQaBox,
              !boardQaNote.writeOnBoard && { borderColor: 'rgba(103, 232, 249, 0.45)', backgroundColor: 'rgba(15, 23, 42, 0.85)' },
            ]}
          >
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={styles.boardQaHeader}>
                {boardQaNote.status === 'thinking'
                  ? `🎙️ سؤالك: «${boardQaNote.question}» — سَند يجهّز الرد...`
                  : boardQaNote.writeOnBoard
                    ? `📌 شرح سَند على السبورة لسؤالك: «${boardQaNote.question}»`
                    : `🎙️ رد سَند الشفهي (سيُكمل الشرح تلقائيًا):`}
              </Text>
              {onResumeLesson ? (
                <TouchableOpacity onPress={onResumeLesson} style={styles.boardQaResumeBtn}>
                  <Text style={styles.boardQaResumeTxt}>▶ كمّل الشرح</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {boardQaNote.answer ? (
              <Text style={styles.boardQaBody}>{formatFormulaText(boardQaNote.answer)}</Text>
            ) : null}
          </View>
        ) : null}

        {/* FINAL STAGE: ROTATING POSITIVE SMART INSIGHT CARD (💎 لمحة المتفوقين / 🔑 مفتاح الحل الذكي / 🎯 تفرقة في 10 ثواني) */}
        {showTrapOnBoard && (segment.smartInsight || segment.examTrap || (segment.trapWrong && segment.trapRight)) ? (
          <>
            <WebCurvedConnector index={visiblePts.length} active={activeBeatKind === 'trap'} />
            <BoardSmartInsightCard
              segment={segment}
              segIdx={segIdx}
              lessonTitle={lessonTitle || segment.boardTitle || segment.title}
              active={activeBeatKind === 'trap'}
            />
          </>
        ) : null}

        {!isFreshUnstarted && visiblePts.length < pts.length && (
          <TouchableOpacity onPress={onRevealAll} style={styles.revealBtn}>
            <Text style={styles.revealTxt}>
              إظهار باقي تخطيط السبورة ({pts.length - visiblePts.length}) ↓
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

      {/* EXAM KEYWORD SHORTCUT PILL (if present) */}
      {keywords.length > 0 ? (
        <View style={[styles.trapBar, { backgroundColor: theme?.cardSoft, borderColor: theme?.border }]}>
          <Text style={[styles.trapTxt, { color: theme?.text }]}>
            <Text style={{ color: theme?.teal || '#8B5CF6', fontWeight: '800' }}>مفتاح الحل الفوري: </Text>
            لو شفت في السؤال «{keywords[0].clue}» ← {keywords[0].action}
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
    minHeight: 540,
    backgroundColor: '#0D1224',
    borderColor: 'rgba(167, 139, 250, 0.48)',
    borderWidth: 1.5,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 14,
    ...(Platform.OS === 'web'
      ? {
          minHeight: '72vh',
          backgroundImage:
            'radial-gradient(circle at 16% 18%, rgba(56, 189, 248, 0.11), transparent 48%), radial-gradient(circle at 84% 80%, rgba(139, 92, 246, 0.15), transparent 52%), radial-gradient(rgba(196, 181, 253, 0.15) 1.1px, transparent 1.1px)',
          backgroundSize: '100% 100%, 100% 100%, 22px 22px',
          boxShadow: 'inset 0 0 54px rgba(6, 8, 20, 0.68), 0 14px 36px rgba(13, 11, 26, 0.32)',
        }
      : null),
  },
  chalkBoardTitleBlock: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
    maxWidth: '94%',
    marginBottom: 4,
  },
  chalkBoardTitleTxt: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FEF08A',
    textAlign: 'center',
  },
  chalkBoardTitleLine: {
    height: 3,
    borderRadius: 999,
    backgroundColor: '#38BDF8',
  },
  organizedChalkRow: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.11)',
    borderRadius: 10,
  },
  organizedChalkRowActive: {
    backgroundColor: 'rgba(250, 204, 21, 0.08)',
    borderBottomColor: 'rgba(250, 204, 21, 0.45)',
  },
  organizedChalkNum: {
    fontSize: 16,
    fontWeight: '900',
    minWidth: 24,
    textAlign: 'right',
    lineHeight: 27,
  },
  boardQaBox: {
    width: '100%',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(8, 145, 178, 0.16)',
    gap: 6,
    marginTop: 4,
  },
  boardQaHeader: { flex: 1, fontSize: 13, fontWeight: '900', color: '#67E8F9', textAlign: 'right' },
  boardQaBody: { fontSize: 14.5, fontWeight: '700', color: '#F8FAFC', textAlign: 'right', lineHeight: 23 },
  boardQaResumeBtn: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  boardQaResumeTxt: { fontSize: 12, fontWeight: '900', color: '#FFFFFF' },
  intuitionInlineCard: {
    width: '100%',
    padding: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(250, 204, 21, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    gap: 7,
    alignItems: 'flex-end',
    marginTop: 6,
  },
  intuitionInlineTitle: {
    width: '100%',
    fontSize: 13,
    fontWeight: '800',
    color: '#FEF08A',
    textAlign: 'right',
  },
  boardTopBar: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 20,
  },
  titlePill: {
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(30, 27, 75, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.42)',
  },
  titlePillTxt: { fontSize: 14, fontWeight: '800', color: '#F8FAFC', textAlign: 'center' },
  penBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    zIndex: 25,
  },
  penBtn: {
    paddingHorizontal: 12,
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
    backgroundColor: 'rgba(15,23,42,0.8)',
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
  freshCanvasHero: {
    width: '100%',
    paddingVertical: 22,
    alignItems: 'center',
    gap: 14,
  },
  freshStartCard: {
    width: '100%',
    maxWidth: 470,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(124, 58, 237, 0.20)',
    borderWidth: 1.5,
    borderColor: 'rgba(167, 139, 250, 0.55)',
  },
  freshPlayCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  freshStartTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', textAlign: 'right' },
  freshStartSub: { fontSize: 12.5, fontWeight: '600', color: '#CBD5E1', textAlign: 'right', lineHeight: 20 },
  openingWaveStage: {
    width: '100%',
    paddingVertical: 20,
    alignItems: 'center',
  },
  openingPulseBadge: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  openingPulseTxt: { fontSize: 13.5, fontWeight: '800', color: '#E0F2FE', textAlign: 'center' },
  diagramBox: {
    width: '100%',
    padding: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    gap: 6,
  },
  diagramBoxActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.09)',
    borderColor: '#38BDF8',
    borderWidth: 1.5,
  },
  diagramHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sketchSectionChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(167, 139, 250, 0.16)',
  },
  sketchSectionChipTxt: { fontSize: 12, fontWeight: '800', color: '#C4B5FD' },
  livePenRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  livePenTrack: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(167, 139, 250, 0.25)',
    overflow: 'hidden',
  },
  livePenFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#FDE68A',
  },
  livePenTxt: { fontSize: 12, fontWeight: '800', color: '#FDE68A' },
  formulaWrap: { width: '100%', alignItems: 'center', paddingTop: 4 },
  formulaSticker: {
    position: 'relative',
    paddingHorizontal: 22,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    overflow: 'hidden',
  },
  formulaMarkerSweep: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    top: 0,
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
  },
  formulaTxt: { fontSize: 25, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  pointsList: { width: '100%', gap: 2 },
  sketchArrowWrap: { alignItems: 'center', marginVertical: -2 },
  sketchArrowTxt: { fontSize: 15, fontWeight: '900', color: 'rgba(167, 139, 250, 0.55)' },
  sketchNodeCard: {
    width: '96%',
    alignSelf: 'flex-end',
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 13,
    gap: 8,
  },
  sketchNodeOffset: {
    alignSelf: 'flex-start',
  },
  sketchCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  livePhasePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(250, 204, 21, 0.16)',
  },
  liveStepBadge: { fontSize: 12, fontWeight: '800', color: '#FDE68A' },
  tapReplayHint: { fontSize: 12, fontWeight: '600', color: 'rgba(203, 213, 225, 0.55)' },
  sketchTagPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  sketchTagTxt: { fontSize: 12, fontWeight: '800' },
  inlineCalloutChip: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  inlineCalloutTxt: { fontSize: 13.5, fontWeight: '800' },
  pointTxt: { fontSize: 14.5, fontWeight: '700', color: '#F8FAFC', textAlign: 'right', lineHeight: 24 },
  markerSweepTrack: {
    width: '100%',
    height: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
    marginTop: 2,
  },
  markerSweepFill: {
    height: '100%',
    borderRadius: 999,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepDotTxt: { fontSize: 12, fontWeight: '900', color: '#FFFFFF' },
  boardTrapSplit: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  boardTrapColRight: {
    flex: 1,
    minWidth: 180,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.4)',
    gap: 4,
  },
  boardTrapColWrong: {
    flex: 1,
    minWidth: 180,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.4)',
    gap: 4,
  },
  trapColLabelOk: { fontSize: 12, fontWeight: '800', color: '#6EE7B7', textAlign: 'right' },
  trapColLabelErr: { fontSize: 12, fontWeight: '800', color: '#FDA4AF', textAlign: 'right' },
  trapColBody: { fontSize: 13, fontWeight: '700', color: '#F8FAFC', textAlign: 'right', lineHeight: 20 },
  revealBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.25)',
    marginTop: 4,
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

export default React.memo(SmartWhiteboard);
