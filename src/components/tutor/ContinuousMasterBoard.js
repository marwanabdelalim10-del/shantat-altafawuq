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
import BespokeSceneVisualCard from './BespokeSceneVisualCard';
import LessonArrowMapCard from './LessonArrowMapCard';
import { BoardLiveCheckCard, BoardSmartInsightCard } from './BoardLiveCheckCard';
import { formatFormulaText } from '../../utils/formulaText';
import { tokenizeGlossaryText } from '../../data/glossaryTerms';

// Exact Approved Prototype Color Harmony (Orange -> Sky Blue -> Lavender -> Emerald)
const STRIPE_COLORS_DARK = ['#FB923C', '#38BDF8', '#A78BFA', '#34D399'];
const STRIPE_COLORS_WHITE = ['#EA580C', '#0284C7', '#6D28D9', '#059669'];

const GLOSS_ACCENTS_DARK = ['#34D399', '#A78BFA', '#38BDF8', '#FB923C'];
const GLOSS_ACCENTS_WHITE = ['#059669', '#6D28D9', '#0284C7', '#EA580C'];

// High-value exam verdict keywords that receive a hand-drawn red oval circle
const RED_CIRCLE_TERMS = [
  'استعارة تصريحية',
  'استعارة مكنية',
  'تشبيه تمثيلي',
  'تشبيه بليغ',
  'تشبيه مجمل',
  'تشبيه مفصل',
  'كناية عن صفة',
  'كناية عن موصوف',
  'مجاز مرسل',
  'مصدرية ظرفية',
  'صلة الموصول',
  'صلة موصول',
  'في محل جر نعت',
  'تمييز منصوب',
  'حال منصوبة',
  'مفعول به ثانٍ',
  'مقال اجتماعي فلسفي',
  'تعليل لما قبلها',
  'نتيجة لما قبلها',
  'تعليل',
  'نتيجة',
  'تفصيل',
  'استدراك',
  'الزهوِ',
  'الزهو',
];

const RED_CIRCLE_ALT = RED_CIRCLE_TERMS.map((t) =>
  t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
).join('|');

// Single-pass rich tokenizer for teacher board markup:
//  1) Gloss pair: «word» أي short_meaning
//  2) Exam verdict term -> hand-drawn red oval circle
//  3) Quoted key phrase -> warm yellow highlighter sweep
const RICH_INLINE_REGEX = new RegExp(
  `«([^»]{2,36})»\\s+أي\\s+([^•،.؛\\n()]{2,36})|(${RED_CIRCLE_ALT})|«([^»]{2,68})»`,
  'g'
);

function getBoardPalette(boardTheme = 'dark') {
  if (boardTheme === 'white') {
    return {
      isWhite: true,
      bg: '#FFFFFF',
      surface: '#F8FAFC',
      border: '#CBD5E1',
      ink: '#0F172A',
      muted: '#475569',
      accent: '#6D28D9',
      accentSoft: '#EDE9FE',
      orange: '#EA580C',
      blue: '#0284C7',
      green: '#059669',
      amber: '#D97706',
      red: '#E11D48',
      hlBg: 'rgba(254, 240, 138, 0.85)',
      hlText: '#0F172A',
      noteBg: '#FFF7ED',
      noteBorder: '#FB923C',
      noteAccent: '#EA580C',
      glossBg: '#FFFFFF',
      stripes: STRIPE_COLORS_WHITE,
      glossAccents: GLOSS_ACCENTS_WHITE,
    };
  }
  return {
    isWhite: false,
    bg: '#0B1020',
    surface: '#131B33',
    border: 'rgba(148, 163, 184, 0.22)',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#A78BFA',
    accentSoft: 'rgba(167, 139, 250, 0.16)',
    orange: '#FB923C',
    blue: '#38BDF8',
    green: '#34D399',
    amber: '#FBBF24',
    red: '#FB7185',
    hlBg: 'rgba(250, 204, 21, 0.28)',
    hlText: '#FEF08A',
    noteBg: 'rgba(251, 146, 60, 0.12)',
    noteBorder: 'rgba(251, 146, 60, 0.55)',
    noteAccent: '#FB923C',
    glossBg: '#131B33',
    stripes: STRIPE_COLORS_DARK,
    glossAccents: GLOSS_ACCENTS_DARK,
  };
}

function subProgress(p, start, end) {
  if (p <= start) return 0;
  if (p >= end) return 1;
  return (p - start) / Math.max(0.001, end - start);
}

