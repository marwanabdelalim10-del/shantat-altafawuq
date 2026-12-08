import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  TextInput,
  SafeAreaView,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { MOE_CATALOG, getTextbookBank } from '../data/questionBank';

const GRADES = [
  { id: '1prep', label: 'أولى إعدادي' },
  { id: '2prep', label: 'تانية إعدادي' },
  { id: '3prep', label: 'تالتة إعدادي' },
];

const SUBJECTS = [
  { id: 'arabic', label: 'عربي' },
  { id: 'math', label: 'رياضيات' },
  { id: 'science', label: 'علوم' },
  { id: 'social', label: 'دراسات' },
  { id: 'english', label: 'إنجليزي' },
  { id: 'ict', label: 'تكنولوجيا' },
];

const DIFFS = ['الكل', 'سهل', 'متوسط', 'صعب'];

function getDiffStyle(diff, theme) {
  if (diff === 'سهل') return { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' };
  if (diff === 'صعب') return { bg: '#fef2f2', text: '#dc2626', border: '#fecaca' };
  return { bg: '#fff7ed', text: theme.primary, border: '#fed7aa' };
}

export default function QuestionBankModal({ visible, onClose, initialGrade, initialSubject, theme }) {
  const defaultGrade = ['1prep', '2prep', '3prep'].includes(initialGrade) ? initialGrade : '1prep';
  const defaultSubj = SUBJECTS.some((s) => s.id === initialSubject) ? initialSubject : 'arabic';

  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState(defaultSubj);
  const [selectedUnit, setSelectedUnit] = useState('الكل');
  const [selectedLesson, setSelectedLesson] = useState('الكل');
  const [difficulty, setDifficulty] = useState('الكل');
  const [query, setQuery] = useState('');

  const bank = useMemo(() => getTextbookBank(grade, subject), [grade, subject]);

  const unitsList = useMemo(() => {
    if (!bank || !bank.questions) return ['الكل'];
    const set = new Set(bank.questions.map((q) => q.unit || 'الوحدة الأولى'));
    return ['الكل', ...Array.from(set)];
  }, [bank]);

  const lessonsList = useMemo(() => {
    if (!bank || !bank.questions) return ['الكل'];
    const qs =
      selectedUnit === 'الكل'
        ? bank.questions
        : bank.questions.filter((q) => (q.unit || 'الوحدة الأولى') === selectedUnit);
    const set = new Set(qs.map((q) => q.lesson || 'الدرس الأول'));
    return ['الكل', ...Array.from(set)];
  }, [bank, selectedUnit]);

  const filteredQuestions = useMemo(() => {
    if (!bank || !bank.questions) return [];
    const qLower = query.trim().toLowerCase();
    return bank.questions.filter((item) => {
      if (selectedUnit !== 'الكل' && (item.unit || 'الوحدة الأولى') !== selectedUnit) return false;
      if (selectedLesson !== 'الكل' && (item.lesson || 'الدرس الأول') !== selectedLesson) return false;
      if (difficulty !== 'الكل' && item.difficulty !== difficulty) return false;
      if (qLower) {
        const hay = `${item.question || ''} ${item.lesson || ''} ${item.unit || ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [bank, selectedUnit, selectedLesson, difficulty, query]);

  const handleGradeChange = (g) => {
    setGrade(g);
    setSelectedUnit('الكل');
    setSelectedLesson('الكل');
  };

  const handleSubjectChange = (s) => {
    setSubject(s);
    setSelectedUnit('الكل');
    setSelectedLesson('الكل');
  };

  const renderItem = ({ item, index }) => {
    const ds = getDiffStyle(item.difficulty, theme);
    return (
      <View style={[styles.qCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.qTopRow}>
          <View style={styles.badgesRow}>
            <View style={[styles.diffBadge, { backgroundColor: ds.bg, borderColor: ds.border }]}>
              <Text style={[styles.diffText, { color: ds.text }]}>{item.difficulty}</Text>
            </View>
            {item.type ? (
              <View style={[styles.typeBadge, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.typeText, { color: theme.muted }]}>{item.type}</Text>
              </View>
            ) : null}
            {item.page ? (
              <View style={[styles.pageBadge, { backgroundColor: theme.cardSoft }]}>
                <Text style={[styles.pageText, { color: theme.muted }]}>صـ {item.page}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.qIndex, { color: theme.muted }]}>#{index + 1}</Text>
        </View>

        <Text style={[styles.qText, { color: theme.text }]}>{item.question}</Text>

        {Array.isArray(item.choices) && item.choices.length > 0 ? (
          <View style={styles.choicesWrap}>
            {item.choices.map((ch, idx) => (
              <View key={idx} style={[styles.choicePill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.choiceText, { color: theme.text }]}>{ch}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={[styles.metaText, { color: theme.muted }]} numberOfLines={1}>
            {item.unit} • {item.lesson}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft }]}>
            <AppIcon name="close" size={18} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>بنك أسئلة الكتاب المدرسي</Text>
            <Text style={[styles.headerSub, { color: theme.muted }]}>
              {MOE_CATALOG.totalBooks} كتابًا رسميًا • {MOE_CATALOG.totalQuestions.toLocaleString('ar-EG')} سؤال
            </Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: theme.primary }]}>
            <AppIcon name="book" size={20} color="#ffffff" />
          </View>
        </View>

        {/* Grade Selector */}
        <View style={[styles.filterBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={styles.gradeRow}>
            {GRADES.map((g) => {
              const active = grade === g.id;
              return (
                <TouchableOpacity
                  key={g.id}
                  onPress={() => handleGradeChange(g.id)}
                  style={[
                    styles.gradePill,
                    { backgroundColor: active ? theme.primary : theme.cardSoft, borderColor: active ? theme.primary : theme.border },
                  ]}
                >
                  <Text style={[styles.gradeText, { color: active ? '#ffffff' : theme.text }]}>{g.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Subject Selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
            {SUBJECTS.map((s) => {
              const active = subject === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => handleSubjectChange(s.id)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? theme.primarySoft : theme.cardSoft, borderColor: active ? theme.primary : theme.border },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? theme.primary : theme.text }]}>{s.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Search Input */}
          <View style={[styles.searchBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="ابحث في أسئلة الكتاب أو الدرس..."
              placeholderTextColor={theme.muted}
              style={[styles.searchInput, { color: theme.text }]}
            />
            <AppIcon name="compass" size={16} color={theme.muted} />
          </View>

          {/* Unit & Lesson & Difficulty Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
            {DIFFS.map((d) => {
              const active = difficulty === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDifficulty(d)}
                  style={[
                    styles.smallChip,
                    { backgroundColor: active ? theme.primary : theme.cardSoft, borderColor: active ? theme.primary : theme.border },
                  ]}
                >
                  <Text style={[styles.smallChipText, { color: active ? '#ffffff' : theme.text }]}>
                    {d === 'الكل' ? `الكل (${bank?.totalQuestions || 0})` : `${d} (${bank?.difficultyBreakdown?.[d] || 0})`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {unitsList.length > 2 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
              {unitsList.map((u) => {
                const active = selectedUnit === u;
                return (
                  <TouchableOpacity
                    key={u}
                    onPress={() => {
                      setSelectedUnit(u);
                      setSelectedLesson('الكل');
                    }}
                    style={[
                      styles.smallChip,
                      { backgroundColor: active ? theme.primarySoft : theme.cardSoft, borderColor: active ? theme.primary : theme.border },
                    ]}
                  >
                    <Text style={[styles.smallChipText, { color: active ? theme.primary : theme.muted }]} numberOfLines={1}>
                      {u.length > 28 ? `${u.slice(0, 28)}…` : u}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}

          {lessonsList.length > 2 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
              {lessonsList.map((l) => {
                const active = selectedLesson === l;
                return (
                  <TouchableOpacity
                    key={l}
                    onPress={() => setSelectedLesson(l)}
                    style={[
                      styles.smallChip,
                      { backgroundColor: active ? theme.primarySoft : theme.cardSoft, borderColor: active ? theme.primary : theme.border },
                    ]}
                  >
                    <Text style={[styles.smallChipText, { color: active ? theme.primary : theme.muted }]} numberOfLines={1}>
                      {l.length > 28 ? `${l.slice(0, 28)}…` : l}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        {/* Results Count */}
        <View style={styles.countBar}>
          <Text style={[styles.countText, { color: theme.muted }]}>
            عرض {filteredQuestions.length} سؤال من كتاب {bank?.subjectAr || ''} ({bank?.gradeAr || ''})
          </Text>
        </View>

        <FlatList
          data={filteredQuestions}
          keyExtractor={(item, idx) => item.id || String(idx)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={7}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: theme.muted }]}>لا توجد أسئلة مطابقة للتصفية الحالية.</Text>
            </View>
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  headerSub: { fontSize: 12, fontWeight: '700' },
  filterBar: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  gradeRow: { flexDirection: 'row-reverse', gap: 8 },
  gradePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  gradeText: { fontSize: 12, fontWeight: '800' },
  chipsScroll: { flexDirection: 'row-reverse', gap: 6, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '800' },
  smallChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  smallChipText: { fontSize: 12, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 2,
  },
  countBar: { paddingHorizontal: 14, paddingVertical: 8, alignItems: 'flex-end' },
  countText: { fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 12, paddingBottom: 24, gap: 10 },
  qCard: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 8 },
  qTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgesRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, flex: 1 },
  diffBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  diffText: { fontSize: 12, fontWeight: '800' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  typeText: { fontSize: 12, fontWeight: '700' },
  pageBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  pageText: { fontSize: 12, fontWeight: '700' },
  qIndex: { fontSize: 12, fontWeight: '800' },
  qText: { fontSize: 14, fontWeight: '700', textAlign: 'right', lineHeight: 22 },
  choicesWrap: { gap: 6, marginTop: 2 },
  choicePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  choiceText: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  metaRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e2e8f0', paddingTop: 6 },
  metaText: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  emptyBox: { padding: 32, alignItems: 'center' },
  emptyText: { fontSize: 13, fontWeight: '700' },
});
