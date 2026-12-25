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
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

function subProgress(p, start, end) {
  if (p <= start) return 0;
  if (p >= end) return 1;
  return (p - start) / Math.max(0.001, end - start);
}

function ChalkLineText({ text, active, progress = 1, writeRatio = 0.55, style }) {
  const full = formatFormulaText(String(text || ''));
  const writeP = active ? subProgress(progress, 0, writeRatio) : 1;
  if (!active || writeP >= 0.98) {
    return <Text style={style}>{full}</Text>;
  }
  const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.04, writeP))));
  const nextSpace = full.indexOf(' ', rawCut);
  const cut = nextSpace > 0 && nextSpace - rawCut <= 3 ? nextSpace : rawCut;
  return (
    <Text style={style}>
      {full.slice(0, cut)}
      <Text style={{ color: '#FDE047', fontWeight: '900' }}> ✒</Text>
    </Text>
  );
}

/**
 * Full-Screen Cinema Chalkboard Modal (100vw x 100vh on Web — Chalkboard dominates ~85% of screen):
 *  - Blank slate before starting AND during the spoken welcome intro (zero writing during intro!)
 *  - Writes Chalk Title first when explanation begins, draws vector chalk diagram stroke-by-stroke,
 *    then writes organized numbered chalk lines cleanly on the board (no boxy card clutter).
 *  - Supports Spacebar Push-to-Talk + inline question input: answers verbally OR writes chalk note
 *    on the board, then automatically resumes from the exact paused beat!
 */
