import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AppIcon from '../AppIcon';
import TutorMascot3D from '../TutorMascot3D';
import LiveChalkDiagram from './LiveChalkDiagram';
import LessonArrowMapCard from './LessonArrowMapCard';
import { BoardLiveCheckCard, BoardSmartInsightCard } from './BoardLiveCheckCard';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

function subProgress(p, start, end) {
  if (p <= start) return 0;
  if (p >= end) return 1;
  return (p - start) / Math.max(0.001, end - start);
}

/**
 * Real-Teacher Chalk Writing Cadence:
 * Writes the concise chalk line quickly in the first ~20% of the spoken beat (writeRatio = 0.20),
 * then STOPS writing completely while the teacher elaborates freely by voice!
 */
function ChalkLineText({ text, active, progress = 1, writeRatio = 0.2, style }) {
  const full = formatFormulaText(String(text || '').trim());
  const effectiveRatio = Math.min(0.24, Math.max(0.14, Number(writeRatio) || 0.2));
  const writeP = active ? subProgress(progress, 0, effectiveRatio) : 1;

  if (!active || writeP >= 0.98) {
    return <Text style={style}>{full}</Text>;
  }
  const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.08, writeP))));
  const nextSpace = full.indexOf(' ', rawCut);
  const cut = nextSpace > 0 && nextSpace - rawCut <= 4 ? nextSpace : rawCut;
  return (
    <Text style={style}>
      {full.slice(0, cut)}
      <Text style={{ color: '#FDE047', fontWeight: '900' }}> ✒</Text>
    </Text>
  );
}