function findDirectGlossaryEntry(word) {
  const toks = tokenizeGlossaryText(String(word || ''));
  const hit = toks.find((t) => t.entry);
  return hit ? hit.entry : null;
}

/**
 * Parses a teacher board line into structured rich annotation runs
 * (bold lead heading, above/below glosses, red oval exam verdicts,
 * warm yellow highlighted phrases, and clickable wavy-underlined glossary terms).
 */
export function parseRichAnnotationTokens(rawText) {
  const full = formatFormulaText(String(rawText || '').trim());
  if (!full) return { runs: [], hasFloatingGloss: false };

  const runs = [];
  let body = full;

  // Detect concise bold lead title before first ":" (if quotes & parentheses before ":" are balanced)
  const colonIdx = full.indexOf(':');
  if (colonIdx > 1 && colonIdx <= 54) {
    const prefix = full.slice(0, colonIdx);
    const openQ = (prefix.match(/«/g) || []).length;
    const closeQ = (prefix.match(/»/g) || []).length;
    const openP = (prefix.match(/\(/g) || []).length;
    const closeP = (prefix.match(/\)/g) || []).length;
    if (openQ === closeQ && openP === closeP) {
      runs.push({ type: 'lead', text: full.slice(0, colonIdx + 1) });
      body = full.slice(colonIdx + 1);
    }
  }

  let lastIdx = 0;
  let glossIdx = 0;
  let hasFloatingGloss = false;

  const pushPlainWithGlossary = (chunk) => {
    if (!chunk) return;
    const gTokens = tokenizeGlossaryText(chunk);
    for (const gt of gTokens) {
      if (gt.entry) {
        runs.push({ type: 'glossary', text: gt.text, entry: gt.entry });
      } else {
        runs.push({ type: 'plain', text: gt.text });
      }
    }
  };

  RICH_INLINE_REGEX.lastIndex = 0;
  let match = RICH_INLINE_REGEX.exec(body);
  while (match !== null) {
    if (match.index > lastIdx) {
      pushPlainWithGlossary(body.slice(lastIdx, match.index));
    }

    if (match[1] && match[2]) {
      // «baseWord» أي clarifyingMeaning -> Floating above/below gloss (ZERO downward drop!)
      const baseWord = match[1].trim();
      const glossMeaning = match[2].trim();
      runs.push({
        type: 'gloss',
        text: baseWord,
        glossText: `يعني: ${glossMeaning}`,
        pos: glossIdx % 2 === 0 ? 'top' : 'bottom',
        colorIdx: glossIdx,
        entry: findDirectGlossaryEntry(baseWord),
      });
      glossIdx += 1;
      hasFloatingGloss = true;
    } else if (match[3]) {
      // Exam verdict keyword -> Hand-drawn red oval circle
      const word = match[3];
      runs.push({
        type: 'circle',
        text: word,
        entry: findDirectGlossaryEntry(word),
      });
    } else if (match[4]) {
      // Quoted key phrase -> Warm yellow marker highlighter sweep
      const inner = match[4];
      runs.push({
        type: 'highlight',
        text: `«${inner}»`,
        entry: findDirectGlossaryEntry(inner),
      });
    }

    lastIdx = match.index + match[0].length;
    match = RICH_INLINE_REGEX.exec(body);
  }

  if (lastIdx < body.length) {
    pushPlainWithGlossary(body.slice(lastIdx));
  }

  return { runs, hasFloatingGloss };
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
    <svg width="32" height="30" viewBox="0 0 36 34" fill="none" style={{ flexShrink: 0 }}>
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

function SleekStylusPen({ size = 26 }) {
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
      <circle cx="6.5" cy="29.5" r="5" fill="#38BDF8" fillOpacity="0.32" />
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

function BoardLegendRow({ palette }) {
  if (Platform.OS !== 'web') return null;
  const items = [
    {
      label: 'تظليل للمفتاح',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={palette.amber} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 11-6 6v3h9l3-3" />
          <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
        </svg>
      ),
    },
    {
      label: 'دائرة لموضع الامتحان',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={palette.red} strokeWidth="2.3">
          <ellipse cx="12" cy="12" rx="9" ry="6.5" />
        </svg>
      ),
    },
    {
      label: 'توضيح فوق/أسفل الكلمة',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={palette.green} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      ),
    },
    {
      label: 'اضغط أي كلمة لمعناها',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={palette.accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      ),
    },
  ];
  return (
    <View style={styles.legendRow}>
      {items.map((item, idx) => (
        <View key={idx} style={styles.legendChip}>
          {item.icon}
          <Text style={[styles.legendTxt, { color: palette.muted }]}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Renders a single board sentence with exact prototype visual fidelity:
 * - Bold colored lead title before ":"
 * - Warm yellow highlighter sweep on key quoted phrases
 * - Hand-drawn red SVG oval circle around exam verdict keywords
 * - Above/Below floating clarifying glosses (base word stays 100% locked on baseline!)
 * - Snug wavy underline on clickable glossary words (ZERO dotted lines)
 */
function RichAnnotatedLine({
  text,
  palette,
  leadColor,
  showAnnotations,
  onSelectTerm,
}) {
  const { runs, hasFloatingGloss } = parseRichAnnotationTokens(text);
  const webWavyStyle = {
    textDecorationLine: 'underline',
    textDecorationStyle: 'wavy',
    textDecorationColor: palette.accent,
    textUnderlineOffset: 2,
  };

  if (Platform.OS === 'web') {
    return (
      <div
        dir="rtl"
        style={{
          color: palette.ink,
          fontSize: 18,
          fontWeight: 700,
          lineHeight: showAnnotations && hasFloatingGloss ? '3.55' : '2.05',
          paddingTop: showAnnotations && hasFloatingGloss ? 14 : 2,
          paddingBottom: showAnnotations && hasFloatingGloss ? 14 : 2,
          textAlign: 'right',
        }}
      >
        {runs.map((run, idx) => {
          if (run.type === 'lead') {
            return (
              <strong
                key={idx}
                style={{
                  fontWeight: 900,
                  color: showAnnotations ? leadColor || palette.accent : palette.ink,
                }}
              >
                {run.text}
              </strong>
            );
          }

          if (run.type === 'highlight' && showAnnotations) {
            return (
              <span
                key={idx}
                onClick={
                  run.entry && onSelectTerm
                    ? (e) => {
                        e.stopPropagation();
                        onSelectTerm(run.entry);
                      }
                    : undefined
                }
                style={{
                  backgroundColor: palette.hlBg,
                  color: palette.hlText,
                  padding: '1px 6px',
                  borderRadius: 6,
                  fontWeight: 900,
                  cursor: run.entry ? 'pointer' : 'inherit',
                }}
              >
                {run.text}
              </span>
            );
          }

          if (run.type === 'circle' && showAnnotations) {
            return (
              <span
                key={idx}
                onClick={
                  run.entry && onSelectTerm
                    ? (e) => {
                        e.stopPropagation();
                        onSelectTerm(run.entry);
                      }
                    : undefined
                }
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  padding: '0 8px',
                  margin: '0 2px',
                  fontWeight: 900,
                  color: palette.ink,
                  cursor: run.entry ? 'pointer' : 'inherit',
                }}
              >
                {run.text}
                <svg
                  viewBox="0 0 120 38"
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    inset: '-4px -5px',
                    width: 'calc(100% + 10px)',
                    height: 'calc(100% + 8px)',
                    pointerEvents: 'none',
                    overflow: 'visible',
                  }}
                >
                  <path
                    d="M 10,20 C 12,4 108,3 114,19 C 117,33 14,36 7,21 C 5,14 19,8 35,7"
                    fill="none"
                    stroke={palette.red}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            );
          }

          if (run.type === 'gloss' && showAnnotations) {
            const gColor = palette.glossAccents[run.colorIdx % palette.glossAccents.length];
            const isTop = run.pos === 'top';
            return (
              <span
                key={idx}
                style={{
                  position: 'relative',
                  display: 'inline',
                  padding: '0 3px',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    ...(isTop ? { bottom: 'calc(100% + 11px)' } : { top: 'calc(100% + 11px)' }),
                    zIndex: 5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontSize: 12.5,
                    lineHeight: '1.25',
                    fontWeight: 800,
                    padding: '2px 9px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                    border: `1.5px dashed ${gColor}`,
                    color: gColor,
                    backgroundColor: palette.glossBg,
                    pointerEvents: 'none',
                  }}
                >
                  {run.glossText}
                  <svg
                    viewBox="0 0 24 16"
                    fill="none"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      ...(isTop ? { top: '100%' } : { bottom: '100%' }),
                      width: 24,
                      height: 15,
                      pointerEvents: 'none',
                      overflow: 'visible',
                    }}
                  >
                    {isTop ? (
                      <path
                        d="M14 1 C14 7, 11 10, 12 14 M8.5 10.5 L12 14.5 L15.5 10.5"
                        stroke={gColor}
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d="M10 15 C10 9, 13 6, 12 2 M8.5 5.5 L12 1.5 L15.5 5.5"
                        stroke={gColor}
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>
                </span>
                <span
                  onClick={
                    run.entry && onSelectTerm
                      ? (e) => {
                          e.stopPropagation();
                          onSelectTerm(run.entry);
                        }
                      : undefined
                  }
                  style={{
                    textDecorationLine: 'underline',
                    textDecorationStyle: 'wavy',
                    textDecorationColor: gColor,
                    textDecorationThickness: '1.8px',
                    textUnderlineOffset: '2px',
                    fontWeight: 900,
                    cursor: run.entry ? 'pointer' : 'inherit',
                  }}
                >
                  «{run.text}»
                </span>
              </span>
            );
          }

          if (run.type === 'glossary' && showAnnotations) {
            return (
              <span
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectTerm) onSelectTerm(run.entry);
                }}
                title="اضغط لمعرفة المعنى"
                style={{
                  color: palette.accent,
                  fontWeight: 900,
                  cursor: 'pointer',
                  ...webWavyStyle,
                }}
              >
                {run.text}
              </span>
            );
          }

          if (run.type === 'gloss' && !showAnnotations) {
            return (
              <span key={idx}>
                «{run.text}» ({run.glossText})
              </span>
            );
          }

          return <span key={idx}>{run.text}</span>;
        })}
      </div>
    );
  }

  // Cross-platform Native (iOS / Android) styled rich text
  return (
    <Text style={[styles.chalkLineTxt, { color: palette.ink }]}>
      {runs.map((run, idx) => {
        if (run.type === 'lead') {
          return (
            <Text key={idx} style={{ fontWeight: '900', color: showAnnotations ? leadColor || palette.accent : palette.ink }}>
              {run.text}
            </Text>
          );
        }
        if (run.type === 'highlight' && showAnnotations) {
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={{ backgroundColor: palette.hlBg, color: palette.hlText, fontWeight: '900' }}
            >
              {run.text}
            </Text>
          );
        }
        if (run.type === 'circle' && showAnnotations) {
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={{ color: palette.red, fontWeight: '900' }}
            >
              ({run.text})
            </Text>
          );
        }
        if (run.type === 'gloss') {
          const gColor = palette.glossAccents[run.colorIdx % palette.glossAccents.length];
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={showAnnotations ? { color: gColor, fontWeight: '900' } : undefined}
            >
              «{run.text}» ({run.glossText})
            </Text>
          );
        }
        if (run.type === 'glossary' && showAnnotations) {
          return (
            <Text
              key={idx}
              onPress={() => onSelectTerm && onSelectTerm(run.entry)}
              style={{ color: palette.accent, fontWeight: '900', textDecorationLine: 'underline' }}
            >
              {run.text}
            </Text>
          );
        }
        return <Text key={idx}>{run.text}</Text>;
      })}
    </Text>
  );
}

