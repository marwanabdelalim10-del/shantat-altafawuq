import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import LiveChalkDiagram from './LiveChalkDiagram';
import LessonArrowMapCard from './LessonArrowMapCard';
import { BoardLiveCheckCard, BoardSmartInsightCard } from './BoardLiveCheckCard';
import { formatFormulaText } from '../../utils/formulaText';
import { tokenizeGlossaryText } from '../../data/glossaryTerms';

// Unified 2-Color Luxury Lavender Academic Harmony (ZERO clashing rainbow chaos!)
const STRIPE_COLORS_DARK = ['#A78BFA', '#38BDF8'];
const STRIPE_COLORS_WHITE = ['#6D28D9', '#0E7490'];

function subProgress(p, start, end) {
  if (p <= start) return 0;
  if (p >= end) return 1;
  return (p - start) / Math.max(0.001, end - start);
}

function MoonIcon({ color = '#E2E8F0', size = 14 }) {
  return <Feather name="moon" size={size} color={color} />;
}

function SunIcon({ color = '#E2E8F0', size = 14 }) {
  return <Feather name="sun" size={size} color={color} />;
}

function HighlighterIcon({ color = '#A78BFA', size = 14 }) {
  return <MaterialCommunityIcons name="marker" size={size} color={color} />;
}

function EyeIcon({ color = '#E2E8F0', size = 14 }) {
  return <Feather name="eye" size={size} color={color} />;
}

function BookIcon({ color = '#A78BFA', size = 17 }) {
  return <Feather name="book-open" size={size} color={color} />;
}

function DownloadPdfIcon({ color = '#FFFFFF', size = 14 }) {
  return <Feather name="download" size={size} color={color} />;
}

function SparkBadgeIcon({ color = '#FB923C', size = 15 }) {
  return <MaterialCommunityIcons name="creation" size={size} color={color} />;
}

