import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { formatFormulaText } from '../../utils/formulaText';
import { extractDeckCards } from '../../utils/tutorPersonaAndDeck';

export { extractDeckCards };

export default function StackedFlashcardsDeck({
  segments = [],
  lessonTitle = '',
  isLtr = false,
}) {
  const cards = useMemo(() => extractDeckCards(segments, lessonTitle), [segments, lessonTitle]);
  const [expanded, setExpanded] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (cards.length === 0) return null;

  const current = cards[cardIdx % cards.length];
  const rowDir = Platform.OS === 'web' ? 'row' : isLtr ? 'row' : 'row-reverse';
  const textDir = isLtr ? 'left' : 'right';
  const webDirStyle = Platform.OS === 'web' ? { direction: isLtr ? 'ltr' : 'rtl' } : null;

  if (!expanded) {
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          setExpanded(true);
          setCardIdx(0);
          setFlipped(false);
        }}
        style={[styles.stackOuter, webDirStyle]}
      >
        <View style={[styles.backCard, styles.backCardMagenta]} />
        <View style={[styles.backCard, styles.backCardBlue]} />

        <View style={styles.frontCard}>
          <View style={[styles.frontRow, { flexDirection: rowDir }]}>
            <View style={[styles.countPill, { flexDirection: rowDir }]}>
              <Feather name="layers" size={13} color="#C4B5FD" />
              <Text style={styles.countTxt}>{cards.length} بطاقة علمية مركّزة</Text>
            </View>
            <Text style={styles.frontBadge}>تثبيت سريع للدرس</Text>
          </View>
          <Text style={[styles.frontTitle, { textAlign: textDir }]}>
            بطاقات المراجعة الذكية — {lessonTitle || 'الدرس الحالي'}
          </Text>
          <Text style={[styles.frontSub, { textAlign: textDir }]}>
            تضم المفردات الدقيقة، الإعراب، الصور البيانية، وأهم تفرقات الامتحان مع التعليل الكامل.
          </Text>
          <View style={[styles.pushBtn, { alignSelf: Platform.OS === 'web' ? 'flex-start' : 'flex-end', flexDirection: rowDir }]}>
            <Feather name="play" size={13} color="#1E1B4B" />
            <Text style={styles.pushBtnTxt}>ابدأ مراجعة البطاقات</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.viewerWrap, webDirStyle]}>
      <View style={[styles.viewerHeader, { flexDirection: rowDir }]}>
        <Text style={styles.viewerCounter}>
          بطاقة {cardIdx + 1} من {cards.length}
        </Text>
        <TouchableOpacity onPress={() => setExpanded(false)} style={[styles.closeBtn, { flexDirection: rowDir }]}>
          <Feather name="chevron-up" size={14} color="#CBD5E1" />
          <Text style={styles.closeBtnTxt}>طيّ البطاقات</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => setFlipped((f) => !f)}
        style={[
          styles.flipCard,
          { flexDirection: rowDir, borderColor: current.accent || '#8B5CF6' },
          flipped && styles.flipCardRevealed,
        ]}
      >
        <View style={[styles.accentStripe, { backgroundColor: current.accent || '#8B5CF6' }]} />
        <View style={{ flex: 1, gap: 10 }}>
          <View style={[styles.cardMetaRow, { flexDirection: rowDir }]}>
            <Text style={[styles.cardTag, { color: flipped ? '#34D399' : current.accent || '#A78BFA' }]}>
              {flipped ? '✓ الإجابة والتعليل النموذجي' : current.tag}
            </Text>
            <View style={[styles.flipBadge, { flexDirection: rowDir }]}>
              <Feather name="refresh-cw" size={12} color="#94A3B8" />
              <Text style={styles.tapHint}>{flipped ? 'عودة للسؤال' : 'اضغط لقلب البطاقة'}</Text>
            </View>
          </View>
          <Text style={[styles.cardBody, { textAlign: textDir }]}>
            {formatFormulaText(flipped ? current.back : current.front)}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={[styles.navRow, { flexDirection: rowDir }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            setFlipped(false);
            setCardIdx((p) => (p - 1 + cards.length) % cards.length);
          }}
          style={styles.navBtn}
        >
          <Text style={styles.navBtnTxt}>السابقة</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            setFlipped(false);
            setCardIdx((p) => (p + 1) % cards.length);
          }}
          style={[styles.navBtn, styles.navBtnPrimary]}
        >
          <Text style={[styles.navBtnTxt, { color: '#FFFFFF' }]}>البطاقة التالية</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stackOuter: {
    position: 'relative',
    width: '100%',
    marginTop: 12,
    marginBottom: 6,
    paddingTop: 10,
    paddingHorizontal: 4,
  },
  backCard: {
    position: 'absolute',
    top: 4,
    left: 14,
    right: 14,
    height: '86%',
    borderRadius: 20,
  },
  backCardMagenta: {
    backgroundColor: '#BE185D',
    opacity: 0.36,
    transform: [{ rotate: '-1.8deg' }],
  },
  backCardBlue: {
    backgroundColor: '#0284C7',
    opacity: 0.45,
    transform: [{ rotate: '1.5deg' }],
    top: 6,
  },
  frontCard: {
    backgroundColor: '#131B33',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(167, 139, 250, 0.45)',
    borderBottomWidth: 4,
    borderBottomColor: '#4C1D95',
    padding: 16,
    gap: 8,
  },
  frontRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  countPill: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.42)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EDE9FE',
  },
  frontBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#67E8F9',
  },
  frontTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  frontSub: {
    fontSize: 13,
    lineHeight: 21,
    color: '#CBD5E1',
  },
  pushBtn: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderBottomWidth: 3,
    borderBottomColor: '#CBD5E1',
    marginTop: 4,
  },
  pushBtnTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E1B4B',
  },
  viewerWrap: {
    width: '100%',
    marginTop: 12,
    gap: 10,
    backgroundColor: '#0B1020',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    padding: 15,
  },
  viewerHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewerCounter: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E2E8F0',
  },
  closeBtn: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  closeBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#CBD5E1',
  },
  flipCard: {
    gap: 12,
    minHeight: 144,
    backgroundColor: '#131B33',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'stretch',
  },
  flipCardRevealed: {
    backgroundColor: '#0E2428',
    borderColor: '#34D399',
  },
  accentStripe: {
    width: 5,
    borderRadius: 999,
  },
  cardMetaRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  cardTag: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  flipBadge: {
    alignItems: 'center',
    gap: 4,
  },
  tapHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  cardBody: {
    fontSize: 16,
    lineHeight: 27,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  navRow: {
    gap: 8,
  },
  navBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#131B33',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnPrimary: {
    backgroundColor: '#7C3AED',
    borderColor: '#A78BFA',
  },
  navBtnTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#E2E8F0',
  },
});