function LiveStylusSentence({
  text,
  active,
  progress = 1,
  writeRatio = 0.22,
  palette,
  leadColor,
  showAnnotations,
  onSelectTerm,
}) {
  const full = formatFormulaText(String(text || '').trim());
  const effectiveRatio = Math.min(0.26, Math.max(0.14, Number(writeRatio) || 0.22));
  const writeP = active ? subProgress(progress, 0, effectiveRatio) : 1;

  if (active && writeP < 0.98) {
    const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.08, writeP))));
    const nextSpace = full.indexOf(' ', rawCut);
    const cut = nextSpace > 0 && nextSpace - rawCut <= 4 ? nextSpace : rawCut;
    return (
      <View style={styles.writingRow}>
        <Text style={[styles.chalkLineTxt, { color: palette.ink, flexShrink: 1 }]}>
          {full.slice(0, cut)}
        </Text>
        <View style={{ marginRight: 4, marginTop: 2 }}>
          <SleekStylusPen size={26} />
        </View>
      </View>
    );
  }

  return (
    <RichAnnotatedLine
      text={full}
      palette={palette}
      leadColor={leadColor}
      showAnnotations={showAnnotations}
      onSelectTerm={onSelectTerm}
    />
  );
}

/**
 * Continuous Full-Lesson Master Whiteboard (السبورة الشاملة المتصلة):
 * - Matches the exact visual richness, color harmony, yellow highlights, hand-drawn red ovals,
 *   above/below zero-shift clarifying glosses, and crisp vector diagrams of the approved prototype
 * - Displays Opening Source Text (Reading Passage or Classical Two-Hemistich Poetry) at top
 * - Appends lesson sections progressively WITHOUT erasing earlier sections
 * - Supports 1-tap Dark Cinema vs Crisp White Whiteboard switching
 * - Supports 1-tap Teacher Annotations toggle + Reveal All + Quick Jump + Branded PDF export
 * - Built-in Egyptian Arabic clarification (توضيح سَند ببساطة) with graceful curved SVG arrow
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

  const palette = getBoardPalette(boardTheme);
  const isWhite = palette.isWhite;

  const isFreshBlank =
    !revealAll &&
    activeSegIdx === 0 &&
    revealedCount === 0 &&
    (activeBeatKind === 'idle' || activeBeatKind === 'welcome');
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
            ? 'radial-gradient(rgba(15, 23, 42, 0.14) 1.1px, transparent 1.1px)'
            : 'radial-gradient(rgba(148, 163, 184, 0.22) 1.1px, transparent 1.1px)',
          backgroundSize: '20px 20px',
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
              السبورة تظل نظيفة أثناء المقدمة، ثم تتجمع عليها كل أقسام الدرس ورسوماته والتظليل والدوائر والتوضيحات في لوحة واحدة متصلة — أو اضغط «اعرض السبورة كاملة» للمراجعة السريعة!
            </Text>
          </View>
        ) : (
          <>
            {/* Lesson Header + Teacher Visual Markup Legend */}
            <View style={[styles.lessonBanner, { borderBottomColor: palette.border }]}>
              <Text style={[styles.lessonMeta, { color: palette.accent }]}>
                {gradeName} • {subjectName}
                {unitTitle ? ` • ${unitTitle}` : ''}
              </Text>
              <Text style={[styles.lessonBigTitle, { color: palette.ink }]}>{lessonTitle}</Text>
              <BoardLegendRow palette={palette} />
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
                        : 'بداية السبورة • النص الأصلي قبل الشرح'}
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
                    palette={palette}
                    leadColor={palette.accent}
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
              const shownPts = isCurrentSection ? pts.slice(0, Math.max(0, revealedCount)) : pts;
              const diagProg = isCurrentSection
                ? activeBeatKind === 'diagram'
                  ? subProgress(beatProgress, 0.16, 0.96)
                  : 1
                : 1;
              const isStaticDiagram = !isCurrentSection || activeBeatKind !== 'diagram';
              const hasBespokeVectorCard = Boolean(seg.sceneVisual && seg.sceneVisual.type);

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

                  {/* Crisp Vector Diagram Card for bespoke sceneVisuals, LiveChalkDiagram for interactive STEM canvases */}
                  <View style={styles.diagramWrap}>
                    {hasBespokeVectorCard ? (
                      <BespokeSceneVisualCard
                        sceneVisual={seg.sceneVisual}
                        boardTheme={boardTheme}
                      />
                    ) : (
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
                    )}
                  </View>

                  {/* Airy Chalkboard Lines with Prototype Highlights, Red Ovals, Floating Glosses & Curved Arrow Notes */}
                  <View style={styles.linesHost}>
                    {shownPts.map((pt, pIdx) => {
                      const isLineActive =
                        isCurrentSection && activeBeatKind === 'step' && pIdx === activeStepIndex;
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
                            { borderRightColor: isLineActive ? palette.accent : stripeColor },
                            isLineActive && {
                              backgroundColor: isWhite
                                ? 'rgba(109, 40, 217, 0.05)'
                                : 'rgba(167, 139, 250, 0.10)',
                            },
                          ]}
                        >
                          <LiveStylusSentence
                            text={pt}
                            active={isLineActive && isTalking}
                            progress={beatProgress}
                            writeRatio={beatWriteRatio}
                            palette={palette}
                            leadColor={stripeColor}
                            showAnnotations={showAnnotations}
                            onSelectTerm={onSelectTerm}
                          />

                          {/* Warm Built-in Egyptian Arabic Clarification with Graceful Curved SVG Arrow */}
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
    padding: 22,
    gap: 30,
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
    paddingBottom: 18,
    alignItems: 'center',
    gap: 8,
  },
  lessonMeta: {
    fontSize: 13.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  lessonBigTitle: {
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  legendRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 4,
  },
  legendChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  legendTxt: {
    fontSize: 13,
    fontWeight: '800',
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
    gap: 20,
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
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'right',
  },
  diagramWrap: {
    width: '100%',
  },
  linesHost: {
    gap: 24,
  },
  lineRow: {
    borderRightWidth: 4,
    paddingRight: 16,
    paddingLeft: 10,
    paddingVertical: 8,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    gap: 14,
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
    borderWidth: 1.2,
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
