import React, { useMemo } from 'react';
import { View, Text, Platform, StyleSheet } from 'react-native';
import { TYPE_SCALE } from '../../design/tokens';

/**
 * Strip unsafe elements/attributes from SVG markup before rendering inline on Web.
 */
export function sanitizeSvgMarkup(rawSvg = '') {
  const s = String(rawSvg || '').trim();
  if (!s || !/<svg[\s>]/i.test(s)) return '';
  // Reject empty or malformed SVGs that contain no actual drawing primitives
  if (!/<(path|circle|rect|line|polygon|polyline|ellipse|text)\b/i.test(s)) return '';
  const cleaned = s
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
  // Ensure SVG scales responsively inside its card container
  return cleaned.replace(
    /<svg\b([^>]*)>/i,
    '<svg$1 style="max-width:100%;height:auto;display:block;">'
  );
}

function SafeSvgView({ svgCode, caption = '', maxHeight = 240, theme }) {
  const cleanSvg = useMemo(() => sanitizeSvgMarkup(svgCode), [svgCode]);
  if (!cleanSvg) return null;

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: '#FFFFFF',
          borderColor: theme?.border || '#E5E0F5',
        },
      ]}
    >
      {Platform.OS === 'web' ? (
        <div
          style={{
            width: '100%',
            maxHeight,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            direction: 'ltr',
          }}
          dangerouslySetInnerHTML={{ __html: cleanSvg }}
        />
      ) : (
        <Text style={[styles.nativeFallback, { color: theme?.muted || '#5D5775' }]}>
          رسم توضيحي مرفق — متاح للعرض الكامل على المتصفح.
        </Text>
      )}
      {caption ? (
        <Text style={[styles.caption, { color: theme?.muted || '#5D5775' }]}>{caption}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    marginVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  caption: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  nativeFallback: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 12,
  },
});

export default React.memo(SafeSvgView);