function CinemaWhiteboardModal({
  visible,
  theme,
  subjectId = 'physics',
  tutorMode = 'calm',
  lessonTitle = '',
  segments = [],
  openingText = null,
  boardTheme = 'dark',
  onChangeBoardTheme,
  revealAll = false,
  onToggleRevealAll,
  segment = null,
  segIdx = 0,
  totalSegments = 1,
  revealedCount = 0,
  activeBeatKind = 'idle',
  activeStepIndex = -1,
  beatProgress = 0,
  beatWriteRatio = 0.2,
  activeSpokenText = '',
  pausedBeatIdx = 0,
  segmentCompleted = false,
  intuitionQuestion = null,
  liveInteraction = null,
  onSelectInteractionOption,
  onConfirmFocused,
  isPlaying = false,
  isHoldingTalk = false,
  boardQaNote = null,
  mascotState = 'idle',
  arrowMap = null,
  onTogglePlay,
  onRestartFromBeginning,
  onExportPdf,
  onRevealAll,
  onPrevSegment,
  onNextSegment,
  onStartPushToTalk,
  onEndPushToTalk,
  onSubmitInlineQuestion,
  onResumeLesson,
  onAskTutor,
  onClose,
}) {
  const { width } = useWindowDimensions();
  const isWideBoard = width >= 920;
  const [showQuickInput, setShowQuickInput] = useState(false);
  const [quickQuestion, setQuickQuestion] = useState('');
  const [pickedByKey, setPickedByKey] = useState({});
  const intuitionKey = `${lessonTitle}::${segIdx}`;
  const pickedIntuition = Object.prototype.hasOwnProperty.call(pickedByKey, intuitionKey)
    ? pickedByKey[intuitionKey]
    : null;
  const setPickedIntuition = (val) => {
    setPickedByKey((prev) => ({ ...prev, [intuitionKey]: val }));
  };

  if (!visible || !segment) return null;

  const points = Array.isArray(segment.boardPoints) ? segment.boardPoints : [];

  // Strict Chalkboard Staging:
  // 1) Before start AND during Spoken Intro ('welcome'): 100% BLANK chalkboard!
  const isIntroPhase = activeBeatKind === 'welcome';
  const hasStartedWriting =
    !isIntroPhase &&
    (activeBeatKind === 'diagram' ||
      activeBeatKind === 'step' ||
      activeBeatKind === 'interactive_check' ||
      activeBeatKind === 'trap' ||
      revealedCount > 0);

  const visiblePoints = hasStartedWriting ? points.slice(0, Math.max(0, revealedCount)) : [];

  // Title writes quickly FIRST at start of 'diagram' beat (0..0.24), then stops!
  const titleProgress = !hasStartedWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.0, 0.24)
      : 1;

  // Dual Real-Life -> Science Diagram draws progressively (0.18..0.92 of 'diagram' beat)
  const diagramProgress = !hasStartedWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.18, 0.92)
      : 1;

  const showTrap =
    hasStartedWriting &&
    (activeBeatKind === 'trap' || (points.length > 0 && revealedCount >= points.length));

  let extractedFormula = segment.keyFormula || '';
  if (!extractedFormula) {
    for (const p of points) {
      const m = String(p).match(/([A-Za-zρΩΔλσθμ][A-Za-z0-9ρΩΔλσθμ\s]*=\s*[A-Za-z0-9ρΩΔλσθμπ()×·/+\-^²³\s]{2,34})/);
      if (m && m[1]) {
        extractedFormula = m[1].trim();
        break;
      }
    }
  }

  const liveSubtitle =
    boardQaNote?.status === 'answering' && boardQaNote?.answer
      ? boardQaNote.answer
      : activeSpokenText ||
        (isIntroPhase
          ? 'أهلاً بك يا بطل! هنمهّد لفكرة الدرس بمثال من حياتنا، وبعدها نكتب العنوان ونشرح نقطة نقطة على السبورة...'
          : String(segment.speechText || '').split(/[.!؟\n]/).filter(Boolean)[0] || segment.title || '');

  const handleQuickSend = () => {
    const q = quickQuestion.trim();
    if (!q || !onSubmitInlineQuestion) return;
    setQuickQuestion('');
    setShowQuickInput(false);
    onSubmitInlineQuestion(q);
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.root,
          Platform.OS === 'web'
            ? {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100vw',
                height: '100vh',
                zIndex: 9999,
              }
            : null,
        ]}
      >
        {/* Ultra-Slim Cinema Top Strip */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="تصغير السبورة">
            <AppIcon name="close" size={16} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {lessonTitle} • المشهد {segIdx + 1} من {totalSegments}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {onChangeBoardTheme ? (
              <View style={{ flexDirection: 'row-reverse', backgroundColor: '#1E293B', borderRadius: 10, padding: 2, borderWidth: 1, borderColor: 'rgba(148,163,184,0.3)' }}>
                <TouchableOpacity
                  onPress={() => onChangeBoardTheme('dark')}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: boardTheme !== 'white' ? '#7C3AED' : 'transparent' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: boardTheme !== 'white' ? '#FFFFFF' : '#CBD5E1' }}>سينمائية</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onChangeBoardTheme('white')}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: boardTheme === 'white' ? '#7C3AED' : 'transparent' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: boardTheme === 'white' ? '#FFFFFF' : '#CBD5E1' }}>بيضاء</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {hasStartedWriting && onRestartFromBeginning ? (
              <TouchableOpacity
                onPress={() => {
                  setPickedIntuition(null);
                  onRestartFromBeginning();
                }}
                style={styles.wipePill}
              >
                <Text style={styles.wipePillText}>🔄 مسح وإعادة من الأول</Text>
              </TouchableOpacity>
            ) : null}
            {!hasStartedWriting && points.length > 0 && onRevealAll ? (
              <TouchableOpacity onPress={onRevealAll} style={styles.ghostPill}>
                <Text style={styles.ghostPillText}>عرض السبورة كاملة</Text>
              </TouchableOpacity>
            ) : null}
            <View style={styles.liveBadge}>
              <Text style={styles.liveBadgeText}>
                {isHoldingTalk
                  ? '🎙️ بيسمعك...'
                  : isIntroPhase
                    ? '👋 مقدمة بدون كتابة'
                    : isPlaying
                      ? '● شرح حيّ'
                      : segmentCompleted
                        ? '✓ اكتمل المشهد'
                        : pausedBeatIdx > 0
                          ? '⏸ متوقف مؤقتًا'
                          : 'سبورة سَند AI'}
              </Text>
            </View>
          </View>
        </View>

        {/* Live 1-Line Synced Voice Subtitle Strip */}
        <View style={styles.subtitleBar}>
          <Text style={styles.subtitleText} numberOfLines={2}>
            {formatFormulaText(liveSubtitle)}
          </Text>
        </View>

        {/* MASSIVE WALL-TO-WALL CHALKBOARD STAGE (~85% of viewport!) */}
        <View style={styles.boardOuterWrap}>
          <View
            style={[
              styles.chalkboardSurface,
              boardTheme === 'white' && {
                backgroundColor: '#FFFFFF',
                borderColor: '#CBD5E1',
              },
            ]}
          >
            <ScrollView
              style={{ flex: 1, width: '100%' }}
              contentContainerStyle={styles.chalkboardContent}
              showsVerticalScrollIndicator={false}
            >
              {/* STATE 1: BEFORE START — Clean Blank Slate (0ms Ready!) */}
              {!hasStartedWriting && !isIntroPhase && !isPlaying && (
                <View style={styles.blankCenterWrap}>
                  <View style={styles.readyInstantBadge}>
                    <Text style={styles.readyInstantTxt}>⚡ محتوى الدرس جاهز فورًا بدون انتظار</Text>
                  </View>
                  <TouchableOpacity activeOpacity={0.88} onPress={onTogglePlay} style={styles.bigStartBtn}>
                    <AppIcon name="play" size={22} color="#FFFFFF" />
                    <Text style={styles.bigStartBtnTxt}>
                      {pausedBeatIdx > 0 ? 'كمّل الشرح من مكان ما وقفت' : 'ابدأ الشرح التفاعلي الآن'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.blankHintTxt}>
                    نبدأ بفهم الفكرة بمثال من حياتنا اليومية ورسمه على السبورة، ثم نستنتج القاعدة ونطبّق خطوة بخطوة
                  </Text>
                </View>
              )}

              {/* STATE 2: DURING SPOKEN INTRO ('welcome') — Board stays 100% CLEAN (Zero chalk text!) */}
              {isIntroPhase && (
                <View style={styles.blankCenterWrap}>
                  <View style={styles.introVoicePill}>
                    <Text style={styles.introVoiceTxt}>
                      🎙️ سَند يمهّد لفكرة الدرس بمثال من الواقع... ستبدأ كتابة العنوان والرسم فور انتهاء المقدمة
                    </Text>
                  </View>
                </View>
              )}

              {/* STATE 3: ORGANIZED CHALKBOARD EXPLANATION */}
              {hasStartedWriting && (
                <>
                  {/* 1. CHALKBOARD LESSON TITLE AT TOP-CENTER + HAND-DRAWN CHALK UNDERLINE */}
                  <View style={styles.chalkTitleWrap}>
                    <ChalkLineText
                      text={segment.boardTitle || segment.title || lessonTitle}
                      active={activeBeatKind === 'diagram' && isPlaying}
                      progress={titleProgress}
                      writeRatio={0.24}
                      style={[
                        styles.chalkTitleText,
                        boardTheme === 'white' && { color: '#0F172A' },
                      ]}
                    />
                    <View
                      style={[
                        styles.chalkTitleUnderline,
                        { width: `${Math.round(Math.max(14, titleProgress * 100))}%` },
                      ]}
                    />
                  </View>

                  {/* 1B. OPENING SOURCE TEXT (Reading Passage / Classical Two-Hemistich Poetry) */}
                  {openingText && segIdx === 0 && (
                    <View
                      style={{
                        borderRadius: 16,
                        borderWidth: 1.5,
                        borderColor: boardTheme === 'white' ? '#C4B5FD' : 'rgba(167, 139, 250, 0.4)',
                        backgroundColor: boardTheme === 'white' ? '#F5F3FF' : 'rgba(139, 92, 246, 0.12)',
                        padding: 14,
                        marginBottom: 14,
                        gap: 8,
                      }}
                    >
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: boardTheme === 'white' ? '#5B21B6' : '#C4B5FD', textAlign: 'right' }}>
                        {openingText.title || lessonTitle}
                      </Text>
                      {openingText.kind === 'poetry' && Array.isArray(openingText.verses) ? (
                        openingText.verses.map((v, vi) => (
                          <View key={vi} style={{ flexDirection: 'row-reverse', justifyContent: 'space-around', gap: 12, paddingVertical: 4 }}>
                            <Text style={{ fontSize: 16.5, fontWeight: '900', color: boardTheme === 'white' ? '#0F172A' : '#FFFFFF' }}>{v.first}</Text>
                            <Text style={{ fontSize: 16.5, fontWeight: '900', color: boardTheme === 'white' ? '#0F172A' : '#FFFFFF' }}>{v.second}</Text>
                          </View>
                        ))
                      ) : (
                        <Text style={{ fontSize: 16.5, lineHeight: 30, fontWeight: '800', color: boardTheme === 'white' ? '#0F172A' : '#F8FAFC', textAlign: 'right' }}>
                          {openingText.body}
                        </Text>
                      )}
                    </View>
                  )}

                  {/* 2. QUICK INTUITION PREDICTION BEFORE FORMULA (Seg 1/2) */}
                  {segIdx <= 1 && intuitionQuestion && diagramProgress > 0.65 && (
                    <View style={styles.intuitionBar}>
                      <Text style={styles.intuitionPrompt}>
                        💡 توقّع بنفسك قبل القانون: {intuitionQuestion.prompt}
                      </Text>
                      <View style={styles.intuitionChoices}>
                        {(intuitionQuestion.options || []).map((opt, oIdx) => {
                          const isPicked = pickedIntuition === oIdx;
                          const isCorrect = oIdx === intuitionQuestion.correctIndex;
                          return (
                            <TouchableOpacity
                              key={oIdx}
                              onPress={() => setPickedIntuition(oIdx)}
                              style={[
                                styles.intuitionBtn,
                                isPicked &&
                                  (isCorrect
                                    ? { borderColor: '#34D399', backgroundColor: 'rgba(16, 185, 129, 0.22)' }
                                    : { borderColor: '#FB7185', backgroundColor: 'rgba(244, 63, 94, 0.18)' }),
                              ]}
                            >
                              <Text style={styles.intuitionBtnTxt}>{opt}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {pickedIntuition !== null && (
                        <Text style={styles.intuitionTakeaway}>
                          ✨ {intuitionQuestion.takeaway}
                        </Text>
                      )}
                    </View>
                  )}

                  {/* 3. WIDE TWO-ZONE ORGANIZED CHALKBOARD BODY */}
                  <View
                    style={[
                      styles.chalkColumns,
                      { flexDirection: isWideBoard ? 'row-reverse' : 'column' },
                    ]}
                  >
                    {/* RIGHT ZONE (RTL First): Concise Fast-Written Chalk Points (writes in ~2s, stops while voice explains!) */}
                    <View style={[styles.chalkNotesCol, isWideBoard && { flex: 1.05 }]}>
                      {visiblePoints.length === 0 && activeBeatKind === 'diagram' ? (
                        <View style={styles.drawingStatusNote}>
                          <Text style={styles.drawingStatusTxt}>
                            ✒️ يرسم المثال الحياتي وترجمته العلمية على السبورة، ثم يكتب نقاط الشرح المنظّمة...
                          </Text>
                        </View>
                      ) : (
                        visiblePoints.map((pt, i) => {
                          const isCurrentLine = activeBeatKind === 'step' && i === activeStepIndex;
                          const finishedWritingThisLine =
                            !isCurrentLine || !isPlaying || beatProgress >= 0.22;
                          return (
                            <View
                              key={i}
                              style={[
                                styles.chalkLineRow,
                                isCurrentLine && styles.chalkLineRowActive,
                              ]}
                            >
                              <Text style={[styles.chalkNum, isCurrentLine && { color: '#FDE047' }]}>
                                {i + 1}.
                              </Text>
                              <View style={{ flex: 1, gap: 3 }}>
                                <ChalkLineText
                                  text={pt}
                                  active={isCurrentLine && isPlaying}
                                  progress={beatProgress}
                                  writeRatio={beatWriteRatio}
                                  style={[
                                    styles.chalkLineText,
                                    boardTheme === 'white' && { color: '#0F172A' },
                                    isCurrentLine && { color: boardTheme === 'white' ? '#4C1D95' : '#FFFFFF' },
                                  ]}
                                />
                                {Array.isArray(segment.beatExplanations) && segment.beatExplanations[i] ? (
                                  <Text
                                    style={{
                                      fontSize: 14.5,
                                      lineHeight: 24,
                                      fontWeight: '700',
                                      color: boardTheme === 'white' ? '#334155' : '#CBD5E1',
                                      textAlign: 'right',
                                      marginTop: 4,
                                    }}
                                  >
                                    توضيح سَند: {formatFormulaText(segment.beatExplanations[i])}
                                  </Text>
                                ) : null}
                                {isCurrentLine && isPlaying && finishedWritingThisLine && (
                                  <Text style={styles.explainingNowTag}>
                                    🎙️ سَند يشرح الفكرة والمثال صوتيًا الآن...
                                  </Text>
                                )}
                              </View>
                            </View>
                          );
                        })
                      )}

                      {/* Live Mid-Explanation Student Check-In ("كمّل الكلمة معايا على السبورة!") */}
                      {liveInteraction ? (
                        <BoardLiveCheckCard
                          liveInteraction={liveInteraction}
                          tutorMode={tutorMode}
                          boardTheme={boardTheme}
                          onSelectOption={onSelectInteractionOption}
                          onConfirmFocused={onConfirmFocused}
                        />
                      ) : null}

                      {/* Teacher Chalk Clarification Note when Student Asks a Question that needs Board Writing */}
                      {boardQaNote && boardQaNote.answer && boardQaNote.writeOnBoard ? (
                        <View style={styles.qaChalkNoteBox}>
                          <Text style={styles.qaChalkNoteHeader}>
                            📌 توضيح سَند لسؤالك: «{boardQaNote.question}»
                          </Text>
                          <Text style={styles.qaChalkNoteBody}>
                            {formatFormulaText(boardQaNote.answer)}
                          </Text>
                        </View>
                      ) : null}

                      {/* Rotating Positive Smart Insight Card (💎 لمحة المتفوقين / 🔑 مفتاح الحل الذكي / 🎯 تفرقة في 10 ثواني) */}
                      {showTrap && (segment.smartInsight || segment.examTrap || (segment.trapWrong && segment.trapRight)) ? (
                        <BoardSmartInsightCard
                          segment={segment}
                          segIdx={segIdx}
                          lessonTitle={lessonTitle}
                          active={activeBeatKind === 'trap'}
                          boardTheme={boardTheme}
                        />
                      ) : null}
                    </View>

                    {/* LEFT ZONE: Dual Real-Life -> Science Chalk Canvas + Interactive Experiment + Key Formula */}
                    <View style={[styles.chalkVisualCol, isWideBoard && { flex: 1.05 }]}>
                      <LiveChalkDiagram
                        subjectId={subjectId}
                        lessonTitle={segment.boardTitle || lessonTitle}
                        boardPoints={points}
                        sceneVisual={segment.sceneVisual || null}
                        progress={diagramProgress}
                        isTalking={isPlaying}
                        boardTheme={boardTheme}
                        height={isWideBoard ? 320 : 250}
                      />

                      {extractedFormula && (segIdx >= 2 || revealedCount >= points.length) && diagramProgress > 0.55 ? (
                        <View style={styles.chalkFormulaFrame}>
                          <Text style={styles.chalkFormulaLabel}>القاعدة / القانون المستنتج من الفهم</Text>
                          <Text style={styles.chalkFormulaValue}>
                            {formatFormulaText(extractedFormula)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {/* 4. ONE-GLANCE GOLDEN MEMORY ANCHOR ("لقطة البرشامة النهائية") when segment finishes */}
                  {(segmentCompleted || (points.length > 0 && revealedCount >= points.length && !isPlaying)) && (
                    <View style={styles.goldenSummaryCard}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={styles.goldenSummaryTitle}>
                          ✨ بطاقة خلاصة المشهد ({segIdx + 1}/{totalSegments}) — جاهزة للمراجعة السريعة
                        </Text>
                        <Text style={styles.goldenSummarySub}>
                          فهمنا المثال الحياتي ← ربطناه بالرسم العلمي ← ثبتنا القاعدة بدون حفظ
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        {onExportPdf ? (
                          <TouchableOpacity onPress={onExportPdf} style={styles.goldenPdfBtn}>
                            <Text style={styles.goldenPdfTxt}>📥 حفظ ملخص الدرس PDF</Text>
                          </TouchableOpacity>
                        ) : null}
                        {segIdx + 1 < totalSegments ? (
                          <TouchableOpacity onPress={onNextSegment} style={styles.goldenNextBtn}>
                            <Text style={styles.goldenPdfTxt}>المشهد التالي ⏮</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  )}

                  {arrowMap && revealedCount >= points.length ? (
                    <View style={{ marginTop: 10 }}>
                      <LessonArrowMapCard arrowMap={arrowMap} theme={theme} />
                    </View>
                  ) : null}
                </>
              )}
            </ScrollView>

            {/* Verbal-Only Q&A Toast Overlay */}
            {boardQaNote && (boardQaNote.status === 'thinking' || (!boardQaNote.writeOnBoard && boardQaNote.answer)) ? (
              <View style={styles.verbalQaBanner}>
                <Text style={styles.verbalQaText}>
                  {boardQaNote.status === 'thinking'
                    ? `🎙️ سؤالك: «${boardQaNote.question}» — سَند يجهّز الرد وهيكمّل الشرح تلقائيًا...`
                    : `🎙️ رد سَند الشفهي: ${formatFormulaText(boardQaNote.answer)}`}
                </Text>
                {pausedBeatIdx > 0 && onResumeLesson ? (
                  <TouchableOpacity onPress={onResumeLesson} style={styles.resumeNowPill}>
                    <Text style={styles.resumeNowText}>▶ كمّل الشرح الآن</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* Inline Quick Question Input Bar right inside Chalkboard */}
            {showQuickInput && (
              <View style={styles.quickInputBar}>
                <TouchableOpacity onPress={() => setShowQuickInput(false)} style={styles.quickCloseBtn}>
                  <AppIcon name="close" size={14} color="#CBD5E1" />
                </TouchableOpacity>
                <TouchableOpacity onPress={handleQuickSend} style={styles.quickSendBtn}>
                  <Text style={styles.quickSendTxt}>اسأل وكمّل ↵</Text>
                </TouchableOpacity>
                <TextInput
                  value={quickQuestion}
                  onChangeText={setQuickQuestion}
                  onSubmitEditing={handleQuickSend}
                  placeholder="اكتب سؤالك لسَند هنا... هيرد عليك ويكمّل الشرح من نفس النقطة"
                  placeholderTextColor="#94A3B8"
                  style={styles.quickTextInput}
                  autoFocus
                />
              </View>
            )}

            {/* Compact Corner Reactive Mascot */}
            <View style={styles.cornerMascot} pointerEvents="none">
              <TutorMascot3D state={isPlaying ? 'talking' : mascotState} size={80} />
            </View>
          </View>
        </View>

        {/* Slim Bottom Cinema Control Bar */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            onPress={onPrevSegment}
            disabled={segIdx <= 0}
            style={[styles.navBtn, segIdx <= 0 && { opacity: 0.4 }]}
          >
            <Text style={styles.navBtnText}>السابق ⏮</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={
              segmentCompleted && onRestartFromBeginning
                ? () => {
                    setPickedIntuition(null);
                    onRestartFromBeginning();
                  }
                : onTogglePlay
            }
            style={[styles.playBtn, { backgroundColor: isPlaying ? '#BE123C' : '#7C3AED' }]}
          >
            <Text style={styles.playBtnText}>
              {isPlaying
                ? '⏸ إيقاف مؤقت'
                : segmentCompleted
                  ? '🔄 مسح السبورة وإعادة الشرح'
                  : pausedBeatIdx > 0
                    ? '▶ كمّل من مكان ما وقفت'
                    : '▶ ابدأ الشرح الحيّ'}
            </Text>
          </TouchableOpacity>

          {pausedBeatIdx > 0 && !isPlaying && onRestartFromBeginning ? (
            <TouchableOpacity
              onPress={() => {
                setPickedIntuition(null);
                onRestartFromBeginning();
              }}
              style={styles.navBtn}
            >
              <Text style={styles.navBtnText}>🔄 إعادة من الأول</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={onNextSegment}
            disabled={segIdx + 1 >= totalSegments}
            style={[styles.navBtn, segIdx + 1 >= totalSegments && { opacity: 0.4 }]}
          >
            <Text style={styles.navBtnText}>⏭ التالي</Text>
          </TouchableOpacity>

          {/* Hold Spacebar or Hold Mic Button to Interrupt & Auto-Resume */}
          <TouchableOpacity
            onPressIn={onStartPushToTalk}
            onPressOut={onEndPushToTalk}
            style={[
              styles.askBtn,
              isHoldingTalk && { backgroundColor: '#0E7490', borderColor: '#FDE047' },
            ]}
          >
            <Text style={styles.askBtnText}>
              {isHoldingTalk ? '🎙️ اتكلم... وشيل إيدك للإرسال' : '🎙️ وقّف واسأل سَند (أو المسطرة)'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowQuickInput((v) => !v)}
            style={styles.writeAskBtn}
          >
            <Text style={styles.navBtnText}>✍️ اكتب سؤال</Text>
          </TouchableOpacity>

          {onAskTutor ? (
            <TouchableOpacity onPress={onAskTutor} style={styles.navBtn}>
              <Text style={styles.navBtnText}>💬 محادثة كاملة</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#090B14' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#0C0F1D',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(167, 139, 250, 0.22)',
    gap: 10,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { color: '#F5F3FF', fontSize: TYPE_SCALE.bodySm, fontWeight: '900', textAlign: 'center' },
  wipePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(8, 145, 178, 0.22)',
  },
  wipePillText: { color: '#E0F2FE', fontSize: 12, fontWeight: '800' },
  ghostPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  ghostPillText: { color: '#E9D5FF', fontSize: TYPE_SCALE.caption, fontWeight: '700' },
  liveBadge: {
    backgroundColor: 'rgba(124, 58, 237, 0.28)',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveBadgeText: { color: '#DDD6FE', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  subtitleBar: {
    paddingHorizontal: 18,
    paddingVertical: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(139, 92, 246, 0.18)',
    alignItems: 'center',
  },
  subtitleText: {
    color: '#FDE68A',
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 22,
  },
  boardOuterWrap: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chalkboardSurface: {
    flex: 1,
    width: '100%',
    maxWidth: 1680,
    backgroundColor: '#0D1322',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    position: 'relative',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(56, 189, 248, 0.08), transparent 52%), radial-gradient(circle at 80% 80%, rgba(139, 92, 246, 0.10), transparent 52%), radial-gradient(rgba(226, 232, 240, 0.11) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 24px 24px',
          boxShadow: 'inset 0 0 60px rgba(3, 7, 18, 0.78), 0 12px 36px rgba(0, 0, 0, 0.5)',
        }
      : null),
  },
  chalkboardContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 92,
    gap: 16,
  },
  blankCenterWrap: {
    flex: 1,
    minHeight: 380,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
  readyInstantBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  readyInstantTxt: { color: '#6EE7B7', fontSize: 12.5, fontWeight: '800' },
  bigStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#7C3AED',
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 999,
  },
  bigStartBtnTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  blankHintTxt: {
    color: '#94A3B8',
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
    maxWidth: 560,
    lineHeight: 22,
  },
  introVoicePill: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.4)',
  },
  introVoiceTxt: { color: '#E0F2FE', fontSize: 14.5, fontWeight: '800', textAlign: 'center' },
  chalkTitleWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
    maxWidth: '92%',
  },
  chalkTitleText: {
    color: '#FEF08A',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  chalkTitleUnderline: {
    height: 3,
    borderRadius: 999,
    backgroundColor: '#38BDF8',
    alignSelf: 'center',
  },
  intuitionBar: {
    width: '100%',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(250, 204, 21, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    gap: 8,
    alignItems: 'flex-end',
  },
  intuitionPrompt: {
    color: '#FEF08A',
    fontSize: 13.5,
    fontWeight: '800',
    textAlign: 'right',
    width: '100%',
  },
  intuitionChoices: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  intuitionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
  },
  intuitionBtnTxt: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '800' },
  intuitionTakeaway: {
    color: '#6EE7B7',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
    width: '100%',
  },
  chalkColumns: {
    width: '100%',
    gap: 20,
    alignItems: 'flex-start',
  },
  chalkNotesCol: {
    width: '100%',
    gap: 10,
    paddingTop: 4,
  },
  chalkVisualCol: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  drawingStatusNote: {
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  drawingStatusTxt: {
    color: '#BAE6FD',
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 24,
  },
  chalkLineRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.10)',
    borderRadius: 10,
  },
  chalkLineRowActive: {
    backgroundColor: 'rgba(250, 204, 21, 0.08)',
    borderBottomColor: 'rgba(250, 204, 21, 0.45)',
  },
  chalkNum: {
    color: '#67E8F9',
    fontSize: 16.5,
    fontWeight: '900',
    minWidth: 24,
    textAlign: 'right',
    lineHeight: 27,
  },
  chalkLineText: {
    color: '#F1F5F9',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 27,
  },
  explainingNowTag: {
    color: '#A78BFA',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  chalkFormulaFrame: {
    width: '94%',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FDE047',
    backgroundColor: 'rgba(250, 204, 21, 0.07)',
    alignItems: 'center',
    gap: 3,
  },
  chalkFormulaLabel: { color: '#FDE68A', fontSize: 12, fontWeight: '800' },
  chalkFormulaValue: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', textAlign: 'center' },
  goldenSummaryCard: {
    width: '100%',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(124, 58, 237, 0.16)',
    borderWidth: 1.5,
    borderColor: '#A78BFA',
    marginTop: 6,
  },
  goldenSummaryTitle: { color: '#FEF08A', fontSize: 14, fontWeight: '900', textAlign: 'right' },
  goldenSummarySub: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '700', textAlign: 'right' },
  goldenPdfBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#7C3AED',
    borderWidth: 1,
    borderColor: '#C4B5FD',
  },
  goldenNextBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#059669',
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  goldenPdfTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  qaChalkNoteBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(8, 145, 178, 0.14)',
    gap: 5,
  },
  qaChalkNoteHeader: { color: '#67E8F9', fontSize: 13, fontWeight: '900', textAlign: 'right' },
  qaChalkNoteBody: { color: '#F8FAFC', fontSize: 14.5, fontWeight: '700', textAlign: 'right', lineHeight: 23 },
  chalkTrapRow: {
    marginTop: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderRightWidth: 4,
    borderRightColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
  },
  chalkTrapText: {
    color: '#FDE68A',
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 23,
  },
  verbalQaBanner: {
    position: 'absolute',
    bottom: 14,
    right: 16,
    left: 110,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 12,
  },
  verbalQaText: { flex: 1, color: '#E0F2FE', fontSize: 13, fontWeight: '800', textAlign: 'right', lineHeight: 20 },
  resumeNowPill: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  resumeNowText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  quickInputBar: {
    position: 'absolute',
    bottom: 14,
    right: 16,
    left: 110,
    backgroundColor: 'rgba(15, 23, 42, 0.97)',
    borderWidth: 1.5,
    borderColor: '#A78BFA',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 15,
  },
  quickCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickSendBtn: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickSendTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  quickTextInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cornerMascot: {
    position: 'absolute',
    bottom: 6,
    left: 10,
    zIndex: 8,
  },
  bottomBar: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0C0F1D',
    borderTopWidth: 1,
    borderTopColor: 'rgba(167, 139, 250, 0.22)',
  },
  playBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999 },
  playBtnText: { color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  navBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.25)',
  },
  navBtnText: { color: '#F5F3FF', fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  askBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 145, 178, 0.92)',
    borderWidth: 1,
    borderColor: '#67E8F9',
  },
  askBtnText: { color: '#FFFFFF', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  writeAskBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(124, 58, 237, 0.22)',
    borderWidth: 1,
    borderColor: '#A78BFA',
  },
});

export default React.memo(CinemaWhiteboardModal);
