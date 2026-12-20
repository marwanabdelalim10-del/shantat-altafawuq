import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import {
  listTutorLessonsAdmin,
  saveTutorLessonAdmin,
  deleteTutorLessonAdmin,
} from '../../services/adminDashboardApi';

const GRADE_OPTIONS = ['1sec', '2sec', '3sec'];
const SUBJECT_OPTIONS = [
  { id: 'arabic', label: 'العربية' },
  { id: 'physics', label: 'الفيزياء' },
  { id: 'chemistry', label: 'الكيمياء' },
  { id: 'biology', label: 'الأحياء' },
  { id: 'math', label: 'الرياضيات' },
  { id: 'english', label: 'الإنجليزية' },
];

const EMPTY_SEGMENT = () => ({
  title: '',
  boardTitle: '',
  boardPoint: '',
  speechText: '',
});

/**
 * Admin Lesson Content Studio tab: list, add/edit (3+ structured segments), and delete canonical lessons.
 */
function AdminContentStudioTab({ theme }) {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [gradeId, setGradeId] = useState('3sec');
  const [subjectId, setSubjectId] = useState('physics');
  const [unitTitle, setUnitTitle] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonKey, setLessonKey] = useState('');
  const [drafts, setDrafts] = useState([EMPTY_SEGMENT(), EMPTY_SEGMENT(), EMPTY_SEGMENT()]);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    listTutorLessonsAdmin(60).then((res) => {
      if (!active) return;
      if (res?.ok && Array.isArray(res.lessons)) setLessons(res.lessons);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const updateDraft = (idx, field, val) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, [field]: val } : d)));
  };

  const handleSave = async () => {
    setFeedback({ type: '', text: '' });
    const cleanTitle = lessonTitle.trim();
    if (!cleanTitle) {
      setFeedback({ type: 'err', text: 'أدخل عنوان الدرس أولاً.' });
      return;
    }
    const segments = drafts
      .map((d, i) => ({
        title: d.title.trim() || `فقرة ${i + 1}`,
        blockType: i === 0 ? 'hook' : i === drafts.length - 1 ? 'summary' : 'concept',
        boardTitle: d.boardTitle.trim() || cleanTitle,
        boardPoints: d.boardPoint
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        speechText: d.speechText.trim(),
      }))
      .filter((s) => s.speechText && s.boardPoints.length > 0);

    if (segments.length < 3) {
      setFeedback({ type: 'err', text: 'مطلوب 3 فقرات مكتملة على الأقل (نقطة سبورة + نص شرح لكل فقرة).' });
      return;
    }

    const key =
      lessonKey.trim() ||
      `${gradeId}::${subjectId}::${cleanTitle.toLowerCase().replace(/\s+/g, '_').slice(0, 60)}`;
    const res = await saveTutorLessonAdmin({
      lessonKey: key,
      gradeId,
      subjectId,
      unitTitle: unitTitle.trim(),
      lessonTitle: cleanTitle,
      segments,
    });
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر حفظ الدرس.' });
      return;
    }
    setFeedback({ type: 'ok', text: 'تم حفظ الدرس بنجاح وإتاحته للطلاب فورًا.' });
    setShowEditor(false);
    setLessonKey('');
    setLessonTitle('');
    setUnitTitle('');
    setDrafts([EMPTY_SEGMENT(), EMPTY_SEGMENT(), EMPTY_SEGMENT()]);
    setReloadTick((t) => t + 1);
  };

  const handleDelete = async (key) => {
    const res = await deleteTutorLessonAdmin(key);
    if (res?.ok) setReloadTick((t) => t + 1);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.headRow}>
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: theme.brand || '#6D28D9' }]}
            onPress={() => setShowEditor((v) => !v)}
          >
            <Text style={styles.addBtnTxt}>{showEditor ? 'إغلاق المحرر' : '+ إضافة درس جديد'}</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.text }]}>استوديو محتوى الدروس ({lessons.length})</Text>
        </View>

        {showEditor && (
          <View style={{ gap: 8, marginTop: 6 }}>
            <View style={styles.pillRow}>
              {GRADE_OPTIONS.map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[styles.pill, { backgroundColor: gradeId === g ? '#6D28D9' : theme.cardSoft, borderColor: theme.border }]}
                  onPress={() => setGradeId(g)}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: gradeId === g ? '#FFF' : theme.text }}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.pillRow}>
              {SUBJECT_OPTIONS.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.pill, { backgroundColor: subjectId === s.id ? '#0891B2' : theme.cardSoft, borderColor: theme.border }]}
                  onPress={() => setSubjectId(s.id)}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: subjectId === s.id ? '#FFF' : theme.text }}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="عنوان الوحدة (اختياري)"
              placeholderTextColor={theme.muted}
              value={unitTitle}
              onChangeText={setUnitTitle}
              textAlign="right"
            />
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="عنوان الدرس (إلزامي)"
              placeholderTextColor={theme.muted}
              value={lessonTitle}
              onChangeText={setLessonTitle}
              textAlign="right"
            />
            {drafts.map((d, idx) => (
              <View key={idx} style={[styles.segBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.segLabel, { color: theme.primary }]}>فقرة {idx + 1}</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="عنوان الفقرة"
                  placeholderTextColor={theme.muted}
                  value={d.title}
                  onChangeText={(v) => updateDraft(idx, 'title', v)}
                  textAlign="right"
                />
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="نقاط السبورة (نقطة في كل سطر)"
                  placeholderTextColor={theme.muted}
                  value={d.boardPoint}
                  onChangeText={(v) => updateDraft(idx, 'boardPoint', v)}
                  multiline
                  textAlign="right"
                />
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="نص الشرح الصوتي للمعلّم الذكي"
                  placeholderTextColor={theme.muted}
                  value={d.speechText}
                  onChangeText={(v) => updateDraft(idx, 'speechText', v)}
                  multiline
                  textAlign="right"
                />
              </View>
            ))}
            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: '#059669' }]} onPress={handleSave}>
              <Text style={styles.addBtnTxt}>حفظ الدرس ونشره</Text>
            </TouchableOpacity>
          </View>
        )}

        {feedback.text ? (
          <Text style={[styles.feedback, { color: feedback.type === 'err' ? '#E11D48' : '#059669' }]}>{feedback.text}</Text>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator color={theme.brand || '#6D28D9'} style={{ marginVertical: 16 }} />
      ) : lessons.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.empty, { color: theme.muted }]}>لا توجد دروس محفوظة بعد — أضف أول درس من الزر أعلاه.</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {lessons.map((l) => (
            <View key={l.lesson_key} style={[styles.lessonRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <TouchableOpacity style={styles.delBtn} onPress={() => handleDelete(l.lesson_key)}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#E11D48' }}>حذف</Text>
              </TouchableOpacity>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={[styles.lessonTitle, { color: theme.text }]}>{l.lesson_title || l.lesson_key}</Text>
                <Text style={[styles.lessonMeta, { color: theme.muted }]}>
                  {l.grade_id} • {l.subject_id} • {l.engine || 'canonical'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right', flex: 1 },
  addBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  addBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  pillRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, textAlign: 'right' },
  segBox: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 6 },
  segLabel: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  saveBtn: { borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  feedback: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  empty: { fontSize: 13, textAlign: 'right' },
  lessonRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  delBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  lessonTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  lessonMeta: { fontSize: 12, fontWeight: '600' },
});

export default React.memo(AdminContentStudioTab);
