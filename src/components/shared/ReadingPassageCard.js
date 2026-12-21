import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';
import { TYPE_SCALE } from '../../design/tokens';

function ReadingPassageCard({ passage, theme }) {
  const [expanded, setExpanded] = useState(true);
  if (!passage || !passage.passage_text) return null;

  const isEnglish = /^[A-Za-z0-9\s.,'"!?;:()-]{40,}$/.test(
    String(passage.passage_text).slice(0, 120)
  );

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme?.tealSoft || '#F3EEFF',
          borderColor: theme?.tealBorder || 'rgba(109,40,217,0.28)',
        },
      ]}
    >
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.8}
      >
        <View style={styles.titleRow}>
          <AppIcon name="book" size={16} color={theme?.teal || '#6D28D9'} />
          <Text style={[styles.title, { color: theme?.teal || '#6D28D9' }]} numberOfLines={2}>
            {passage.title || 'قطعة القراءة المرتبطة بالسؤال'}
          </Text>
        </View>
        <Text style={[styles.toggleLabel, { color: theme?.muted || '#5D5775' }]}>
          {expanded ? 'إخفاء النص' : 'عرض النص'}
        </Text>
      </TouchableOpacity>

      {expanded ? (
        <Text
          style={[
            styles.body,
            {
              color: theme?.text || '#17132B',
              textAlign: isEnglish ? 'left' : 'right',
              writingDirection: isEnglish ? 'ltr' : 'rtl',
            },
          ]}
        >
          {passage.passage_text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '800',
    flexShrink: 1,
  },
  toggleLabel: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '700',
  },
  body: {
    fontSize: TYPE_SCALE.bodySm,
    lineHeight: 24,
  },
});

export default React.memo(ReadingPassageCard);
