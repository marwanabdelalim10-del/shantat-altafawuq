import React from 'react';
import { View, Text, StyleSheet, Platform, useWindowDimensions } from 'react-native';

function CurvedConnectorSvg({ color = '#A78BFA', label = '', isLtr = false, vertical = false }) {
  if (Platform.OS !== 'web') {
    const arrowChar = vertical ? '↓' : isLtr ? '→' : '←';
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', padding: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color }}>
          {label ? `${label} ${arrowChar}` : arrowChar}
        </Text>
      </View>
    );
  }

  if (vertical) {
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 2 }}>
        <svg width="110" height="40" viewBox="0 0 110 40" fill="none" style={{ flexShrink: 0 }}>
          <path
            d="M36 4 C28 16, 28 24, 36 35"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="4 3"
          />
          <path
            d="M30 29 L36 36 L42 29"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {label ? (
            <text x="68" y="24" textAnchor="middle" fill={color} fontSize="12.5" fontWeight="800">
              {label}
            </text>
          ) : null}
        </svg>
      </View>
    );
  }

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
      <svg width="84" height="46" viewBox="0 0 92 48" fill="none" style={{ flexShrink: 0 }}>
        <g transform={isLtr ? 'translate(92,0) scale(-1,1)' : undefined}>
          <path
            d="M84 26 C64 8, 34 8, 12 25"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="5 4"
          />
          <path
            d="M20 17 L10 26 L22 29"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        {label ? (
          <text x="48" y="42" textAnchor="middle" fill={color} fontSize="13" fontWeight="800">
            {label}
          </text>
        ) : null}
      </svg>
    </View>
  );
}

function getVisualColors(boardTheme = 'dark') {
  if (boardTheme === 'white') {
    return {
      bg: '#FFFFFF',
      surface: '#F8FAFC',
      border: '#CBD5E1',
      ink: '#0F172A',
      muted: '#475569',
      orange: '#EA580C',
      blue: '#0284C7',
      purple: '#6D28D9',
      green: '#059669',
      amber: '#D97706',
      red: '#E11D48',
      greenSoft: '#ECFDF5',
      redSoft: '#FFF1F2',
      purpleSoft: '#F5F3FF',
    };
  }
  return {
    bg: '#0B1020',
    surface: '#131B33',
    border: 'rgba(148, 163, 184, 0.24)',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    orange: '#FB923C',
    blue: '#38BDF8',
    purple: '#A78BFA',
    green: '#34D399',
    amber: '#FBBF24',
    red: '#FB7185',
    greenSoft: 'rgba(16, 185, 129, 0.12)',
    redSoft: 'rgba(244, 63, 94, 0.11)',
    purpleSoft: 'rgba(139, 92, 246, 0.14)',
  };
}

/**
 * Crisp Responsive Vector/DOM Renderer for all 5 bespoke `sceneVisual` diagrams.
 * - Adapts seamlessly across phones (360px), tablets (768px), laptops, and wide monitors
 * - Enforces equal-height symmetrical boxes (2x2 or 3x1 grid, zero orphan stretched boxes)
 * - Rotates curved connector arrows downwards automatically when boxes stack on mobile
 */
