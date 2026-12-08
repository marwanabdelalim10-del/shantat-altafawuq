import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  SafeAreaView,
  Share,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppIcon from '../components/AppIcon';
import { SYSTEM_CONFIG, getTracksForGrade } from '../data/curriculum';
import { PUBLIC_APP_URL } from '../services/appBackend';
import { parseTeacherQuestionsCsv } from '../services/teacherStudio';

const STORAGE_KEY = '@shantat_teacher_assignments_v1';
const BANK_STORAGE_KEY = '@shantat_teacher_questions_v1';

export default function TeacherDashboardModal({
  theme,
  visible,
  user,
  onCreateTeacherRoom,
  onClose,
}) {
  const [tab, setTab] = useState('assign'); // 'assign' | 'bank' | 'reports'
  const [sysKey, setSysKey] = useState('thanawiya');
  const [gradeId, setGradeId] = useState('3sec');
  const [subjId, setSubjId] = useState('physics');
  const [title, setTitle] = useState('');
  const [qCount, setQCount] = useState(10);
  const [assignments, setAssignments] = useState([]);
  const [teacherQuestions, setTeacherQuestions] = useState([]);
  const [csvText, setCsvText] = useState('');
  const [csvReport, setCsvReport] = useState(null);
  const [notice, setNotice] = useState('');

  const activeSys = SYSTEM_CONFIG[sysKey] || SYSTEM_CONFIG.thanawiya;
  const tracks = getTracksForGrade(sysKey, gradeId);
  const allSubjs = Array.from(
    new Map(tracks.flatMap((t) => t.subjects).map((s) => [s.id, s])).values()
  );

  useEffect(() => {
    if (!visible) return;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setAssignments(JSON.parse(raw));
      })
      .catch(() => {});
    AsyncStorage.getItem(BANK_STORAGE_KEY)
      .then((raw) => {
        if (raw) setTeacherQuestions(JSON.parse(raw));
      })
      .catch(() => {});
  }, [visible]);

  const handleImportCsv = () => {
    const res = parseTeacherQuestionsCsv(
      csvText,
      { grade: gradeId, subject: subjId, visibility: 'private' },
      {
        id: user?.id || user?.identifier || 'teacher',
        teacherVerified: Boolean(user?.teacherVerified),
        canPublishPublic: Boolean(user?.canPublishPublic),
      }
    );
    setCsvReport(res);
    if (res.validQuestions.length > 0) {
      const next = [...res.validQuestions, ...teacherQuestions];
      setTeacherQuestions(next);
      setCsvText('');
      AsyncStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    }
  };

  const handleCreateAssignment = async () => {
    const code = `TCH-${Math.floor(1000 + Math.random() * 9000)}`;
    const subjName = allSubjs.find((s) => s.id === subjId)?.name || subjId;
    const gradeName = activeSys.grades.find((g) => g.id === gradeId)?.name || gradeId;
    const newItem = {
      id: code,
      code,
      title: title.trim() || `واجب ${subjName} — ${gradeName}`,
      sysKey,
      gradeId,
      gradeName,
      subjId,
      subjName,
      qCount,
      createdAt: new Date().toLocaleDateString('ar-EG'),
      submissions: [],
    };
    const next = [newItem, ...assignments];
    setAssignments(next);
    setTitle('');
    setNotice(`تم إنشاء الواجب بنجاح! كود المشاركة للطلاب: ${code}`);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  const handleShareCode = async (item) => {
    const msg =
      `واجب / اختبار من أ. ${user?.name || 'المعلم'} على منصة «شنطة التفوق»\n` +
      `العنوان: ${item.title}\n` +
      `المادة: ${item.subjName} (${item.gradeName})\n` +
      `كود الواجب: ${item.code}\n` +
      `الرابط: ${PUBLIC_APP_URL}`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(msg);
        setNotice(`تم نسخ رسالة وكود الواجب (${item.code}) للحافظة — أرسلها لطلابك!`);
        return;
      }
      await Share.share({ title: item.title, message: msg });
    } catch {}
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: '#0F172A' }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <AppIcon name="close" size={18} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#fff' }}>لوحة المعلم — الواجبات والغرف والتقارير</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#fb923c' }}>
              أ. {user?.name || 'المعلم'} • إدارة طلابك بذكاء
            </Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: theme.primaryBright }]}>
            <AppIcon name="teacher" size={20} color="#fff" />
          </View>
        </View>

        <View style={[styles.tabsRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.tabPill, tab === 'reports' && { backgroundColor: theme.primaryBright }]}
            onPress={() => setTab('reports')}
          >
            <Text style={{ fontSize: 12, fontWeight: '900', color: tab === 'reports' ? '#fff' : theme.muted }}>
              التقارير ({assignments.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, tab === 'bank' && { backgroundColor: theme.primaryBright }]}
            onPress={() => setTab('bank')}
          >
            <Text style={{ fontSize: 12, fontWeight: '900', color: tab === 'bank' ? '#fff' : theme.muted }}>
              أسئلتي / CSV ({teacherQuestions.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabPill, tab === 'assign' && { backgroundColor: theme.primaryBright }]}
            onPress={() => setTab('assign')}
          >
            <Text style={{ fontSize: 12, fontWeight: '900', color: tab === 'assign' ? '#fff' : theme.muted }}>
              واجب / غرفة
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {tab === 'bank' ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, gap: 10 }]}>
              <Text style={[styles.secTitle, { color: theme.text }]}>
                استيراد أسئلتك الخاصة (CSV) — الشرح إجباري لكل سؤال
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right', lineHeight: 20 }}>
                الصيغة في كل سطر: السؤال,خيار1,خيار2,خيار3,خيار4,رقم_الإجابة(0-3),الشرح,الوحدة,الدرس,المستوى
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text, minHeight: 110, textAlignVertical: 'top' }]}
                multiline
                placeholder="مثال: ما وحدة التيار؟,الأمبير,الفولت,الأوم,الوات,0,يقاس التيار بالأمبير.,الوحدة 1,الكهربية,سهل"
                placeholderTextColor={theme.muted}
                value={csvText}
                onChangeText={setCsvText}
                textAlign="right"
              />
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: theme.brand }]}
                onPress={handleImportCsv}
              >
                <AppIcon name="checkCircle" size={16} color="#fff" />
                <Text style={styles.primaryBtnText}>فحص واستيراد الأسئلة</Text>
              </TouchableOpacity>
              {csvReport ? (
                <View style={{ backgroundColor: theme.cardSoft, borderRadius: 12, padding: 10, gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: theme.emerald, textAlign: 'right' }}>
                    تم استيراد: {csvReport.summary.imported} سؤال • أخطاء: {csvReport.summary.failed}
                  </Text>
                  {csvReport.errors.slice(0, 5).map((e, i) => (
                    <Text key={i} style={{ fontSize: 12, color: theme.rose, textAlign: 'right' }}>
                      سطر {e.row}: {e.reason}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          ) : tab === 'assign' ? (
            <>
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.secTitle, { color: theme.text }]}>إنشاء واجب أو اختبار لطلابك</Text>

                <Text style={[styles.lbl, { color: theme.muted }]}>المرحلة الدراسية</Text>
                <View style={styles.chipsWrap}>
                  {Object.keys(SYSTEM_CONFIG).map((k) => {
                    const active = sysKey === k;
                    return (
                      <TouchableOpacity
                        key={k}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.cardSoft,
                            borderColor: active ? theme.primaryBright : theme.border,
                          },
                        ]}
                        onPress={() => {
                          setSysKey(k);
                          const g0 = SYSTEM_CONFIG[k].grades[0].id;
                          setGradeId(g0);
                          const trs = getTracksForGrade(k, g0);
                          setSubjId(trs[0].subjects[0].id);
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: active ? theme.primary : theme.text }}>
                          {SYSTEM_CONFIG[k].label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.lbl, { color: theme.muted }]}>الصف</Text>
                <View style={styles.chipsWrap}>
                  {activeSys.grades.map((g) => {
                    const active = gradeId === g.id;
                    return (
                      <TouchableOpacity
                        key={g.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.cardSoft,
                            borderColor: active ? theme.primaryBright : theme.border,
                          },
                        ]}
                        onPress={() => {
                          setGradeId(g.id);
                          const trs = getTracksForGrade(sysKey, g.id);
                          setSubjId(trs[0].subjects[0].id);
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: active ? theme.primary : theme.text }}>
                          {g.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.lbl, { color: theme.muted }]}>المادة</Text>
                <View style={styles.chipsWrap}>
                  {allSubjs.map((s) => {
                    const active = subjId === s.id;
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.cardSoft,
                            borderColor: active ? theme.primaryBright : theme.border,
                          },
                        ]}
                        onPress={() => setSubjId(s.id)}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: active ? theme.primary : theme.text }}>
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.lbl, { color: theme.muted }]}>عنوان الواجب / الاختبار</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                  placeholder="مثال: اختبار الوحدة الأولى — مجموعة السبت"
                  placeholderTextColor={theme.muted}
                  value={title}
                  onChangeText={setTitle}
                  textAlign="right"
                />

                <Text style={[styles.lbl, { color: theme.muted }]}>عدد الأسئلة</Text>
                <View style={styles.chipsWrap}>
                  {[5, 10, 15].map((n) => (
                    <TouchableOpacity
                      key={n}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: qCount === n ? theme.primaryBright : theme.cardSoft,
                          borderColor: qCount === n ? theme.primaryBright : theme.border,
                        },
                      ]}
                      onPress={() => setQCount(n)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: qCount === n ? '#fff' : theme.text }}>
                        {n} أسئلة
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {notice ? (
                  <View style={{ backgroundColor: '#ecfdf5', borderColor: '#10b981', borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 12 }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#065f46', textAlign: 'right' }}>{notice}</Text>
                  </View>
                ) : null}

                <View style={{ gap: 8, marginTop: 14 }}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]}
                    onPress={handleCreateAssignment}
                  >
                    <AppIcon name="checkCircle" size={16} color="#fff" />
                    <Text style={styles.primaryBtnText}>إنشاء الواجب وتوليد كود للطلاب</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: '#0F172A' }]}
                    onPress={() => {
                      onClose();
                      if (onCreateTeacherRoom) onCreateTeacherRoom({ system: sysKey, grade: gradeId, subject: subjId });
                    }}
                  >
                    <AppIcon name="rocket" size={16} color="#fb923c" />
                    <Text style={[styles.primaryBtnText, { color: '#fb923c' }]}>
                      فتح غرفة اختبار حية مباشرة الآن لطلابي
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          ) : (
            <View style={{ gap: 12 }}>
              {assignments.length === 0 ? (
                <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', padding: 28 }]}>
                  <AppIcon name="book" size={32} color={theme.muted} />
                  <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, marginTop: 10 }}>
                    لم تُنشئ واجبات بعد
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 4 }}>
                    أنشئ أول واجب أو اختبار لطلابك من التبويب الأول وتابع درجاتهم هنا فورًا.
                  </Text>
                </View>
              ) : (
                assignments.map((item) => {
                  const avg = item.submissions.length > 0
                    ? Math.round(item.submissions.reduce((a, b) => a + b.score, 0) / item.submissions.length)
                    : null;
                  return (
                    <View key={item.id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <TouchableOpacity
                          style={{ backgroundColor: theme.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}
                          onPress={() => handleShareCode(item)}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>مشاركة الكود</Text>
                        </TouchableOpacity>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>{item.title}</Text>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>
                            الكود: {item.code} • {item.subjName} • {avg !== null ? `متوسط الدرجات: ${avg}%` : 'في انتظار تسليم الطلاب'}
                          </Text>
                        </View>
                      </View>

                      <View style={{ gap: 6, marginTop: 12 }}>
                        {item.submissions.length === 0 ? (
                          <View style={[styles.subRow, { backgroundColor: theme.cardSoft, borderColor: theme.border, justifyContent: 'center' }]}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'center' }}>
                              لم يسلّم أي طالب بعد — شارك الكود ({item.code}) مع طلابك لمتابعة نتائجهم الحقيقية هنا.
                            </Text>
                          </View>
                        ) : (
                          item.submissions.map((sub, idx) => (
                            <View
                              key={idx}
                              style={[styles.subRow, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '900', color: sub.score >= 85 ? '#059669' : theme.primary }}>
                                {sub.score}%
                              </Text>
                              <View style={{ alignItems: 'flex-end' }}>
                                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>{sub.student}</Text>
                                <Text style={{ fontSize: 12, color: theme.muted }}>نقطة تحتاج مراجعة: {sub.weakLesson}</Text>
                              </View>
                            </View>
                          ))
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 14 },
  closeBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tabsRow: { flexDirection: 'row', padding: 10, gap: 8, borderBottomWidth: 1 },
  tabPill: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  scroll: { width: '100%', maxWidth: 820, alignSelf: 'center', padding: 14, gap: 12, paddingBottom: 30 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  secTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right', marginBottom: 8 },
  lbl: { fontSize: 12, fontWeight: '800', textAlign: 'right', marginTop: 10, marginBottom: 6 },
  chipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 },
  primaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '900' },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
