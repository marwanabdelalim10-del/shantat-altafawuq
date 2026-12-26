import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const MATH_SYMBOLS = ['²', '³', '√', 'π', '∑', '∫', '≤', '≥', '≠', '×', '÷', 'Δ', 'θ', 'λ', 'ρ', 'Ω', '→', '⇄'];

export default function MathSymbolsBar({ visible, onInsert }) {
  if (!visible) return null;
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {MATH_SYMBOLS.map((sym) => (
          <TouchableOpacity
            key={sym}
            activeOpacity={0.8}
            onPress={() => onInsert && onInsert(sym)}
            style={styles.keyBtn}
          >
            <Text style={styles.keyTxt}>{sym}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    paddingVertical: 6,
    paddingHorizontal: 6,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 2,
  },
  keyBtn: {
    minWidth: 36,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderBottomWidth: 3,
    borderBottomColor: '#090D16',
  },
  keyTxt: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
  },
});
