import React from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet, Platform } from 'react-native';
import AppIcon from '../AppIcon';
import TutorMascot3D from '../TutorMascot3D';
import LiveChalkDiagram from './LiveChalkDiagram';
import LessonArrowMapCard from './LessonArrowMapCard';
import { formatFormulaText } from '../../utils/formulaText';
import { TYPE_SCALE } from '../../design/tokens';

/**
 * Full-Screen Cinema Chalkboard Modal (100vw x 100vh on Web):
 *  - Distraction-free dark slate chalkboard taking ~80% of screen
 *  - Live 1-line subtitle strip synced to speech
 *  - Progressive stroke-by-stroke chalk diagram + full comprehensive lesson notes
 *  - Compact AI Backpack Mascot reacting in the corner
 *  - Slim bottom control bar: Play/Pause, Prev/Next Segment, and "وقّف واسأل سَند 🎙️"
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
  beatProgress = 0,
  isPlaying = false,
  mascotState = 'idle',
  arrowMap = null,
  onTogglePlay,
  onPrevSegment,
  onNextSegment,
  onAskTutor,
  onClose,
}) {
  if (!visible || !segment) return null;

  const points = Array.isArray(segment.boardPoints) ? segment.boardPoints : [];
  const visiblePoints = isPlaying
    ? points.slice(0, Math.max(1, revealedCount))
    : points;
  const activeSubtitle =
    String(segment.speechText || '').split(/[.!؟\n]/).filter(Boolean)[0] ||
    segment.title ||
    '';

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
        {/* Slim Translucent Top Cinema Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <AppIcon name="close" size={16} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {lessonTitle} — {segment.title || `الفقرة ${segIdx + 1}`}
            </Text>
            <Text style={styles.topSub}>
              {isPlaying ? '● جاري الشرح الحيّ' : 'السبورة السينمائية'} • فقرة {segIdx + 1} من {totalSegments}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>سَند AI</Text>
          </View>
        </View>

        {/* Live 1-Line Synced Subtitle Banner */}
        <View style={styles.subtitleBar}>
          <Text style={styles.subtitleText} numberOfLines={2}>
            {formatFormulaText(activeSubtitle)}
          </Text>
        </View>

        {/* Center Full-Screen Chalkboard Area */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.boardScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Live Stroke-by-Stroke Chalk Drawing */}
          <View style={styles.diagramFrame}>
            <LiveChalkDiagram
              subjectId={subjectId}
              lessonTitle={lessonTitle}
              boardPoints={points}
              progress={isPlaying ? Math.max(0.25, beatProgress) : 1}
              isTalking={isPlaying}
            />
            {/* Compact Corner Reactive Mascot */}
            <View style={styles.cornerMascot}>
              <TutorMascot3D state={isPlaying ? 'talking' : mascotState} size={86} />
            </View>
          </View>

          {/* Key Formula Highlight if present */}
          {segment.keyFormula ? (
            <View style={styles.formulaBox}>
              <Text style={styles.formulaLabel}>القانون / القاعدة الأساسية</Text>
              <Text style={styles.formulaText}>{formatFormulaText(segment.keyFormula)}</Text>
            </View>
          ) : null}

          {/* Full Comprehensive Lesson Points (Complete Coverage!) */}
          <View style={styles.pointsCard}>
            {visiblePoints.map((pt, i) => (
              <View key={i} style={styles.pointRow}>
                <View style={styles.pointDot}>
                  <Text style={styles.pointDotText}>{i + 1}</Text>
                </View>
                <Text style={styles.pointText}>{formatFormulaText(pt)}</Text>
              </View>
            ))}
          </View>

          {segment.examTrap ? (
            <View style={styles.trapBox}>
              <Text style={styles.trapText}>⚠️ فخ الامتحان: {formatFormulaText(segment.examTrap)}</Text>
            </View>
          ) : null}

          {arrowMap ? <LessonArrowMapCard arrowMap={arrowMap} theme={theme} /> : null}
        </ScrollView>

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
            <Text style={styles.playBtnText}>{isPlaying ? '⏸ إيقاف الشرح' : '▶ ابدأ الشرح الحيّ'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onNextSegment}
            disabled={segIdx + 1 >= totalSegments}
            style={[styles.navBtn, segIdx + 1 >= totalSegments && { opacity: 0.4 }]}
          >
            <Text style={styles.navBtnText}>⏭ التالي</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onAskTutor} style={styles.askBtn}>
            <Text style={styles.askBtnText}>🎙️ وقّف واسأل سَند</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#11121F' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(17, 18, 31, 0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(167, 139, 250, 0.25)',
    gap: 10,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { color: '#F5F3FF', fontSize: TYPE_SCALE.bodySm, fontWeight: '900', textAlign: 'center' },
  topSub: { color: '#A78BFA', fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'center' },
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(109, 40, 217, 0.14)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(139, 92, 246, 0.2)',
    alignItems: 'center',
  },
  subtitleText: {
    color: '#FDE68A',
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 22,
  },
  boardScroll: {
    padding: 16,
    gap: 14,
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 28,
  },
  diagramFrame: {
    position: 'relative',
    backgroundColor: '#15172A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.3)',
    padding: 10,
    minHeight: 290,
    justifyContent: 'center',
  },
  cornerMascot: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    zIndex: 4,
  },
  formulaBox: {
    backgroundColor: 'rgba(124, 58, 237, 0.18)',
    borderWidth: 1.5,
    borderColor: '#8B5CF6',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  formulaLabel: { color: '#C4B5FD', fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  formulaText: { color: '#FFFFFF', fontSize: TYPE_SCALE.heading, fontWeight: '900', textAlign: 'center' },
  pointsCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.18)',
    padding: 14,
    gap: 10,
  },
  pointRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  pointDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pointDotText: { color: '#FFFFFF', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  pointText: { flex: 1, color: '#F5F3FF', fontSize: TYPE_SCALE.bodySm, fontWeight: '700', textAlign: 'right', lineHeight: 24 },
  trapBox: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 13,
    padding: 12,
  },
  trapText: { color: '#FDE68A', fontSize: TYPE_SCALE.secondary, fontWeight: '800', textAlign: 'right', lineHeight: 22 },
  bottomBar: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(17, 18, 31, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(167, 139, 250, 0.25)',
  },
  playBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  playBtnText: { color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  navBtn: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.25)',
  },
  navBtnText: { color: '#F5F3FF', fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  askBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 145, 178, 0.9)',
    borderWidth: 1,
    borderColor: '#67E8F9',
  },
  askBtnText: { color: '#FFFFFF', fontSize: TYPE_SCALE.caption, fontWeight: '900' },
});

export default React.memo(CinemaWhiteboardModal);