function CalloutCurvedArrow({ color = '#FB923C' }) {
  if (Platform.OS !== 'web') {
    return <Feather name="corner-down-left" size={20} color={color} />;
  }
  return (
    <svg width="30" height="28" viewBox="0 0 36 34" fill="none" style={{ flexShrink: 0 }}>
      <path
        d="M30 3 C31 18, 22 24, 7 23"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M13 17.5 L5.5 23 L13 28.5"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SleekStylusPen({ size = 24 }) {
  if (Platform.OS !== 'web') {
    return <MaterialCommunityIcons name="fountain-pen-tip" size={size} color="#A78BFA" />;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id="shantatStylus" x1="6" y1="30" x2="30" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="0.55" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#C084FC" />
        </linearGradient>
      </defs>
      <circle cx="6.5" cy="29.5" r="5" fill="#38BDF8" fillOpacity="0.3" />
      <path
        d="M26.2 4.2 C27.8 2.6, 30.4 2.6, 32 4.2 C33.6 5.8, 33.6 8.4, 32 10 L13.8 28.2 L5.5 30.6 L7.9 22.3 Z"
        fill="url(#shantatStylus)"
        stroke="#F5F3FF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M22.2 8.2 L28 14" stroke="#EDE9FE" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="6.2" cy="29.8" r="1.9" fill="#67E8F9" />
    </svg>
  );
}

function ShantatMascotMiniEmblem({ size = 34 }) {
  if (Platform.OS !== 'web') {
    return <MaterialCommunityIcons name="bag-personal-outline" size={size} color="#A78BFA" />;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <rect x="6" y="7" width="24" height="23" rx="8" fill="#4C1D95" stroke="#DDD6FE" strokeWidth="1.6" />
      <rect x="10" y="11" width="16" height="10" rx="4.5" fill="#0B1020" />
      <path d="M13.2 16.2 C13.8 14.3, 15.8 14.3, 16.4 16.2" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
      <path d="M19.6 16.2 C20.2 14.3, 22.2 14.3, 22.8 16.2" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 23.2 L19.4 25.4 L21.6 26.8 L19.4 28.2 L18 30.4 L16.6 28.2 L14.4 26.8 L16.6 25.4 Z" fill="#C4B5FD" />
    </svg>
  );
}

function LiveStylusSentence({
  text,
  active,
  progress = 1,
  writeRatio = 0.22,
  isWhiteBoard,
  showAnnotations,
  onSelectTerm,
}) {
  const full = formatFormulaText(String(text || '').trim());
  const effectiveRatio = Math.min(0.26, Math.max(0.14, Number(writeRatio) || 0.22));
  const writeP = active ? subProgress(progress, 0, effectiveRatio) : 1;
  const inkColor = isWhiteBoard ? '#0F172A' : '#F8FAFC';
  const accentColor = isWhiteBoard ? '#6D28D9' : '#C4B5FD';

  if (active && writeP < 0.98) {
    const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.08, writeP))));
    const nextSpace = full.indexOf(' ', rawCut);
    const cut = nextSpace > 0 && nextSpace - rawCut <= 4 ? nextSpace : rawCut;
    return (
      <View style={styles.writingRow}>
        <Text style={[styles.chalkLineTxt, { color: inkColor, flexShrink: 1 }]}>
          {full.slice(0, cut)}
        </Text>
        <View style={{ marginRight: 4, marginTop: 2 }}>
          <SleekStylusPen size={24} />
        </View>
      </View>
    );
  }

  const tokens = tokenizeGlossaryText(full);
  const webWavyStyle =
    Platform.OS === 'web'
      ? {
          textDecorationLine: 'underline',
          textDecorationStyle: 'wavy',
          textDecorationColor: accentColor,
          textUnderlineOffset: 2,
        }
      : { textDecorationLine: 'underline' };

  return (
    <Text style={[styles.chalkLineTxt, { color: inkColor }]}>
      {tokens.map((tok, i) =>
        tok.entry && showAnnotations ? (
          <Text
            key={i}
            onPress={() => onSelectTerm && onSelectTerm(tok.entry)}
            style={[{ color: accentColor, fontWeight: '900' }, webWavyStyle]}
          >
            {tok.text}
          </Text>
        ) : (
          <Text key={i}>{tok.text}</Text>
        )
      )}
    </Text>
  );
}

/**
 * Continuous Full-Lesson Master Whiteboard (السبورة الشاملة المتصلة):
 * - Displays Opening Source Text (Reading Passage or Classical Two-Hemistich Poetry) at top
 * - Appends lesson sections progressively WITHOUT erasing earlier sections
 * - Supports 1-tap Dark Cinema vs Crisp White Whiteboard switching
 * - Supports 1-tap Teacher Annotations toggle + Reveal All + Quick Jump + Branded PDF export
 * - Built-in Egyptian Arabic clarification (توضيح سَند) with graceful curved SVG arrow under every point
 * - Zero performance drain: completed sections render static diagrams at progress=1
 */