export default function BespokeSceneVisualCard({
  sceneVisual,
  boardTheme = 'dark',
  isLtr = false,
}) {
  const { width } = useWindowDimensions();
  const isCompact = width < 680;
  const isMedium = width >= 680 && width < 960;

  if (!sceneVisual || !sceneVisual.type) return null;
  const c = getVisualColors(boardTheme);
  const rowDir = isCompact
    ? 'column'
    : Platform.OS === 'web'
      ? 'row'
      : isLtr
        ? 'row'
        : 'row-reverse';
  const textDir = isLtr ? 'left' : 'right';
  const webDirStyle = Platform.OS === 'web' ? { direction: isLtr ? 'ltr' : 'rtl' } : null;

  const getSymmetricalGridStyle = (count) => {
    if (Platform.OS === 'web') {
      const cols = isCompact ? 1 : count === 3 && !isMedium ? 3 : 2;
      return {
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 12,
        width: '100%',
      };
    }
    return {
      flexDirection: isCompact ? 'column' : isLtr ? 'row' : 'row-reverse',
      flexWrap: 'wrap',
      gap: 12,
    };
  };

  // 1. CONCEPT BRIDGE (Two equal-height balanced cards connected by a curved SVG arrow)
  if (sceneVisual.type === 'concept_bridge') {
    return (
      <View
        style={[
          styles.outerCard,
          isCompact && { padding: 14, gap: 11 },
          { backgroundColor: c.surface, borderColor: c.border },
          webDirStyle,
        ]}
      >
        {sceneVisual.header ? (
          <Text style={[styles.headerTxt, { color: c.purple }]}>{sceneVisual.header}</Text>
        ) : null}

        <View style={[styles.bridgeRow, { flexDirection: rowDir, alignItems: 'stretch' }]}>
          <View style={[styles.bridgeBox, isCompact && { minWidth: 0, width: '100%' }, { backgroundColor: c.bg, borderColor: c.orange }]}>
            <Text style={[styles.boxTitle, { color: c.orange }]}>{sceneVisual.leftTitle || ''}</Text>
            {(sceneVisual.leftItems || []).map((it, i) => (
              <Text key={i} style={[styles.boxItem, { color: c.ink }]}>
                {it}
              </Text>
            ))}
          </View>

          <CurvedConnectorSvg
            color={c.purple}
            label={isLtr ? 'leads to' : 'يؤدي إلى'}
            isLtr={isLtr}
            vertical={isCompact}
          />

          <View style={[styles.bridgeBox, isCompact && { minWidth: 0, width: '100%' }, { backgroundColor: c.bg, borderColor: c.green }]}>
            <Text style={[styles.boxTitle, { color: c.green }]}>{sceneVisual.rightTitle || ''}</Text>
            {(sceneVisual.rightItems || []).map((it, i) => (
              <Text key={i} style={[styles.boxItem, { color: c.ink }]}>
                {it}
              </Text>
            ))}
          </View>
        </View>

        {sceneVisual.bottomNote ? (
          <Text style={[styles.bottomNote, { color: c.muted }]}>{sceneVisual.bottomNote}</Text>
        ) : null}
      </View>
    );
  }

  // 2. EVIDENCE CHAIN (3 crisp equal-height step cards connected by curved SVG arrows + conclusion strip)
  if (sceneVisual.type === 'evidence_chain') {
    const steps = Array.isArray(sceneVisual.steps) ? sceneVisual.steps : [];
    const stepColors = [c.blue, c.purple, c.green];
    const stackChain = width < 820;
    const chainDir = stackChain
      ? 'column'
      : Platform.OS === 'web'
        ? 'row'
        : isLtr
          ? 'row'
          : 'row-reverse';
    return (
      <View
        style={[
          styles.outerCard,
          isCompact && { padding: 14, gap: 11 },
          { backgroundColor: c.surface, borderColor: c.border },
          webDirStyle,
        ]}
      >
        {sceneVisual.header ? (
          <Text style={[styles.headerTxt, { color: c.blue }]}>{sceneVisual.header}</Text>
        ) : null}

        <View style={[styles.chainWrap, { flexDirection: chainDir, alignItems: 'stretch' }]}>
          {steps.map((st, idx) => {
            const col = stepColors[idx % stepColors.length];
            return (
              <React.Fragment key={idx}>
                <View style={[styles.chainBox, stackChain && { minWidth: 0, width: '100%' }, { backgroundColor: c.bg, borderColor: col }]}>
                  <Text style={[styles.boxTitle, { color: col }]}>{st.from}</Text>
                  <Text style={[styles.boxItem, { color: c.ink }]}>{st.to}</Text>
                  {st.tag ? (
                    <Text style={[styles.tagTxt, { color: c.muted }]}>{st.tag}</Text>
                  ) : null}
                </View>
                {idx < steps.length - 1 ? (
                  <CurvedConnectorSvg
                    color={col}
                    label={isLtr ? (idx === 0 ? 'also' : 'then') : idx === 0 ? 'وكذلك' : 'ثم'}
                    isLtr={isLtr}
                    vertical={stackChain}
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </View>

        {sceneVisual.conclusion ? (
          <View style={[styles.conclusionBar, { backgroundColor: c.purpleSoft, borderColor: c.purple }]}>
            <Text style={[styles.conclusionTxt, { color: c.ink }]}>{sceneVisual.conclusion}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  // 3. RHETORIC MAP (Symmetrical 2x2 or 3x1 equal-height grid of literary/rhetoric cards)
  if (sceneVisual.type === 'rhetoric_map') {
    const rows = Array.isArray(sceneVisual.rows) ? sceneVisual.rows : [];
    return (
      <View
        style={[
          styles.outerCard,
          isCompact && { padding: 14, gap: 11 },
          { backgroundColor: c.surface, borderColor: c.border },
          webDirStyle,
        ]}
      >
        {sceneVisual.header ? (
          <Text style={[styles.headerTxt, { color: c.purple }]}>{sceneVisual.header}</Text>
        ) : null}

        <View style={getSymmetricalGridStyle(rows.length)}>
          {rows.map((row, idx) => (
            <View
              key={idx}
              style={[
                styles.rhetoricCard,
                Platform.OS !== 'web' && { flexBasis: isCompact ? '100%' : '47%' },
                { backgroundColor: c.bg, borderColor: c.border },
              ]}
            >
              <Text style={[styles.rhetoricQuote, { color: c.purple, textAlign: textDir }]}>{row.quote}</Text>
              <Text style={[styles.rhetoricKind, { color: c.ink, textAlign: textDir }]}>{row.kind}</Text>
              <Text style={[styles.rhetoricEffect, { color: c.muted, textAlign: textDir }]}>{row.effect}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  // 4. GRAMMAR TREE (Symmetrical 2x2 or 3x1 equal-height parsing cards with color-coded borders)
  if (sceneVisual.type === 'grammar_tree') {
    const nodes = Array.isArray(sceneVisual.nodes) ? sceneVisual.nodes : [];
    const nodeColors = [c.green, c.purple, c.amber, c.blue];
    return (
      <View
        style={[
          styles.outerCard,
          isCompact && { padding: 14, gap: 11 },
          { backgroundColor: c.surface, borderColor: c.border },
          webDirStyle,
        ]}
      >
        {sceneVisual.header ? (
          <Text style={[styles.headerTxt, { color: c.green }]}>{sceneVisual.header}</Text>
        ) : null}

        <View style={getSymmetricalGridStyle(nodes.length)}>
          {nodes.map((nd, idx) => {
            const col = nodeColors[idx % nodeColors.length];
            return (
              <View
                key={idx}
                style={[
                  styles.grammarCard,
                  Platform.OS !== 'web' && { flexBasis: isCompact ? '100%' : '47%' },
                  { backgroundColor: c.bg, borderColor: col },
                ]}
              >
                <Text style={[styles.grammarWord, { color: col }]}>{nd.word}</Text>
                <Text style={[styles.grammarParse, { color: c.ink }]}>{nd.parse}</Text>
                {nd.note ? (
                  <Text style={[styles.grammarNote, { color: c.muted }]}>{nd.note}</Text>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  // 5. EXAM COMPARE (Two symmetrical equal-height cards: Guaranteed Rules vs Distractors)
  if (sceneVisual.type === 'exam_compare') {
    return (
      <View
        style={[
          styles.outerCard,
          isCompact && { padding: 14, gap: 11 },
          { backgroundColor: c.surface, borderColor: c.border },
          webDirStyle,
        ]}
      >
        {sceneVisual.header ? (
          <Text style={[styles.headerTxt, { color: c.amber }]}>{sceneVisual.header}</Text>
        ) : null}

        <View style={[styles.bridgeRow, { flexDirection: rowDir, alignItems: 'stretch' }]}>
          <View style={[styles.bridgeBox, isCompact && { minWidth: 0, width: '100%' }, { backgroundColor: c.greenSoft, borderColor: c.green }]}>
            <Text style={[styles.boxTitle, { color: c.green }]}>{sceneVisual.rightTitle || '✔ ثوابت الدرس المضمونة'}</Text>
            {(sceneVisual.rightPoints || []).map((pt, i) => (
              <Text key={i} style={[styles.compareItem, { color: c.ink, textAlign: textDir }]}>
                • {pt}
              </Text>
            ))}
          </View>

          <View style={[styles.bridgeBox, isCompact && { minWidth: 0, width: '100%' }, { backgroundColor: c.redSoft, borderColor: c.red }]}>
            <Text style={[styles.boxTitle, { color: c.red }]}>{sceneVisual.wrongTitle || '✖ عبارات مخالفة تُستبعد'}</Text>
            {(sceneVisual.wrongPoints || []).map((pt, i) => (
              <Text key={i} style={[styles.compareItem, { color: c.ink, textAlign: textDir }]}>
                • {pt}
              </Text>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  outerCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  headerTxt: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 26,
  },
  bridgeRow: {
    justifyContent: 'center',
    gap: 12,
  },
  bridgeBox: {
    flex: 1,
    minWidth: 210,
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  boxItem: {
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 23,
  },
  compareItem: {
    fontSize: 14.5,
    fontWeight: '700',
    alignSelf: 'stretch',
    lineHeight: 24,
  },
  bottomNote: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  chainWrap: {
    justifyContent: 'center',
    gap: 8,
  },
  chainBox: {
    flex: 1,
    minWidth: 165,
    borderRadius: 16,
    borderWidth: 2,
    padding: 13,
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  conclusionBar: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  conclusionTxt: {
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 24,
  },
  rhetoricCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
    justifyContent: 'center',
  },
  rhetoricQuote: {
    fontSize: 15.5,
    fontWeight: '900',
  },
  rhetoricKind: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  rhetoricEffect: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 21,
  },
  grammarCard: {
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grammarWord: {
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  grammarParse: {
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  grammarNote: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
});