function CinemaWhiteboardModal({
  visible,
  theme,
  subjectId = 'physics',
  lessonTitle = '',
  segment = null,
  segIdx = 0,
  totalSegments = 1,
  revealedCount = 0,
  activeBeatKind = 'idle',
  activeStepIndex = -1,
  beatProgress = 0,
  beatWriteRatio = 0.55,
  activeSpokenText = '',
  pausedBeatIdx = 0,
  isPlaying = false,
  isHoldingTalk = false,
  boardQaNote = null,
  mascotState = 'idle',
  arrowMap = null,
  onTogglePlay,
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

  if (!visible || !segment) return null;

  const points = Array.isArray(segment.boardPoints) ? segment.boardPoints : [];

  // Strict Chalkboard Staging Rules:
  // 1. Before start (idle & revealedCount === 0) AND during Intro (activeBeatKind === 'welcome'):
  //    NOTHING is written on the chalkboard!
  const isIntroPhase = activeBeatKind === 'welcome';
  const hasStartedWriting =
    !isIntroPhase &&
    (activeBeatKind === 'diagram' ||
      activeBeatKind === 'step' ||
      activeBeatKind === 'trap' ||
      revealedCount > 0);

  const visiblePoints = hasStartedWriting ? points.slice(0, Math.max(0, revealedCount)) : [];

  // Title writes FIRST when explanation begins (0..0.32 of 'diagram' beat), stays full afterwards
  const titleProgress = !hasStartedWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.0, 0.32)
      : 1;

  // Diagram draws stroke-by-stroke AFTER title starts (0.22..1.0 of 'diagram' beat)
  const diagramProgress = !hasStartedWriting
    ? 0
    : activeBeatKind === 'diagram'
      ? subProgress(beatProgress, 0.22, 1.0)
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
          ? 'أهلاً بك يا بطل! ركّز معايا، هنبدأ دلوقتي نكتب عنوان الدرس ونشرح فكرة فكرة على السبورة...'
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
              {lessonTitle} • فقرة {segIdx + 1} من {totalSegments}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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
                    ? '👋 مقدمة صوتية'
                    : isPlaying
                      ? '● شرح حيّ'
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
          <View style={styles.chalkboardSurface}>
            <ScrollView
              style={{ flex: 1, width: '100%' }}
              contentContainerStyle={styles.chalkboardContent}
              showsVerticalScrollIndicator={false}
            >
              {/* STATE 1: BEFORE START — Clean Blank Slate */}
              {!hasStartedWriting && !isIntroPhase && !isPlaying && (
                <View style={styles.blankCenterWrap}>
                  <TouchableOpacity activeOpacity={0.88} onPress={onTogglePlay} style={styles.bigStartBtn}>
                    <AppIcon name="play" size={22} color="#FFFFFF" />
                    <Text style={styles.bigStartBtnTxt}>
                      {pausedBeatIdx > 0 ? 'كمّل الشرح من مكان ما وقفت' : 'ابدأ الشرح على السبورة'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.blankHintTxt}>
                    سَند هيرحّب بيك الأول، وبعدها يكتب عنوان الدرس ويرسم ويشرح كل نقطة بتنظيم على السبورة
                  </Text>
                </View>
              )}

              {/* STATE 2: DURING SPOKEN INTRO ('welcome') — Board stays 100% CLEAN (Zero chalk text!) */}
              {isIntroPhase && (
                <View style={styles.blankCenterWrap}>
                  <View style={styles.introVoicePill}>
                    <Text style={styles.introVoiceTxt}>
                      🎙️ سَند يمهّد للدرس صوتيًا... ستبدأ كتابة العنوان والشرح المنظّم على السبورة حالًا
                    </Text>
                  </View>
                </View>
              )}

              {/* STATE 3: ORGANIZED CHALKBOARD EXPLANATION (Title first -> Diagram + Organized Chalk Points) */}
              {hasStartedWriting && (
                <>
                  {/* 1. CHALKBOARD LESSON TITLE AT TOP-CENTER + HAND-DRAWN CHALK UNDERLINE */}
                  <View style={styles.chalkTitleWrap}>
                    <ChalkLineText
                      text={segment.boardTitle || segment.title || lessonTitle}
                      active={activeBeatKind === 'diagram' && isPlaying}
                      progress={titleProgress}
                      writeRatio={1}
                      style={styles.chalkTitleText}
                    />
                    <View
                      style={[
                        styles.chalkTitleUnderline,
                        { width: `${Math.round(Math.max(12, titleProgress * 100))}%` },
                      ]}
                    />
                  </View>

                  {/* 2. WIDE TWO-ZONE ORGANIZED CHALKBOARD BODY */}
                  <View
                    style={[
                      styles.chalkColumns,
                      { flexDirection: isWideBoard ? 'row-reverse' : 'column' },
                    ]}
                  >
                    {/* RIGHT ZONE (RTL First): Organized Numbered Chalk Explanation Lines */}
                    <View style={[styles.chalkNotesCol, isWideBoard && { flex: 1.15 }]}>
                      {visiblePoints.length === 0 && activeBeatKind === 'diagram' ? (
                        <View style={styles.drawingStatusNote}>
                          <Text style={styles.drawingStatusTxt}>
                            ✒️ يرسم التخطيط التوضيحي للدرس الآن ثم يكتب نقاط الشرح بالترتيب...
                          </Text>
                        </View>
                      ) : (
                        visiblePoints.map((pt, i) => {
                          const isCurrentLine = activeBeatKind === 'step' && i === activeStepIndex;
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
                              <View style={{ flex: 1 }}>
                                <ChalkLineText
                                  text={pt}
                                  active={isCurrentLine && isPlaying}
                                  progress={beatProgress}
                                  writeRatio={beatWriteRatio}
                                  style={[
                                    styles.chalkLineText,
                                    isCurrentLine && { color: '#FFFFFF' },
                                  ]}
                                />
                              </View>
                            </View>
                          );
                        })
                      )}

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

                      {/* Exam Trap written neatly at bottom of notes */}
                      {showTrap && (segment.examTrap || (segment.trapWrong && segment.trapRight)) ? (
                        <View style={styles.chalkTrapRow}>
                          <Text style={styles.chalkTrapText}>
                            ⚠️ خلي بالك في الامتحان:{' '}
                            {formatFormulaText(
                              segment.examTrap ||
                                `لا تخلط بين (${segment.trapWrong}) — والصواب: ${segment.trapRight}`
                            )}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* LEFT ZONE: Live Stroke-by-Stroke Chalk Diagram + Key Formula */}
                    <View style={[styles.chalkVisualCol, isWideBoard && { flex: 0.95 }]}>
                      <LiveChalkDiagram
                        subjectId={subjectId}
                        lessonTitle={segment.boardTitle || lessonTitle}
                        boardPoints={points}
                        progress={diagramProgress}
                        isTalking={isPlaying}
                        height={isWideBoard ? 330 : 250}
                      />

                      {extractedFormula && diagramProgress > 0.55 ? (
                        <View style={styles.chalkFormulaFrame}>
                          <Text style={styles.chalkFormulaLabel}>العلاقة / القانون الأساسي</Text>
                          <Text style={styles.chalkFormulaValue}>
                            {formatFormulaText(extractedFormula)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {arrowMap && revealedCount >= points.length ? (
                    <View style={{ marginTop: 12 }}>
                      <LessonArrowMapCard arrowMap={arrowMap} theme={theme} />
                    </View>
                  ) : null}
                </>
              )}
            </ScrollView>

            {/* Verbal-Only Q&A Toast Overlay (when student asks a quick verbal question) */}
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
              <TutorMascot3D state={isPlaying ? 'talking' : mascotState} size={82} />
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
            onPress={onTogglePlay}
            style={[styles.playBtn, { backgroundColor: isPlaying ? '#BE123C' : '#7C3AED' }]}
          >
            <Text style={styles.playBtnText}>
              {isPlaying
                ? '⏸ إيقاف مؤقت'
                : pausedBeatIdx > 0
                  ? '▶ كمّل من مكان ما وقفت'
                  : '▶ ابدأ الشرح الحيّ'}
            </Text>
          </TouchableOpacity>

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
    paddingTop: 20,
    paddingBottom: 92,
    gap: 18,
  },
  blankCenterWrap: {
    flex: 1,
    minHeight: 380,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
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
    maxWidth: 540,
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
    marginBottom: 4,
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
  chalkColumns: {
    width: '100%',
    gap: 24,
    alignItems: 'flex-start',
  },
  chalkNotesCol: {
    width: '100%',
    gap: 12,
    paddingTop: 4,
  },
  chalkVisualCol: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  drawingStatusNote: {
    paddingVertical: 18,
    paddingHorizontal: 14,
  },
  drawingStatusTxt: {
    color: '#BAE6FD',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 25,
  },
  chalkLineRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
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
    fontSize: 17,
    fontWeight: '900',
    minWidth: 24,
    textAlign: 'right',
    lineHeight: 28,
  },
  chalkLineText: {
    color: '#F1F5F9',
    fontSize: 16.5,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 28,
  },
  chalkFormulaFrame: {
    width: '92%',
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
  chalkFormulaValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', textAlign: 'center' },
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