export default function ContinuousMasterBoard({
  segments = [],
  activeSegIdx = 0,
  subjectId = 'arabic',
  subjectName = 'اللغة العربية',
  gradeName = 'الصف الثالث الثانوي',
  unitTitle = '',
  lessonTitle = '',
  openingText = null,
  tutorMode = 'calm',
  revealedCount = 0,
  activeBeatKind = 'idle',
  activeStepIndex = -1,
  beatProgress = 1,
  beatWriteRatio = 0.28,
  activeSpokenText = '',
  isTalking = false,
  boardTheme = 'dark',
  onChangeBoardTheme,
  revealAll = false,
  onToggleRevealAll,
  onSelectSegment,
  onRestartFromBeginning,
  onExportPdf,
  onSpeakLine,
  onSelectTerm,
  liveInteraction = null,
  onSelectInteractionOption,
  onConfirmFocused,
  arrowMap = null,
  theme,
  maxHeight,
}) {
  const scrollRef = useRef(null);
  const sectionYRef = useRef({});
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [showReturnPill, setShowReturnPill] = useState(false);

  const isWhite = boardTheme === 'white';
  const palette = isWhite
    ? {
        bg: '#FFFFFF',
        surface: '#F8F7FC',
        border: '#DDD6FE',
        ink: '#1E1B4B',
        muted: '#475569',
        accent: '#6D28D9',
        accentSoft: '#EDE9FE',
        noteBg: '#F0F9FF',
        noteBorder: '#BAE6FD',
        noteAccent: '#0E7490',
        stripes: STRIPE_COLORS_WHITE,
      }
    : {
        bg: '#0E1120',
        surface: '#151A30',
        border: 'rgba(167, 139, 250, 0.22)',
        ink: '#F1F5F9',
        muted: '#A8B3CF',
        accent: '#A78BFA',
        accentSoft: 'rgba(124, 58, 237, 0.16)',
        noteBg: 'rgba(56, 189, 248, 0.08)',
        noteBorder: 'rgba(56, 189, 248, 0.30)',
        noteAccent: '#38BDF8',
        stripes: STRIPE_COLORS_DARK,
      };

  const isFreshBlank = !revealAll && activeSegIdx === 0 && revealedCount === 0 && (activeBeatKind === 'idle' || activeBeatKind === 'welcome');
  const maxVisibleSegIdx = revealAll ? segments.length - 1 : Math.max(0, activeSegIdx);
  const visibleSegments = isFreshBlank ? [] : segments.slice(0, maxVisibleSegIdx + 1);

  const jumpToSection = (idx) => {
    if (!revealAll && idx > activeSegIdx && onSelectSegment) {
      onSelectSegment(idx);
    }
    const y = sectionYRef.current[idx];
    if (typeof y === 'number' && scrollRef.current?.scrollTo) {
      scrollRef.current.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }
  };

  const handleBoardScroll = (e) => {
    const scrollY = e?.nativeEvent?.contentOffset?.y || 0;
    const activeY = sectionYRef.current[activeSegIdx];
    if (typeof activeY === 'number') {
      setShowReturnPill(Math.abs(scrollY - activeY) > 360);
    }
  };

  const boardContainerStyle = [
    styles.boardShell,
    {
      backgroundColor: palette.bg,
      borderColor: palette.border,
    },
    Platform.OS === 'web'
      ? {
          backgroundImage: isWhite
            ? 'radial-gradient(rgba(15, 23, 42, 0.12) 1px, transparent 1px)'
            : 'radial-gradient(rgba(148, 163, 184, 0.18) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }
      : null,
  ];

  return (
    <View style={styles.rootWrap}>
      {/* Compact Cohesive Top Toolbar (Dark/White Switcher + Annotations Toggle + Reveal All + PDF) */}
      <View style={[styles.toolbar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.toolbarRow}>
          {/* Dark Cinema vs White Board Toggle */}
          <View style={[styles.segmentedGroup, { backgroundColor: palette.bg, borderColor: palette.border }]}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => onChangeBoardTheme && onChangeBoardTheme('dark')}
              style={[styles.segBtn, !isWhite && styles.segBtnActive]}
            >
              <MoonIcon color={!isWhite ? '#FFFFFF' : palette.muted} size={13} />
              <Text style={[styles.segBtnTxt, { color: !isWhite ? '#FFFFFF' : palette.muted }]}>سينمائية</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => onChangeBoardTheme && onChangeBoardTheme('white')}
              style={[styles.segBtn, isWhite && styles.segBtnActive]}
            >
              <SunIcon color={isWhite ? '#FFFFFF' : palette.muted} size={13} />
              <Text style={[styles.segBtnTxt, { color: isWhite ? '#FFFFFF' : palette.muted }]}>بيضاء</Text>
            </TouchableOpacity>
          </View>

          {/* Teacher Annotations Toggle */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setShowAnnotations((v) => !v)}
            style={[
              styles.toolChip,
              {
                backgroundColor: showAnnotations ? palette.accentSoft : palette.bg,
                borderColor: showAnnotations ? palette.accent : palette.border,
              },
            ]}
          >
            <HighlighterIcon color={showAnnotations ? palette.accent : palette.muted} size={13} />
            <Text style={[styles.toolChipTxt, { color: showAnnotations ? palette.accent : palette.muted }]}>
              {showAnnotations ? 'تخطيط المدرس: مُفعّل' : 'تخطيط المدرس: مخفي'}
            </Text>
          </TouchableOpacity>

          {/* Reveal Full Continuous Board Immediately */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => onToggleRevealAll && onToggleRevealAll()}
            style={[
              styles.toolChip,
              {
                backgroundColor: revealAll ? palette.accent : palette.bg,
                borderColor: revealAll ? palette.accent : palette.border,
              },
            ]}
          >
            <EyeIcon color={revealAll ? '#FFFFFF' : palette.ink} size={13} />
            <Text style={[styles.toolChipTxt, { color: revealAll ? '#FFFFFF' : palette.ink }]}>
              {revealAll ? 'كل السبورة مفتوحة ✓' : 'اعرض السبورة كاملة'}
            </Text>
          </TouchableOpacity>

          {/* Branded Luxury Lavender PDF Download */}
          {onExportPdf ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onExportPdf}
              style={styles.pdfBtn}
            >
              <DownloadPdfIcon color="#FFFFFF" size={13} />
              <Text style={styles.pdfBtnTxt}>تحميل السبورة PDF</Text>
            </TouchableOpacity>
          ) : null}

          {!isFreshBlank && onRestartFromBeginning ? (
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={onRestartFromBeginning}
              style={[styles.toolChip, { backgroundColor: palette.bg, borderColor: palette.border }]}
            >
              <Text style={[styles.toolChipTxt, { color: palette.muted }]}>مسح وإعادة</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Quick Section Jump Bar */}
        {segments.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpRow}
          >
            {segments.map((seg, idx) => {
              const isCurr = idx === activeSegIdx;
              const isUnlocked = revealAll || idx <= activeSegIdx;
              const shortLabel = String(seg.title || `القسم ${idx + 1}`).replace(/^\d+\.\s*/, '');
              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.82}
                  onPress={() => jumpToSection(idx)}
                  style={[
                    styles.jumpPill,
                    {
                      backgroundColor: isCurr ? '#7C3AED' : palette.bg,
                      borderColor: isCurr ? '#A78BFA' : isUnlocked ? palette.accent : palette.border,
                      opacity: isUnlocked ? 1 : 0.65,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.jumpPillTxt,
                      { color: isCurr ? '#FFFFFF' : isUnlocked ? palette.ink : palette.muted },
                    ]}
                  >
                    {idx + 1}. {shortLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Live Synced Narration Strip (100% Harmony between Teacher Voice & Whiteboard!) */}
      {activeSpokenText ? (
        <View
          style={[
            styles.narrationBar,
            {
              backgroundColor: palette.surface,
              borderColor: palette.accent,
            },
          ]}
        >
          <View style={styles.narrationAvatar}>
            <ShantatMascotMiniEmblem size={28} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.narrationStatus, { color: palette.accent }]}>
              {activeBeatKind === 'welcome'
                ? 'سَند يرحّب بك ويمهّد للدرس'
                : activeBeatKind === 'opening'
                  ? 'سَند يقرأ النص الأصلي للدرس الآن'
                  : activeBeatKind === 'diagram'
                    ? 'سَند يرسم ويشرح اللوحة التوضيحية الآن'
                    : activeBeatKind === 'step'
                      ? `سَند يشرح النقطة ${(activeStepIndex || 0) + 1} على السبورة الآن`
                      : 'سَند يوضّح لك الآن'}
            </Text>
            <Text style={[styles.narrationTxt, { color: palette.ink }]} numberOfLines={3}>
              {formatFormulaText(activeSpokenText)}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Main Continuous Scrollable Master Whiteboard */}
      <ScrollView
        ref={scrollRef}
        onScroll={handleBoardScroll}
        scrollEventThrottle={120}
        style={[boardContainerStyle, maxHeight ? { maxHeight } : null]}
        contentContainerStyle={styles.boardContent}
      >
        {/* Fresh Blank Intro State (ZERO text before Start or during Spoken Welcome!) */}
        {isFreshBlank ? (
          <View style={styles.emptyStage}>
            <View style={[styles.emptyEmblemBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <ShantatMascotMiniEmblem size={42} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.ink }]}>
              {activeBeatKind === 'welcome'
                ? 'اسمع المقدمة أولاً... ثم يبدأ قلم سَند الكتابة!'
                : `سبورة «${lessonTitle}» الشاملة جاهزة تمامًا`}
            </Text>
            <Text style={[styles.emptySub, { color: palette.muted }]}>
              السبورة تظل نظيفة أثناء المقدمة، ثم تتجمع عليها كل أقسام الدرس ورسوماته في لوحة واحدة متصلة بدون مسح — أو اضغط «اعرض السبورة كاملة» للمراجعة السريعة!
            </Text>
          </View>
        ) : (
          <>
            {/* Lesson Header on Board */}
            <View style={[styles.lessonBanner, { borderBottomColor: palette.border }]}>
              <Text style={[styles.lessonMeta, { color: palette.accent }]}>
                {gradeName} • {subjectName}{unitTitle ? ` • ${unitTitle}` : ''}
              </Text>
              <Text style={[styles.lessonBigTitle, { color: palette.ink }]}>{lessonTitle}</Text>
            </View>

            {/* Opening Source Text Banner (Reading Passage OR Classical Two-Hemistich Poetry!) */}
            {openingText && (
              <View
                style={[
                  styles.openingCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: activeBeatKind === 'opening' ? palette.noteAccent : palette.accent,
                    borderWidth: activeBeatKind === 'opening' ? 2 : 1.5,
                  },
                ]}
              >
                <View style={[styles.openingHeader, { borderBottomColor: palette.border }]}>
                  <View style={[styles.openingIconWrap, { backgroundColor: palette.accentSoft }]}>
                    <BookIcon color={palette.accent} size={18} />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={[styles.openingEyebrow, { color: palette.accent }]}>
                      {openingText.kind === 'poetry'
                        ? 'أبيات النص الشعري — اقرأ الأبيات أولاً قبل الشرح'
                        : 'النص الأصلي للدرس — اقرأ القطعة أولاً قبل الشرح'}
                    </Text>
                    <Text style={[styles.openingTitle, { color: palette.ink }]}>
                      {openingText.title || lessonTitle}
                    </Text>
                  </View>
                </View>

                {openingText.kind === 'poetry' && Array.isArray(openingText.verses) ? (
                  <View style={[styles.poetryBox, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    {openingText.verses.map((v, vi) => (
                      <View
                        key={vi}
                        style={[
                          styles.verseRow,
                          vi > 0 && { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 12 },
                        ]}
                      >
                        <Text style={[styles.verseHalf, { color: palette.ink }]}>{v.first}</Text>
                        <Text style={[styles.verseHalf, { color: palette.ink }]}>{v.second}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <LiveStylusSentence
                    text={openingText.body || ''}
                    active={false}
                    progress={1}
                    isWhiteBoard={isWhite}
                    showAnnotations={showAnnotations}
                    onSelectTerm={onSelectTerm}
                  />
                )}
              </View>
            )}

            {/* All Unlocked Sections Appended Continuously (ZERO Erasing!) */}
            {visibleSegments.map((seg, sIdx) => {
              const stripeColor = palette.stripes[sIdx % palette.stripes.length];
              const isCurrentSection = !revealAll && sIdx === activeSegIdx;
              const pts = Array.isArray(seg.boardPoints) ? seg.boardPoints : [];
              const beats = Array.isArray(seg.beatExplanations) ? seg.beatExplanations : [];
              const shownPts = isCurrentSection
                ? pts.slice(0, Math.max(0, revealedCount))
                : pts;
              const diagProg = isCurrentSection
                ? activeBeatKind === 'diagram'
                  ? subProgress(beatProgress, 0.16, 0.96)
                  : 1
                : 1;
              const isStaticDiagram = !isCurrentSection || activeBeatKind !== 'diagram';

              return (
                <View
                  key={`sec-${sIdx}`}
                  onLayout={(e) => {
                    sectionYRef.current[sIdx] = e.nativeEvent.layout.y;
                  }}
                  style={[
                    styles.sectionBlock,
                    sIdx < visibleSegments.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: palette.border,
                      paddingBottom: 28,
                    },
                  ]}
                >
                  {/* Section Title Row */}
                  <View style={styles.sectionHeaderRow}>
                    <View style={[styles.sectionBadgeNum, { backgroundColor: stripeColor }]}>
                      <Text style={styles.sectionBadgeNumTxt}>{sIdx + 1}</Text>
                    </View>
                    <Text style={[styles.sectionTitleTxt, { color: palette.ink }]}>
                      {seg.boardTitle || seg.title}
                    </Text>
                  </View>

                  {/* Bespoke Scene Visual Diagram (Static snapshot for completed sections!) */}
                  <View style={styles.diagramWrap}>
                    <LiveChalkDiagram
                      subjectId={subjectId}
                      lessonTitle={seg.boardTitle || seg.title}
                      boardPoints={pts}
                      sceneVisual={seg.sceneVisual || null}
                      progress={diagProg}
                      isTalking={isCurrentSection && activeBeatKind === 'diagram' && isTalking}
                      height={270}
                      boardTheme={boardTheme}
                      isStatic={isStaticDiagram}
                    />
                  </View>

                  {/* Airy Chalkboard Lines (Synced 1-to-1 with Teacher Voice: Pen writes headline -> Clarification opens right as Sanad explains it!) */}
                  <View style={styles.linesHost}>
                    {shownPts.map((pt, pIdx) => {
                      const isLineActive = isCurrentSection && activeBeatKind === 'step' && pIdx === activeStepIndex;
                      const sanadNote = beats[pIdx] || '';
                      const isWritingLineNow = isLineActive && isTalking && beatProgress < beatWriteRatio;
                      const showNoteNow = showAnnotations && Boolean(sanadNote) && !isWritingLineNow;
                      return (
                        <TouchableOpacity
                          key={`pt-${sIdx}-${pIdx}`}
                          activeOpacity={0.86}
                          onPress={() => onSpeakLine && onSpeakLine(pt, pIdx, sIdx, sanadNote)}
                          style={[
                            styles.lineRow,
                            { borderRightColor: isLineActive ? palette.noteAccent : stripeColor },
                            isLineActive && {
                              backgroundColor: isWhite
                                ? 'rgba(109, 40, 217, 0.06)'
                                : 'rgba(167, 139, 250, 0.11)',
                            },
                          ]}
                        >
                          <LiveStylusSentence
                            text={pt}
                            active={isLineActive && isTalking}
                            progress={beatProgress}
                            writeRatio={beatWriteRatio}
                            isWhiteBoard={isWhite}
                            showAnnotations={showAnnotations}
                            onSelectTerm={onSelectTerm}
                          />

                          {/* Built-in Egyptian Arabic Teacher Clarification (Synced right after pen finishes writing!) */}
                          {showNoteNow ? (
                            <View
                              style={[
                                styles.sanadNoteCard,
                                {
                                  backgroundColor: palette.noteBg,
                                  borderColor: palette.noteBorder,
                                },
                              ]}
                            >
                              <CalloutCurvedArrow color={palette.noteAccent} />
                              <View style={{ flex: 1, gap: 4 }}>
                                <View style={styles.sanadNoteHeader}>
                                  <SparkBadgeIcon color={palette.noteAccent} size={15} />
                                  <Text style={[styles.sanadNoteLabel, { color: palette.noteAccent }]}>
                                    توضيح سَند ببساطة:
                                  </Text>
                                </View>
                                <Text style={[styles.sanadNoteBody, { color: palette.ink }]}>
                                  {formatFormulaText(sanadNote)}
                                </Text>
                              </View>
                            </View>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Live Mid-Lesson 5s Check inside active section */}
                  {isCurrentSection && liveInteraction ? (
                    <BoardLiveCheckCard
                      liveInteraction={liveInteraction}
                      tutorMode={tutorMode}
                      boardTheme={boardTheme}
                      onSelectOption={onSelectInteractionOption}
                      onConfirmFocused={onConfirmFocused}
                    />
                  ) : null}

                  {/* Top-Student Smart Insight Card */}
                  {(seg.smartInsight || seg.trapRight) && (!isCurrentSection || revealedCount >= pts.length) ? (
                    <BoardSmartInsightCard
                      segment={seg}
                      segIdx={sIdx}
                      lessonTitle={lessonTitle}
                      boardTheme={boardTheme}
                    />
                  ) : null}
                </View>
              );
            })}

            {/* Official Curriculum Arrow Map (Supabase) at the bottom of the board */}
            {arrowMap ? <LessonArrowMapCard arrowMap={arrowMap} theme={theme} /> : null}
          </>
        )}
      </ScrollView>

      {/* Floating Return-to-Active-Section Pill when user scrolls up to check an earlier part */}
      {showReturnPill && !isFreshBlank && !revealAll && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => jumpToSection(activeSegIdx)}
          style={styles.returnPill}
        >
          <Text style={styles.returnPillTxt}>↓ العودة لمكان الشرح الحالي</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rootWrap: {
    width: '100%',
    position: 'relative',
    gap: 10,
  },
  toolbar: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  toolbarRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  segmentedGroup: {
    flexDirection: 'row-reverse',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  segBtnActive: {
    backgroundColor: '#7C3AED',
  },
  segBtnTxt: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  toolChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  toolChipTxt: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  pdfBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    borderBottomWidth: 3,
    borderBottomColor: '#4C1D95',
  },
  pdfBtnTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  jumpRow: {
    flexDirection: 'row-reverse',
    gap: 6,
    paddingTop: 2,
  },
  jumpPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 230,
  },
  jumpPillTxt: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  narrationBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  narrationAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#5B21B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  narrationStatus: {
    fontSize: 12.5,
    fontWeight: '900',
    textAlign: 'right',
  },
  narrationTxt: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '700',
    textAlign: 'right',
  },
  boardShell: {
    borderRadius: 24,
    borderWidth: 1.5,
    minHeight: 420,
  },
  boardContent: {
    padding: 20,
    gap: 28,
  },
  emptyStage: {
    paddingVertical: 56,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 14,
  },
  emptyEmblemBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14.5,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 520,
  },
  lessonBanner: {
    borderBottomWidth: 1,
    paddingBottom: 16,
    alignItems: 'center',
    gap: 6,
  },
  lessonMeta: {
    fontSize: 13.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  lessonBigTitle: {
    fontSize: 23,
    fontWeight: '900',
    textAlign: 'center',
  },
  openingCard: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 18,
    gap: 14,
  },
  openingHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  openingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openingEyebrow: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  openingTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  poetryBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  verseRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 12,
  },
  verseHalf: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 220,
  },
  sectionBlock: {
    gap: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  sectionBadgeNum: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBadgeNumTxt: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  sectionTitleTxt: {
    flex: 1,
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'right',
  },
  diagramWrap: {
    width: '100%',
  },
  linesHost: {
    gap: 22,
  },
  lineRow: {
    borderRightWidth: 4,
    paddingRight: 16,
    paddingLeft: 10,
    paddingVertical: 8,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    gap: 12,
  },
  writingRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  chalkLineTxt: {
    fontSize: 18,
    lineHeight: 34,
    fontWeight: '800',
    textAlign: 'right',
  },
  sanadNoteCard: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sanadNoteHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  sanadNoteLabel: {
    fontSize: 14,
    fontWeight: '900',
  },
  sanadNoteBody: {
    fontSize: 15.5,
    lineHeight: 27,
    fontWeight: '700',
    textAlign: 'right',
  },
  returnPill: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 3,
    borderBottomColor: '#4C1D95',
  },
  returnPillTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
});
