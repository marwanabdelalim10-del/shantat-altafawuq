import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

function extractDeckCards(segments = [], lessonTitle = '') {
  const cards = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (!seg) continue;

    if (seg.checkpoint?.prompt && Array.isArray(seg.checkpoint.options)) {
      const answer = seg.checkpoint.options[seg.checkpoint.correctIndex] || '';
      if (answer) {
        cards.push({
          id: `cp-${i}`,
          tag: 'سؤال تثبيت سريع',
          front: seg.checkpoint.prompt,
          back: `${answer}${seg.checkpoint.feedbackRight ? `\n\n${seg.checkpoint.feedbackRight}` : ''}`,
          accent: '#38BDF8',
        });
      }
    }

    if (Array.isArray(seg.examKeywords)) {
      for (let k = 0; k < seg.examKeywords.length; k += 1) {
        const kw = seg.examKeywords[k];
        if (kw?.clue && kw?.action) {
          cards.push({
            id: `kw-${i}-${k}`,
            tag: 'مفتاح الحل الذكي',
            front: kw.clue,
            back: kw.action,
            accent: '#A78BFA',
          });
        }
      }
    }

    if (Array.isArray(seg.boardPoints)) {
      for (let p = 0; p < seg.boardPoints.length; p += 1) {
        const line = String(seg.boardPoints[p] || '').trim();
        const colonIdx = line.indexOf(':');
        if (colonIdx > 4 && colonIdx < line.length - 8 && cards.length < 16) {
          cards.push({
            id: `bp-${i}-${p}`,
            tag: seg.boardTitle || lessonTitle || 'قاعدة مهمة',
            front: `${line.slice(0, colonIdx).trim()}؟`,
            back: line.slice(colonIdx + 1).trim(),
            accent: '#34D399',
          });
        }
      }
    }

    if (seg.trapWrong && seg.trapRight && cards.length < 18) {
      cards.push({
        id: `trap-${i}`,
        tag: 'تفرقة في 10 ثواني',
        front: `انتبه من هذا الخطأ الشائع:\n${seg.trapWrong}`,
        back: `الصواب المضمون:\n${seg.trapRight}`,
        accent: '#F59E0B',
      });
    }
  }
  return cards.slice(0, 12);
}

export default function StackedFlashcardsDeck({ segments = [], lessonTitle = '' }) {
  const cards = useMemo(() => extractDeckCards(segments, lessonTitle), [segments, lessonTitle]);
  const [expanded, setExpanded] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (cards.length === 0) return null;

  const current = cards[cardIdx % cards.length];

  if (!expanded) {
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          setExpanded(true);
          setCardIdx(0);
          setFlipped(false);
        }}
        style={styles.stackOuter}
      >
        {/* 3D layered fanned deck cards behind */}
        <View style={[styles.backCard, styles.backCardMagenta]} />
        <View style={[styles.backCard, styles.backCardBlue]} />

        {/* Front tactile deck card */}
        <View style={styles.frontCard}>
          <View style={styles.frontRow}>
            <View style={styles.countPill}>
              <Text style={styles.countTxt}>{cards.length} بطاقة مراجعة</Text>
            </View>
            <Text style={styles.frontBadge}>مراجعة في دقيقتين</Text>
          </View>
          <Text style={styles.frontTitle}>بطاقات الفلاش — {lessonTitle || 'الدرس الحالي'}</Text>
          <Text style={styles.frontSub}>
            اضغط لفتح البطاقات القابلة للقلب وتثبيت المفردات والقواعد ومفاتيح الامتحان (0 استهلاك AI)
          </Text>
          <View style={styles.pushBtn}>
            <Text style={styles.pushBtnTxt}>افتح مجموعة البطاقات</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.viewerWrap}>
      <View style={styles.viewerHeader}>
        <TouchableOpacity onPress={() => setExpanded(false)} style={styles.closeBtn}>
          <Text style={styles.closeBtnTxt}>طيّ المجموعة</Text>
        </TouchableOpacity>
        <Text style={styles.viewerCounter}>
          بطاقة {cardIdx + 1} من {cards.length}
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => setFlipped((f) => !f)}
        style={[
          styles.flipCard,
          { borderColor: current.accent || '#8B5CF6' },
          flipped && styles.flipCardRevealed,
        ]}
      >
        <View style={[styles.accentStripe, { backgroundColor: current.accent || '#8B5CF6' }]} />
        <View style={{ flex: 1, gap: 10 }}>
          <View style={styles.cardMetaRow}>
            <Text style={[styles.cardTag, { color: current.accent || '#A78BFA' }]}>
              {flipped ? 'الإجابة النموذجية' : current.tag}
            </Text>
            <Text style={styles.tapHint}>{flipped ? 'اضغط للعودة للسؤال' : 'اضغط لقلب البطاقة'}</Text>
          </View>
          <Text style={styles.cardBody}>{flipped ? current.back : current.front}</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.navRow}>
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
          <Text style={[styles.navBtnTxt, { color: '#FFFFFF' }]}>التالية ←</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stackOuter: {
    position: 'relative',
    marginTop: 14,
    marginBottom: 8,
    paddingTop: 10,
    paddingHorizontal: 6,
  },
  backCard: {
    position: 'absolute',
    top: 4,
    left: 16,
    right: 16,
    height: '86%',
    borderRadius: 20,
  },
  backCardMagenta: {
    backgroundColor: '#BE185D',
    opacity: 0.42,
    transform: [{ rotate: '-2.2deg' }],
  },
  backCardBlue: {
    backgroundColor: '#0284C7',
    opacity: 0.52,
    transform: [{ rotate: '1.8deg' }],
    top: 6,
  },
  frontCard: {
    backgroundColor: '#1E1638',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(167, 139, 250, 0.5)',
    borderBottomWidth: 5,
    borderBottomColor: '#4C1D95',
    padding: 16,
    gap: 8,
  },
  frontRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  countPill: {
    backgroundColor: 'rgba(139, 92, 246, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.45)',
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
    color: '#FFFFFF',
    textAlign: 'right',
  },
  frontSub: {
    fontSize: 12.5,
    lineHeight: 20,
    color: '#CBD5E1',
    textAlign: 'right',
  },
  pushBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 4,
    borderBottomColor: '#CFCED9',
    marginTop: 4,
  },
  pushBtnTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E1B4B',
  },
  viewerWrap: {
    marginTop: 14,
    gap: 10,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 14,
  },
  viewerHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewerCounter: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E2E8F0',
  },
  closeBtn: {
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
    flexDirection: 'row-reverse',
    gap: 12,
    minHeight: 132,
    backgroundColor: '#13182E',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'stretch',
  },
  flipCardRevealed: {
    backgroundColor: '#0C2B27',
  },
  accentStripe: {
    width: 4,
    borderRadius: 4,
  },
  cardMetaRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  cardTag: {
    fontSize: 12,
    fontWeight: '900',
  },
  tapHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 26,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'right',
  },
  navRow: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
  navBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(255,255,255,0.18)',
  },
  navBtnPrimary: {
    backgroundColor: '#7C3AED',
    borderColor: '#A78BFA',
    borderBottomColor: '#4C1D95',
  },
  navBtnTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E2E8F0',
  },
});
