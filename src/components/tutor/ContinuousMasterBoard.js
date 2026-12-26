import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import LiveChalkDiagram from './LiveChalkDiagram';
import BespokeSceneVisualCard from './BespokeSceneVisualCard';
import { BoardLiveCheckCard, BoardSmartInsightCard } from './BoardLiveCheckCard';
import { formatFormulaText } from '../../utils/formulaText';
import { tokenizeGlossaryText, lookupGlossaryTerm } from '../../data/glossaryTerms';

// Exact Approved Prototype Color Harmony (Orange -> Sky Blue -> Lavender -> Emerald)
const STRIPE_COLORS_DARK = ['#FB923C', '#38BDF8', '#A78BFA', '#34D399'];
const STRIPE_COLORS_WHITE = ['#EA580C', '#0284C7', '#6D28D9', '#059669'];

const GLOSS_ACCENTS_DARK = ['#34D399', '#A78BFA', '#38BDF8', '#FB923C'];
const GLOSS_ACCENTS_WHITE = ['#059669', '#6D28D9', '#0284C7', '#EA580C'];

const TASHKEEL_STRIP_RE = /[\u064B-\u065F\u0670\u0640]/g;

function normalizeSpeechMatch(s = '') {
  return String(s || '')
    .replace(TASHKEEL_STRIP_RE, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[«»"()]/g, '')
    .trim();
}

/**
 * Determines writing & layout direction per subject:
 * - Foreign languages (English, French, German, Italian, Spanish) -> LTR (left-aligned)
 * - Arabic and all Arabic-medium curriculum subjects -> RTL (right-aligned)
 */
export function isLtrSubject(subjectId = '', subjectName = '') {
  const id = String(subjectId || '').toLowerCase().trim();
  const name = String(subjectName || '').toLowerCase().trim();
  if (
    ['english', 'french', 'german', 'italian', 'spanish', 'eng', 'fr', 'de', 'second_language'].includes(id)
  ) {
    return true;
  }
  return /(english|french|german|italian|spanish|إنجليز|انجليز|فرنس|ألمان|المان|إيطال|ايطال|إسبان|اسبان)/.test(name);
}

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
  'محلول حامضي',
  'محلول قاعدي',
  'محلول متعادل',
  'علاقة عكسية',
  'علاقة طردية',
  'التروبوسفير',
  'الستراتوسفير',
  'الأشعة تحت الحمراء',
  'تحمّض المحيطات',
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
      hlBg: 'rgba(254, 240, 138, 0.88)',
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
  const direct = lookupGlossaryTerm(word);
  if (direct) return direct;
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
  if (!full) return { runs: [], hasFloatingGloss: false, annotCount: 0 };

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
  let annotOrder = 0;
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
      const baseWord = match[1].trim();
      const glossMeaning = match[2].trim();
      runs.push({
        type: 'gloss',
        text: baseWord,
        matchWord: baseWord,
        glossText: `يعني: ${glossMeaning}`,
        pos: glossIdx % 2 === 0 ? 'top' : 'bottom',
        colorIdx: glossIdx,
        annotIdx: annotOrder,
        entry: findDirectGlossaryEntry(baseWord),
      });
      glossIdx += 1;
      annotOrder += 1;
      hasFloatingGloss = true;
    } else if (match[3]) {
      const word = match[3];
      runs.push({
        type: 'circle',
        text: word,
        matchWord: word,
        annotIdx: annotOrder,
        entry: findDirectGlossaryEntry(word),
      });
      annotOrder += 1;
    } else if (match[4]) {
      const inner = match[4];
      runs.push({
        type: 'highlight',
        text: `«${inner}»`,
        matchWord: inner,
        annotIdx: annotOrder,
        entry: findDirectGlossaryEntry(inner),
      });
      annotOrder += 1;
    }

    lastIdx = match.index + match[0].length;
    match = RICH_INLINE_REGEX.exec(body);
  }

  if (lastIdx < body.length) {
    pushPlainWithGlossary(body.slice(lastIdx));
  }

  return { runs, hasFloatingGloss, annotCount: annotOrder };
}

/**
 * Computes the exact animation progress (0 -> 1) of a live teacher annotation
 * (`highlight`, `circle`, or `gloss`) synchronized with when the teacher speaks that keyword!
 */
function computeAnnotationDrawProgress(run, annotCount, explainP, normSpokenNote) {
  if (explainP >= 0.99) return 1;
  if (explainP <= 0.01) return 0;

  const total = Math.max(1, annotCount);
  let triggerStart = (run.annotIdx / total) * 0.68 + 0.04;

  // Match exact word position inside the teacher's spoken explanation when present!
  if (normSpokenNote && normSpokenNote.length >= 16 && run.matchWord) {
    const needle = normalizeSpeechMatch(run.matchWord).split(/\s+/).slice(0, 2).join(' ');
    if (needle.length >= 3) {
      const pos = normSpokenNote.indexOf(needle);
      if (pos >= 0) {
        const ratioInNote = pos / Math.max(1, normSpokenNote.length);
        triggerStart = Math.min(0.76, Math.max(0.03, ratioInNote * 0.82));
      }
    }
  }

  return subProgress(explainP, triggerStart, Math.min(0.96, triggerStart + 0.18));
}

