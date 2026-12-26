import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import AppIcon from '../AppIcon';
import { TYPE_SCALE } from '../../design/tokens';
import { formatFormulaText } from '../../utils/formulaText';

function LessonArrowMapCard({ arrowMap, theme }) {
  if (!arrowMap || !Array.isArray(arrowMap.nodes) || arrowMap.nodes.length === 0) return null;
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';

  const centerTitle =
    typeof arrowMap.center === 'string'
      ? arrowMap.center
      : arrowMap.center?.title || arrowMap.center?.label || arrowMap.lesson_title || 'مخطط الدرس';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme?.card || '#FFFFFF',
          borderColor: theme?.tealBorder || 'rgba(109,40,217,0.28)',
        },
      ]}
    >
      <View style={[styles.header, { flexDirection: rowDir }]}>
        <AppIcon name="compass" size={16} color={theme?.teal || '#6D28D9'} />
        <Text style={[styles.headerText, { color: theme?.teal || '#6D28D9' }]}>
          خريطة الأسهم الذكية للدرس
        </Text>
      </View>

      <View
        style={[
          styles.centerPill,
          { backgroundColor: theme?.tealSoft || '#F3EEFF', borderColor: theme?.teal || '#6D28D9' },
        ]}
      >
        <Text style={[styles.centerText, { color: theme?.teal || '#6D28D9' }]}>
          {formatFormulaText(centerTitle)}
        </Text>
      </View>

      <View style={styles.nodesCol}>
        {arrowMap.nodes.map((node, idx) => {
          const title = typeof node === 'string' ? node : node?.title || node?.label || `نقطة ${idx + 1}`;
          const detail = typeof node === 'object' ? node?.summary || node?.detail || node?.text || '' : '';
          return (
            <View
              key={idx}
              style={[
                styles.nodeRow,
                {
                  flexDirection: rowDir,
                  backgroundColor: theme?.cardSoft || '#F2EFFA',
                  borderColor: theme?.border || '#E5E0F5',
                },
              ]}
            >
              <View style={[styles.indexDot, { backgroundColor: theme?.teal || '#6D28D9' }]}>
                <Text style={styles.indexText}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.nodeTitle, { color: theme?.text || '#17132B' }]}>
                  {formatFormulaText(title)}
                </Text>
                {detail ? (
                  <Text style={[styles.nodeDetail, { color: theme?.muted || '#5D5775' }]}>
                    {formatFormulaText(detail)}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  header: {
    alignItems: 'center',
    gap: 6,
  },
  headerText: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '800',
  },
  centerPill: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  centerText: {
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '900',
    textAlign: 'center',
  },
  nodesCol: {
    gap: 6,
  },
  nodeRow: {
    alignItems: 'flex-start',
    gap: 8,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  indexDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  indexText: {
    color: '#FFFFFF',
    fontSize: TYPE_SCALE.caption,
    fontWeight: '800',
  },
  nodeTitle: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '800',
    textAlign: 'right',
  },
  nodeDetail: {
    fontSize: TYPE_SCALE.caption,
    lineHeight: 19,
    textAlign: 'right',
  },
});

export default React.memo(LessonArrowMapCard);
