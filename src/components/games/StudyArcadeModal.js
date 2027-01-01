import React, { useState } from 'react';
import { Modal, View, Text, Image, TouchableOpacity, ScrollView, StyleSheet, Platform } from 'react-native';
import AppIcon from '../AppIcon';
import { computeArcadeReward } from '../../services/studyGamesEngine';
import { formatFormulaText } from '../../utils/formulaText';
import FlipShiftGameView from './FlipShiftGameView';
import FourGatesGameView from './FourGatesGameView';
import TurboLanesGameView from './TurboLanesGameView';
import GlassBridgeGameView from './GlassBridgeGameView';

const MASCOT_IMG = require('../../../assets/mascot-3d.png');

function StudyArcadeModal({
  theme,
  visible,
  gameId = 'flipshift',
  subjectName = '',
  items = [],
  onRewardXp,
  onClose,
}) {
  const [summary, setSummary] = useState(null);
  const [runSeed, setRunSeed] = useState(0);

  const isFlip = gameId === 'flipshift';
  const isTurbo = gameId === 'turbolanes';
  const isBridge = gameId === 'glassbridge';
  const title = isTurbo
    ? 'سباق الطريق السريع 🏎️'
    : isBridge
      ? 'جسر الزجاج 🧱'
      : isFlip
        ? 'صح ولا تريكة؟ (FlipShift)'
        : 'سباق الـ 4 بوابات';

  const handleClose = () => {
    setSummary(null);
    if (onClose) onClose();
  };

  const handleFinish = (stats) => {
    const reward = computeArcadeReward(stats);
    setSummary({ ...stats, ...reward });
    if (onRewardXp && reward.earnedXp > 0) {
      onRewardXp(reward.earnedXp);
    }
  };

  const handleReplay = () => {
    setSummary(null);
    setRunSeed((s) => s + 1);
  };

  const isFullscreenArcade = !summary && items.length > 0 && (isTurbo || isBridge);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View
        style={[
          styles.root,
          { backgroundColor: isFullscreenArcade ? '#090714' : theme.bg },
          Platform.OS === 'web' && isFullscreenArcade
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
        <View
          style={[
            styles.header,
            isFullscreenArcade
              ? {
                  backgroundColor: 'rgba(13, 11, 26, 0.92)',
                  borderBottomColor: 'rgba(139, 92, 246, 0.35)',
                  paddingVertical: 9,
                }
              : { backgroundColor: theme.card, borderBottomColor: theme.border },
          ]}
        >
          <TouchableOpacity
            onPress={handleClose}
            style={[
              styles.closeBtn,
              isFullscreenArcade
                ? { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(196,181,253,0.35)' }
                : { backgroundColor: theme.cardSoft, borderColor: theme.border },
            ]}
          >
            <AppIcon name="close" size={16} color={isFullscreenArcade ? '#FFFFFF' : theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.title, { color: isFullscreenArcade ? '#F5F3FF' : theme.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[styles.sub, { color: isFullscreenArcade ? '#C4B5FD' : theme.muted }]} numberOfLines={1}>
              {subjectName} • وضع الشاشة الكاملة
            </Text>
          </View>
        </View>

        {isFullscreenArcade ? (
          <View
            style={[
              { flex: 1, width: '100%' },
              Platform.OS === 'web' ? { height: 'calc(100vh - 52px)', minHeight: 'calc(100vh - 52px)' } : null,
            ]}
          >
            {isTurbo ? (
              <TurboLanesGameView key={`turbo_${runSeed}`} theme={theme} rounds={items} onFinish={handleFinish} />
            ) : (
              <GlassBridgeGameView key={`bridge_${runSeed}`} theme={theme} cards={items} onFinish={handleFinish} />
            )}
          </View>
        ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {summary ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Image source={MASCOT_IMG} style={styles.resultMascot} resizeMode="contain" />
              <Text style={[styles.badgeText, { color: theme.primary }]}>{summary.badge}</Text>
              <Text style={[styles.scoreBig, { color: theme.text }]}>
                {summary.correct} / {summary.total} ({summary.accuracy}%)
              </Text>
              <View style={[styles.xpPill, { backgroundColor: theme.successSoft, borderColor: '#10B981' }]}>
                <Text style={styles.xpPillText}>+{summary.earnedXp} XP • أعلى سلسلة x{summary.maxStreak}</Text>
              </View>

              {Array.isArray(summary.missed) && summary.missed.length > 0 && (
                <View style={[styles.missedBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                  <Text style={[styles.missedHeading, { color: theme.rose || '#BE123C' }]}>
                    أهم نقط للمراجعة السريعة ({summary.missed.length})
                  </Text>
                  {summary.missed.slice(0, 4).map((m, i) => (
                    <View key={i} style={{ gap: 2 }}>
                      <Text style={[styles.missedQ, { color: theme.text }]}>• {formatFormulaText(m.statement)}</Text>
                      <Text style={[styles.missedAns, { color: '#047857' }]}>الصح: {formatFormulaText(m.correctAnswer)}</Text>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity activeOpacity={0.85} onPress={handleReplay} style={[styles.primaryBtn, { backgroundColor: theme.brand || '#7C3AED' }]}>
                <Text style={styles.primaryBtnText}>العب تاني 🔄</Text>
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={0.85} onPress={handleClose} style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>العودة للتحدّي والترتيب</Text>
              </TouchableOpacity>
            </View>
          ) : items.length === 0 ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.emptyText, { color: theme.muted }]}>
                جاري تجهيز أسئلة {subjectName}... أغلق وحاول بعد لحظات.
              </Text>
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {isTurbo ? (
                <TurboLanesGameView key={`turbo_${runSeed}`} theme={theme} rounds={items} onFinish={handleFinish} />
              ) : isBridge ? (
                <GlassBridgeGameView key={`bridge_${runSeed}`} theme={theme} cards={items} onFinish={handleFinish} />
              ) : isFlip ? (
                <FlipShiftGameView key={`flip_${runSeed}`} theme={theme} cards={items} onFinish={handleFinish} />
              ) : (
                <FourGatesGameView key={`gates_${runSeed}`} theme={theme} rounds={items} onFinish={handleFinish} />
              )}
            </View>
          )}
        </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  closeBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  sub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  scroll: { padding: 16, paddingBottom: 32, maxWidth: 620, width: '100%', alignSelf: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  resultMascot: { width: 96, height: 96, alignSelf: 'center' },
  badgeText: { fontSize: 20, fontWeight: '900', textAlign: 'center' },
  scoreBig: { fontSize: 26, fontWeight: '900', textAlign: 'center' },
  xpPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 14, alignSelf: 'center' },
  xpPillText: { fontSize: 13, fontWeight: '900', color: '#047857' },
  missedBox: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 8 },
  missedHeading: { fontSize: 13, fontWeight: '900', textAlign: 'right' },
  missedQ: { fontSize: 12, fontWeight: '800', textAlign: 'right', lineHeight: 19 },
  missedAns: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  primaryBtn: { borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  primaryBtnText: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  secondaryBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { fontSize: 13, fontWeight: '800' },
  emptyText: { fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 20 },
});

export default React.memo(StudyArcadeModal);