function CalloutCurvedArrow({ color = '#FB923C', isLtr = false }) {
  if (Platform.OS !== 'web') {
    return <Feather name={isLtr ? 'corner-down-right' : 'corner-down-left'} size={20} color={color} />;
  }
  return (
    <svg width="32" height="30" viewBox="0 0 36 34" fill="none" style={{ flexShrink: 0 }}>
      <g transform={isLtr ? 'translate(36,0) scale(-1,1)' : undefined}>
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
      </g>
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
      <circle cx="6.5" cy="29.5" r="5" fill="#38BDF8" fillOpacity="0.34" />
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

function BoardLegendRow({ palette, rowDir }) {
  if (Platform.OS !== 'web') return null;
  const items = [
    {
      label: 'تظليل حيّ مع الشرح',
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
    <View style={[styles.legendRow, { flexDirection: rowDir }]}>
      {items.map((item, idx) => (
        <View key={idx} style={[styles.legendChip, { flexDirection: rowDir }]}>
          {item.icon}
          <Text style={[styles.legendTxt, { color: palette.muted }]}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Renders a single board sentence with:
 * - Live speech-synced highlighter sweeps, hand-drawn red oval strokes, and floating gloss pop-ins
 * - Snug wavy underline on clickable glossary words (diacritic-aware!)
 * - Responsive mobile clamping so floating glosses never overflow narrow phone screens
 */
function RichAnnotatedLine({
  text,
  palette,
  leadColor,
  isLtr = false,
  isCompact = false,
  explainP = 1,
  spokenNote = '',
  onSelectTerm,
}) {
  const { runs, hasFloatingGloss, annotCount } = parseRichAnnotationTokens(text);
  const normSpoken = explainP < 0.99 ? normalizeSpeechMatch(spokenNote) : '';
  const textDir = isLtr ? 'left' : 'right';
  const dirAttr = isLtr ? 'ltr' : 'rtl';
  const baseFontPx = isCompact ? 16.5 : 18.5;
  const webWavyStyle = {
    textDecorationLine: 'underline',
    textDecorationStyle: 'wavy',
    textDecorationColor: palette.accent,
    textUnderlineOffset: 2,
  };

  if (Platform.OS === 'web') {
    return (
      <div
        dir={dirAttr}
        style={{
          width: '100%',
          direction: dirAttr,
          color: palette.ink,
          fontSize: baseFontPx,
          fontWeight: 700,
          lineHeight: hasFloatingGloss ? (isCompact ? '3.75' : '3.55') : '2.08',
          paddingTop: hasFloatingGloss ? 15 : 2,
          paddingBottom: hasFloatingGloss ? 15 : 2,
          textAlign: textDir,
          overflowWrap: 'break-word',
        }}
      >
        {runs.map((run, idx) => {
          if (run.type === 'lead') {
            return (
              <strong
                key={idx}
                style={{
                  fontWeight: 900,
                  color: leadColor || palette.accent,
                }}
              >
                {run.text}
              </strong>
            );
          }

          if (run.type === 'highlight') {
            const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
            const sweepPct = Math.round(annP * 100);
            const isActivelySweeping = annP > 0.04 && annP < 0.98;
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
                  backgroundImage: `linear-gradient(${palette.hlBg}, ${palette.hlBg})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: isLtr ? 'left center' : 'right center',
                  backgroundSize: `${sweepPct}% 100%`,
                  color: annP > 0.35 ? palette.hlText : palette.ink,
                  padding: '1px 6px',
                  borderRadius: 6,
                  fontWeight: 900,
                  boxShadow: isActivelySweeping ? `0 0 0 1.5px ${palette.amber}` : 'none',
                  cursor: run.entry ? 'pointer' : 'inherit',
                }}
              >
                {run.text}
              </span>
            );
          }

          if (run.type === 'circle') {
            const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
            const dashOffset = Math.round(260 * (1 - annP));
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
                {annP > 0.02 ? (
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
                      strokeDasharray="260"
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                ) : null}
              </span>
            );
          }

          if (run.type === 'gloss') {
            const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
            const gColor = palette.glossAccents[run.colorIdx % palette.glossAccents.length];
            const isTop = run.pos === 'top';
            const slidePx = Math.round((1 - annP) * (isTop ? 6 : -6));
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
                {annP > 0.03 ? (
                  <span
                    style={{
                      position: 'absolute',
                      left: '50%',
                      transform: `translateX(-50%) translateY(${slidePx}px) scale(${(0.92 + 0.08 * annP).toFixed(2)})`,
                      ...(isTop ? { bottom: 'calc(100% + 11px)' } : { top: 'calc(100% + 11px)' }),
                      zIndex: 5,
                      opacity: annP,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12.5,
                      lineHeight: '1.25',
                      fontWeight: 800,
                      padding: '2px 9px',
                      borderRadius: 999,
                      maxWidth: isCompact ? 185 : 280,
                      whiteSpace: isCompact ? 'normal' : 'nowrap',
                      textAlign: 'center',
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
                ) : null}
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
                    ...(annP > 0.1
                      ? {
                          textDecorationLine: 'underline',
                          textDecorationStyle: 'wavy',
                          textDecorationColor: gColor,
                          textDecorationThickness: '1.8px',
                          textUnderlineOffset: '2px',
                        }
                      : null),
                    fontWeight: 900,
                    cursor: run.entry ? 'pointer' : 'inherit',
                  }}
                >
                  «{run.text}»
                </span>
              </span>
            );
          }

          if (run.type === 'glossary') {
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

          return <span key={idx}>{run.text}</span>;
        })}
      </div>
    );
  }

  // Cross-platform Native (iOS / Android) styled rich text
  return (
    <Text style={[styles.chalkLineTxt, { color: palette.ink, textAlign: textDir, fontSize: baseFontPx }]}>
      {runs.map((run, idx) => {
        if (run.type === 'lead') {
          return (
            <Text key={idx} style={{ fontWeight: '900', color: leadColor || palette.accent }}>
              {run.text}
            </Text>
          );
        }
        if (run.type === 'highlight') {
          const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={
                annP > 0.25
                  ? { backgroundColor: palette.hlBg, color: palette.hlText, fontWeight: '900' }
                  : { fontWeight: '800' }
              }
            >
              {run.text}
            </Text>
          );
        }
        if (run.type === 'circle') {
          const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={annP > 0.25 ? { color: palette.red, fontWeight: '900' } : { fontWeight: '800' }}
            >
              {annP > 0.25 ? `(${run.text})` : run.text}
            </Text>
          );
        }
        if (run.type === 'gloss') {
          const annP = computeAnnotationDrawProgress(run, annotCount, explainP, normSpoken);
          const gColor = palette.glossAccents[run.colorIdx % palette.glossAccents.length];
          return (
            <Text
              key={idx}
              onPress={run.entry && onSelectTerm ? () => onSelectTerm(run.entry) : undefined}
              style={annP > 0.2 ? { color: gColor, fontWeight: '900' } : { fontWeight: '800' }}
            >
              {annP > 0.2 ? `«${run.text}» (${run.glossText})` : `«${run.text}»`}
            </Text>
          );
        }
        if (run.type === 'glossary') {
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

/**
 * Same-Line Inline Pen Writing + Speech-Synced Interactive Teacher Markup:
 * - Phase 1 (0 -> writeRatio): The pen writes inline ON THE EXACT SAME LINE right at the word tip!
 * - Phase 2 (writeRatio -> 1.0): As the teacher explains the sentence, highlighter sweeps,
 *   red oval circles, and floating glosses draw live one by one on the exact words being discussed!
 */
function LiveStylusSentence({
  text,
  active,
  progress = 1,
  writeRatio = 0.22,
  spokenNote = '',
  palette,
  leadColor,
  isLtr = false,
  isCompact = false,
  onSelectTerm,
}) {
  const full = formatFormulaText(String(text || '').trim());
  const effectiveRatio = Math.min(0.28, Math.max(0.15, Number(writeRatio) || 0.22));
  const writeP = active ? subProgress(progress, 0, effectiveRatio) : 1;
  const explainP = active ? subProgress(progress, effectiveRatio, 0.94) : 1;
  const textDir = isLtr ? 'left' : 'right';
  const dirAttr = isLtr ? 'ltr' : 'rtl';
  const baseFontPx = isCompact ? 16.5 : 18.5;

  if (active && writeP < 0.98) {
    const rawCut = Math.max(2, Math.min(full.length, Math.round(full.length * Math.max(0.08, writeP))));
    const nextSpace = full.indexOf(' ', rawCut);
    const cut = nextSpace > 0 && nextSpace - rawCut <= 4 ? nextSpace : rawCut;
    const partial = full.slice(0, cut);

    if (Platform.OS === 'web') {
      return (
        <div
          dir={dirAttr}
          style={{
            width: '100%',
            direction: dirAttr,
            color: palette.ink,
            fontSize: baseFontPx,
            fontWeight: 800,
            lineHeight: '2.08',
            textAlign: textDir,
          }}
        >
          <span>{partial}</span>
          <span
            style={{
              display: 'inline-flex',
              verticalAlign: 'middle',
              marginInlineStart: 5,
              transform: 'translateY(-2px)',
            }}
          >
            <SleekStylusPen size={24} />
          </span>
        </div>
      );
    }

    return (
      <Text style={[styles.chalkLineTxt, { color: palette.ink, textAlign: textDir, fontSize: baseFontPx }]}>
        {partial}{' '}
        <MaterialCommunityIcons name="fountain-pen-tip" size={20} color="#A78BFA" />
      </Text>
    );
  }

  return (
    <RichAnnotatedLine
      text={full}
      palette={palette}
      leadColor={leadColor}
      isLtr={isLtr}
      isCompact={isCompact}
      explainP={explainP}
      spokenNote={spokenNote}
      onSelectTerm={onSelectTerm}
    />
  );
}

/**
 * Continuous Full-Lesson Master Whiteboard (السبورة الشاملة المتصلة):
 * - Same-line inline stylus writing + live speech-synced highlighter, red ovals, and floating glosses
 * - Automatic smooth camera scrolling (up & down!) following the teacher's speech & pen
 * - Full multi-device responsive adaptation (mobile 360px -> tablet -> laptop -> wide monitor)
 * - Subject-aware RTL/LTR alignment + icon-first minimal toolbar + post-lesson PDF export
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
  isLessonPlaying = false,
  isPaused = false,
  isLessonCompleted = false,
  boardTheme = 'dark',
  onChangeBoardTheme,
  revealAll = false,
  onToggleRevealAll,
  onPlayOrResume,
  onPauseLesson,
  onSelectSegment,
  onRestartFromBeginning,
  onExportPdf,
  onSpeakLine,
  onSelectTerm,
  liveInteraction = null,
  onSelectInteractionOption,
  onConfirmFocused,
  maxHeight,
}) {
  const { width } = useWindowDimensions();
  const isCompact = width < 600;

  const scrollRef = useRef(null);
  const sectionYRef = useRef({});
  const activeDomNodeRef = useRef(null);
  const manualScrollUntilRef = useRef(0);
  const [showReturnPill, setShowReturnPill] = useState(false);

  const palette = getBoardPalette(boardTheme);
  const isWhite = palette.isWhite;
  const isLtr = isLtrSubject(subjectId, subjectName);

  // Direction-safe flexbox helpers (prevents double-reversal on `<html dir="rtl">` web!)
  const uiRowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';
  const contentRowDir = Platform.OS === 'web' ? 'row' : isLtr ? 'row' : 'row-reverse';
  const contentStartAlign = Platform.OS === 'web' ? 'flex-start' : isLtr ? 'flex-start' : 'flex-end';
  const contentTextAlign = isLtr ? 'left' : 'right';
  const contentWebDir = Platform.OS === 'web' ? { direction: isLtr ? 'ltr' : 'rtl' } : null;
  const uiWebDir = Platform.OS === 'web' ? { direction: 'rtl' } : null;

  const isFreshBlank =
    !revealAll &&
    activeSegIdx === 0 &&
    revealedCount === 0 &&
    (activeBeatKind === 'idle' || activeBeatKind === 'welcome');
  const maxVisibleSegIdx = revealAll ? segments.length - 1 : Math.max(0, activeSegIdx);
  const visibleSegments = isFreshBlank ? [] : segments.slice(0, maxVisibleSegIdx + 1);

  const bindActiveDom = (node) => {
    if (node) {
      activeDomNodeRef.current = node;
    }
  };

  // Detect manual user wheel / touch scroll on Web so auto-follow respects intentional reading
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const markManual = () => {
      if (!isTalking && !isLessonPlaying) return;
      const el = activeDomNodeRef.current;
      if (el && typeof el.getBoundingClientRect === 'function') {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const distFromCenter = Math.abs(rect.top + rect.height / 2 - vh / 2);
        if (distFromCenter > vh * 0.52) {
          manualScrollUntilRef.current = Date.now() + 7000;
          setShowReturnPill(true);
        } else {
          setShowReturnPill(false);
        }
      }
    };
    window.addEventListener('wheel', markManual, { passive: true });
    window.addEventListener('touchmove', markManual, { passive: true });
    return () => {
      window.removeEventListener('wheel', markManual);
      window.removeEventListener('touchmove', markManual);
    };
  }, [isTalking, isLessonPlaying]);

  const hasLiveInteraction = Boolean(liveInteraction);

  // Smooth Automatic Camera Tracking (Up & Down!) following the Teacher's Voice & Pen
  useEffect(() => {
    if (!isTalking && !isLessonPlaying) return undefined;
    if (Date.now() < manualScrollUntilRef.current) return undefined;

    const timer = setTimeout(() => {
      if (Platform.OS === 'web') {
        const el = activeDomNodeRef.current;
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          setShowReturnPill(false);
        }
      } else {
        const y = sectionYRef.current[activeSegIdx];
        if (typeof y === 'number' && scrollRef.current?.scrollTo) {
          const stepOffset = Math.max(0, activeStepIndex) * 110;
          scrollRef.current.scrollTo({ y: Math.max(0, y + stepOffset - 24), animated: true });
        }
      }
    }, 90);

    return () => clearTimeout(timer);
  }, [
    isTalking,
    isLessonPlaying,
    activeSegIdx,
    activeBeatKind,
    activeStepIndex,
    revealedCount,
    hasLiveInteraction,
  ]);

  const scrollBackToActiveNow = () => {
    manualScrollUntilRef.current = 0;
    setShowReturnPill(false);
    if (Platform.OS === 'web') {
      const el = activeDomNodeRef.current;
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        return;
      }
    }
    jumpToSection(activeSegIdx);
  };

  const jumpToSection = (idx) => {
    manualScrollUntilRef.current = 0;
    setShowReturnPill(false);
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
    contentWebDir,
    Platform.OS === 'web'
      ? {
          backgroundImage: isWhite
            ? 'radial-gradient(rgba(15, 23, 42, 0.14) 1.1px, transparent 1.1px)'
            : 'radial-gradient(rgba(148, 163, 184, 0.22) 1.1px, transparent 1.1px)',
          backgroundSize: '20px 20px',
        }
      : null,
  ];

  const lineAccentStyle = isLtr
    ? {
        borderLeftWidth: 4,
        borderRightWidth: 0,
        paddingLeft: isCompact ? 12 : 16,
        paddingRight: 8,
        borderTopRightRadius: 14,
        borderBottomRightRadius: 14,
      }
    : {
        borderRightWidth: 4,
        borderLeftWidth: 0,
        paddingRight: isCompact ? 12 : 16,
        paddingLeft: 8,
        borderTopLeftRadius: 14,
        borderBottomLeftRadius: 14,
      };

  return (
    <View style={styles.rootWrap}>
      {/* ULTRA-CLEAN MINIMAL ICON TOOLBAR (Transport Icons + Single Theme Icon + Single View Toggle + Post-Lesson PDF) */}
      <View style={[styles.toolbar, { backgroundColor: palette.surface, borderColor: palette.border }, uiWebDir]}>
        <View style={[styles.toolbarRow, { flexDirection: uiRowDir }]}>
          {/* Transport Icons Group: Play/Resume + Pause (Hold) + Restart */}
          <View style={[styles.iconGroup, { backgroundColor: palette.bg, borderColor: palette.border, flexDirection: uiRowDir }]}>
            {onPlayOrResume ? (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  manualScrollUntilRef.current = 0;
                  onPlayOrResume();
                }}
                disabled={isLessonPlaying}
                accessibilityLabel={isPaused ? 'استكمال الشرح' : 'بدء الشرح'}
                style={[
                  styles.iconCircleBtn,
                  {
                    backgroundColor: !isLessonPlaying ? '#7C3AED' : 'transparent',
                    opacity: isLessonPlaying ? 0.45 : 1,
                  },
                ]}
              >
                <Feather name="play" size={15} color={!isLessonPlaying ? '#FFFFFF' : palette.muted} />
              </TouchableOpacity>
            ) : null}

            {onPauseLesson ? (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={onPauseLesson}
                disabled={!isLessonPlaying}
                accessibilityLabel="إيقاف مؤقت"
                style={[
                  styles.iconCircleBtn,
                  {
                    backgroundColor: isLessonPlaying ? '#E11D48' : 'transparent',
                    opacity: isLessonPlaying ? 1 : 0.4,
                  },
                ]}
              >
                <Feather name="pause" size={15} color={isLessonPlaying ? '#FFFFFF' : palette.muted} />
              </TouchableOpacity>
            ) : null}

            {!isFreshBlank && onRestartFromBeginning ? (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  manualScrollUntilRef.current = 0;
                  onRestartFromBeginning();
                }}
                accessibilityLabel="إعادة من البداية"
                style={styles.iconCircleBtn}
              >
                <Feather name="rotate-ccw" size={14} color={palette.muted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Single Board Theme Icon Toggle (White <-> Dark Cinema) */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => onChangeBoardTheme && onChangeBoardTheme(isWhite ? 'dark' : 'white')}
            accessibilityLabel={isWhite ? 'التبديل للسبورة السينمائية' : 'التبديل للسبورة البيضاء'}
            style={[
              styles.singleThemeIconBtn,
              {
                backgroundColor: palette.bg,
                borderColor: palette.border,
              },
            ]}
          >
            <Feather
              name={isWhite ? 'moon' : 'sun'}
              size={16}
              color={isWhite ? '#6D28D9' : '#FBBF24'}
            />
          </TouchableOpacity>

          {/* Single Clean Full-Board View Button */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => onToggleRevealAll && onToggleRevealAll()}
            style={[
              styles.toolChip,
              {
                flexDirection: uiRowDir,
                backgroundColor: revealAll ? palette.accent : palette.bg,
                borderColor: revealAll ? palette.accent : palette.border,
              },
            ]}
          >
            <Feather name={revealAll ? 'minimize-2' : 'maximize-2'} size={13} color={revealAll ? '#FFFFFF' : palette.ink} />
            <Text style={[styles.toolChipTxt, { color: revealAll ? '#FFFFFF' : palette.ink }]}>
              {revealAll ? 'عرض تدريجي' : 'اعرض السبورة كاملة'}
            </Text>
          </TouchableOpacity>

          {/* Branded PDF Download — Appears ONLY after lesson finishes */}
          {isLessonCompleted && onExportPdf ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onExportPdf}
              style={[styles.pdfBtn, { flexDirection: uiRowDir }]}
            >
              <Feather name="download" size={13} color="#FFFFFF" />
              <Text style={styles.pdfBtnTxt}>تحميل السبورة PDF</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Quick Section Jump Bar */}
        {segments.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.jumpRow, { flexDirection: uiRowDir }]}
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
              flexDirection: uiRowDir,
              backgroundColor: palette.surface,
              borderColor: palette.accent,
            },
            uiWebDir,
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
                      ? `سَند يكتب ويخطّط النقطة ${(activeStepIndex || 0) + 1} الآن`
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
        contentContainerStyle={[
          styles.boardContent,
          isCompact && { padding: 14, gap: 22 },
          contentWebDir,
        ]}
      >
        {/* Fresh Blank Intro State (ZERO text before Start or during Spoken Welcome!) */}
        {isFreshBlank ? (
          <View style={[styles.emptyStage, isCompact && { paddingVertical: 36 }]}>
            <View style={[styles.emptyEmblemBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <ShantatMascotMiniEmblem size={42} />
            </View>
            <Text style={[styles.emptyTitle, isCompact && { fontSize: 17.5 }, { color: palette.ink }]}>
              {activeBeatKind === 'welcome'
                ? 'اسمع المقدمة أولاً... ثم يبدأ قلم سَند الكتابة!'
                : `سبورة «${lessonTitle}» الشاملة جاهزة تمامًا`}
            </Text>
            <Text style={[styles.emptySub, { color: palette.muted }]}>
              اضغط رمز التشغيل (▶) ليبدأ سَند بالكتابة على نفس السطر والتظليل والتحديد المتزامن مع صوته وتتحرك الصفحة معك تلقائيًا.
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
              <Text style={[styles.lessonBigTitle, isCompact && { fontSize: 20 }, { color: palette.ink }]}>
                {lessonTitle}
              </Text>
              <BoardLegendRow palette={palette} rowDir={uiRowDir} />
            </View>

            {/* Opening Source Text Banner (Reading Passage OR Classical Two-Hemistich Poetry!) */}
            {openingText && (
              <View
                ref={activeBeatKind === 'opening' ? bindActiveDom : undefined}
                style={[
                  styles.openingCard,
                  isCompact && { padding: 14 },
                  {
                    backgroundColor: palette.surface,
                    borderColor: activeBeatKind === 'opening' ? palette.noteAccent : palette.accent,
                    borderWidth: activeBeatKind === 'opening' ? 2 : 1.5,
                  },
                  contentWebDir,
                ]}
              >
                <View style={[styles.openingHeader, { flexDirection: contentRowDir, borderBottomColor: palette.border }]}>
                  <View style={[styles.openingIconWrap, { backgroundColor: palette.accentSoft }]}>
                    <Feather name="book-open" size={18} color={palette.accent} />
                  </View>
                  <View style={{ flex: 1, alignItems: contentStartAlign }}>
                    <Text style={[styles.openingEyebrow, { color: palette.accent, textAlign: contentTextAlign }]}>
                      {openingText.kind === 'poetry'
                        ? 'أبيات النص الشعري — اضغط أي كلمة لمعناها'
                        : 'بداية السبورة • النص الأصلي قبل الشرح'}
                    </Text>
                    <Text style={[styles.openingTitle, isCompact && { fontSize: 15.5 }, { color: palette.ink, textAlign: contentTextAlign }]}>
                      {openingText.title || lessonTitle}
                    </Text>
                  </View>
                </View>

                {openingText.kind === 'poetry' && Array.isArray(openingText.verses) ? (
                  <View style={[styles.poetryBox, isCompact && { padding: 12 }, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    {openingText.verses.map((v, vi) => (
                      <View
                        key={vi}
                        style={[
                          styles.verseRow,
                          { flexDirection: isCompact ? 'column' : contentRowDir },
                          vi > 0 && { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 12 },
                        ]}
                      >
                        <View style={{ flex: 1, minWidth: isCompact ? 0 : 200 }}>
                          <RichAnnotatedLine
                            text={v.first}
                            palette={palette}
                            leadColor={palette.accent}
                            isLtr={isLtr}
                            isCompact={isCompact}
                            explainP={1}
                            onSelectTerm={onSelectTerm}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: isCompact ? 0 : 200 }}>
                          <RichAnnotatedLine
                            text={v.second}
                            palette={palette}
                            leadColor={palette.accent}
                            isLtr={isLtr}
                            isCompact={isCompact}
                            explainP={1}
                            onSelectTerm={onSelectTerm}
                          />
                        </View>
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
                    isLtr={isLtr}
                    isCompact={isCompact}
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
                    contentWebDir,
                    sIdx < visibleSegments.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: palette.border,
                      paddingBottom: 26,
                    },
                  ]}
                >
                  {/* Section Title Row */}
                  <View style={[styles.sectionHeaderRow, { flexDirection: contentRowDir }]}>
                    <View style={[styles.sectionBadgeNum, { backgroundColor: stripeColor }]}>
                      <Text style={styles.sectionBadgeNumTxt}>{sIdx + 1}</Text>
                    </View>
                    <Text
                      style={[
                        styles.sectionTitleTxt,
                        isCompact && { fontSize: 17.5 },
                        { color: palette.ink, textAlign: contentTextAlign },
                      ]}
                    >
                      {seg.boardTitle || seg.title}
                    </Text>
                  </View>

                  {/* Crisp Vector Diagram Card for bespoke sceneVisuals, LiveChalkDiagram for interactive STEM canvases */}
                  <View
                    ref={isCurrentSection && activeBeatKind === 'diagram' ? bindActiveDom : undefined}
                    style={styles.diagramWrap}
                  >
                    {hasBespokeVectorCard ? (
                      <BespokeSceneVisualCard
                        sceneVisual={seg.sceneVisual}
                        boardTheme={boardTheme}
                        isLtr={isLtr}
                      />
                    ) : (
                      <LiveChalkDiagram
                        subjectId={subjectId}
                        lessonTitle={seg.boardTitle || seg.title}
                        boardPoints={pts}
                        sceneVisual={seg.sceneVisual || null}
                        progress={diagProg}
                        isTalking={isCurrentSection && activeBeatKind === 'diagram' && isTalking}
                        height={isCompact ? 235 : 270}
                        boardTheme={boardTheme}
                        isStatic={isStaticDiagram}
                      />
                    )}
                  </View>

                  {/* Airy Chalkboard Lines (Inline Same-Line Writing + Speech-Synced Interactive Markup!) */}
                  <View style={styles.linesHost}>
                    {shownPts.map((pt, pIdx) => {
                      const isLineActive =
                        isCurrentSection && activeBeatKind === 'step' && pIdx === activeStepIndex;
                      const sanadNote = beats[pIdx] || '';
                      const effectiveRatio = Math.min(0.28, Math.max(0.15, Number(beatWriteRatio) || 0.22));
                      const isWritingLineNow = isLineActive && isTalking && beatProgress < effectiveRatio;
                      const showNoteNow = Boolean(sanadNote) && !isWritingLineNow;
                      const activeBorderColor = isLineActive ? palette.accent : stripeColor;
                      return (
                        <View
                          key={`pt-${sIdx}-${pIdx}`}
                          ref={isLineActive ? bindActiveDom : undefined}
                        >
                          <TouchableOpacity
                            activeOpacity={0.86}
                            onPress={() => {
                              manualScrollUntilRef.current = 0;
                              if (onSpeakLine) onSpeakLine(pt, pIdx, sIdx, sanadNote);
                            }}
                            style={[
                              styles.lineRow,
                              lineAccentStyle,
                              isLtr
                                ? { borderLeftColor: activeBorderColor }
                                : { borderRightColor: activeBorderColor },
                              isLineActive && {
                                backgroundColor: isWhite
                                  ? 'rgba(109, 40, 217, 0.055)'
                                  : 'rgba(167, 139, 250, 0.11)',
                              },
                            ]}
                          >
                            <LiveStylusSentence
                              text={pt}
                              active={isLineActive && isTalking}
                              progress={beatProgress}
                              writeRatio={beatWriteRatio}
                              spokenNote={sanadNote}
                              palette={palette}
                              leadColor={stripeColor}
                              isLtr={isLtr}
                              isCompact={isCompact}
                              onSelectTerm={onSelectTerm}
                            />

                            {/* Warm Built-in Egyptian Arabic Clarification with Graceful Curved SVG Arrow */}
                            {showNoteNow ? (
                              <View
                                style={[
                                  styles.sanadNoteCard,
                                  isCompact && { paddingHorizontal: 11, paddingVertical: 10 },
                                  {
                                    flexDirection: contentRowDir,
                                    backgroundColor: palette.noteBg,
                                    borderColor: isLineActive ? palette.noteAccent : palette.noteBorder,
                                  },
                                ]}
                              >
                                <CalloutCurvedArrow color={palette.noteAccent} isLtr={isLtr} />
                                <View style={{ flex: 1, gap: 4 }}>
                                  <View style={[styles.sanadNoteHeader, { flexDirection: contentRowDir }]}>
                                    <MaterialCommunityIcons name="creation" size={15} color={palette.noteAccent} />
                                    <Text style={[styles.sanadNoteLabel, { color: palette.noteAccent, textAlign: contentTextAlign }]}>
                                      توضيح سَند ببساطة:
                                    </Text>
                                  </View>
                                  <Text
                                    style={[
                                      styles.sanadNoteBody,
                                      isCompact && { fontSize: 14.5, lineHeight: 24 },
                                      { color: palette.ink, textAlign: contentTextAlign },
                                    ]}
                                  >
                                    {formatFormulaText(sanadNote)}
                                  </Text>
                                </View>
                              </View>
                            ) : null}
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>

                  {/* Live Mid-Lesson 5s Check inside active section */}
                  {isCurrentSection && liveInteraction ? (
                    <View ref={activeBeatKind === 'interactive_check' ? bindActiveDom : undefined}>
                      <BoardLiveCheckCard
                        liveInteraction={liveInteraction}
                        tutorMode={tutorMode}
                        boardTheme={boardTheme}
                        isLtr={isLtr}
                        onSelectOption={onSelectInteractionOption}
                        onConfirmFocused={onConfirmFocused}
                      />
                    </View>
                  ) : null}

                  {/* Top-Student Smart Insight Card */}
                  {(seg.smartInsight || seg.trapRight) && (!isCurrentSection || revealedCount >= pts.length) ? (
                    <View ref={isCurrentSection && activeBeatKind === 'trap' ? bindActiveDom : undefined}>
                      <BoardSmartInsightCard
                        segment={seg}
                        segIdx={sIdx}
                        lessonTitle={lessonTitle}
                        boardTheme={boardTheme}
                        isLtr={isLtr}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}

            {/* Post-Lesson Branded PDF Export Card (ONLY visible after lesson finishes!) */}
            {isLessonCompleted && onExportPdf ? (
              <View
                style={[
                  styles.completionPdfCard,
                  {
                    flexDirection: uiRowDir,
                    backgroundColor: palette.surface,
                    borderColor: palette.accent,
                  },
                  uiWebDir,
                ]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.completionPdfTitle, { color: palette.ink }]}>
                    🎉 انتهت الحصة بنجاح!
                  </Text>
                  <Text style={[styles.completionPdfSub, { color: palette.muted }]}>
                    يمكنك الآن تحميل سبورة الدرس كاملة بملف PDF للمراجعة في أي وقت.
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onExportPdf}
                  style={[styles.pdfBtn, { flexDirection: uiRowDir, paddingHorizontal: 14, paddingVertical: 8 }]}
                >
                  <Feather name="download" size={14} color="#FFFFFF" />
                  <Text style={styles.pdfBtnTxt}>تحميل السبورة PDF</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Floating Return-to-Active-Section Pill (Works Up & Down!) */}
      {showReturnPill && !isFreshBlank && !revealAll && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={scrollBackToActiveNow}
          style={styles.returnPill}
        >
          <Text style={styles.returnPillTxt}>↕ العودة لمكان الشرح الحالي</Text>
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
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  iconGroup: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  iconCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleThemeIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  toolChipTxt: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  pdfBtn: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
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
    width: '100%',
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
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 4,
  },
  legendChip: {
    alignItems: 'center',
    gap: 5,
  },
  legendTxt: {
    fontSize: 13,
    fontWeight: '800',
  },
  openingCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 18,
    gap: 14,
  },
  openingHeader: {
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
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 12,
  },
  sectionBlock: {
    width: '100%',
    gap: 20,
  },
  sectionHeaderRow: {
    width: '100%',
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
  },
  diagramWrap: {
    width: '100%',
  },
  linesHost: {
    width: '100%',
    gap: 24,
  },
  lineRow: {
    width: '100%',
    paddingVertical: 8,
    gap: 14,
  },
  chalkLineTxt: {
    fontSize: 18,
    lineHeight: 34,
    fontWeight: '800',
  },
  sanadNoteCard: {
    width: '100%',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sanadNoteHeader: {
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
  },
  completionPdfCard: {
    width: '100%',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
  },
  completionPdfTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'right',
  },
  completionPdfSub: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
  },
  returnPill: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    bottom: 18,
    left: 18,
    zIndex: 40,
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderBottomWidth: 3,
    borderBottomColor: '#4C1D95',
  },
  returnPillTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
});
