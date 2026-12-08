import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { getTracksForGrade, getWorldMapFor } from '../data/curriculum';

const WEEK_DAYS = [
  { key: 'sat', label: 'السبت', focus: 'تأسيس وفهم (نحو + مادة علمية/أدبية)' },
  { key: 'sun', label: 'الأحد', focus: 'تطبيق ومسائل + بلاغة وقراءة' },
  { key: 'mon', label: 'الاثنين', focus: 'دروس جديدة + مراجعة سريعة' },
  { key: 'tue', label: 'الثلاثاء', focus: 'تعمّق وحل تدريبات الكتاب' },
  { key: 'wed', label: 'الأربعاء', focus: 'ربط الوحدات + أدب ونصوص' },
  { key: 'thu', label: 'الخميس', focus: 'امتحان شامل أسبوعي على الوحدات' },
];

const REMINDER_TIMES = ['4:00 عصراً', '6:00 مساءً', '8:00 مساءً', '10:00 مساءً'];

export default function StudyPlanModal({
  theme,
  visible,
  user,
  studyPlan,
  isOnboarding = false,
  onSavePlan,
  onStartLesson,
  onClose,
}) {
  const tracks = getTracksForGrade(user.system, user.grade);
  const trackObj = tracks.find((t) => t.id === user.track) || tracks[0];
  const subjects = trackObj.subjects || [];

  const [selectedDay, setSelectedDay] = useState('sat');
  const [selectedSubjects, setSelectedSubjects] = useState(
    studyPlan?.selectedSubjects?.length ? studyPlan.selectedSubjects : subjects.slice(0, 2).map((s) => s.id)
  );
  const [selectedLessonIds, setSelectedLessonIds] = useState(studyPlan?.selectedLessonIds || []);
  const [startSubjectId, setStartSubjectId] = useState(subjects[0]?.id || 'arabic');
  const [startLessonId, setStartLessonId] = useState(studyPlan?.startLessonId || null);
  const [reminderEnabled, setReminderEnabled] = useState(studyPlan?.reminderEnabled ?? true);
  const [reminderTime, setReminderTime] = useState(studyPlan?.reminderTime || '6:00 مساءً');

  const startSubjectLessons = useMemo(() => {
    const wm = getWorldMapFor(user.system, user.grade, startSubjectId, []);
    const flat = [];
    wm.regions.forEach((reg) => {
      reg.lessons.forEach((ls) => {
        flat.push({ ...ls, regionTitle: reg.unitTitle });
      });
    });
    return flat;
  }, [user.system, user.grade, startSubjectId]);

  // Official MOE default weekly distribution mapped to the student's actual subjects
  const defaultWeeklySchedule = useMemo(() => {
    return WEEK_DAYS.map((d, idx) => {
      const s1 = subjects[idx % subjects.length];
      const s2 = subjects[(idx + 1) % subjects.length];
      const arabicBranch =
        idx % 3 === 0 ? ' (نحو + قراءة)' : idx % 3 === 1 ? ' (بلاغة + نصوص)' : ' (أدب + تطبيقات)';
      return {
        ...d,
        pair: [
          s1 ? `${s1.name}${s1.id === 'arabic' ? arabicBranch : ''}` : '',
          s2 && s2.id !== s1?.id ? `${s2.name}${s2.id === 'arabic' ? arabicBranch : ''}` : '',
        ].filter(Boolean),
      };
    });
  }, [subjects]);

  // Available lessons for the subjects the student picked for today
  const todayLessons = useMemo(() => {
    const out = [];
    selectedSubjects.forEach((sid) => {
      const subjObj = subjects.find((s) => s.id === sid);
      if (!subjObj) return;
      const wm = getWorldMapFor(user.system, user.grade, sid, []);
      wm.regions.slice(0, 2).forEach((reg) => {
        reg.lessons.slice(0, 2).forEach((ls) => {
          out.push({
            ...ls,
            subjectId: sid,
            subjectName: subjObj.name,
          });
        });
      });
    });
    return out;
  }, [selectedSubjects, subjects, user.system, user.grade]);

  const toggleSubject = (sid) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(sid)) {
        if (prev.length === 1) return prev; // Keep at least 1 subject
        return prev.filter((x) => x !== sid);
      }
      return [...prev, sid];
    });
  };

  const toggleLesson = (lid) => {
    setSelectedLessonIds((prev) =>
      prev.includes(lid) ? prev.filter((x) => x !== lid) : [...prev, lid]
    );
  };

  const handleSave = () => {
    const pickedLessons = todayLessons.filter((l) => selectedLessonIds.includes(l.id));
    // If student chose a custom starting lesson (e.g. joined late), unlock everything up to that lesson!
    const priorCompletedIds = [];
    if (startLessonId) {
      const idx = startSubjectLessons.findIndex((x) => x.id === startLessonId);
      if (idx > 0) {
        for (let i = 0; i < idx; i++) {
          priorCompletedIds.push(startSubjectLessons[i].id);
        }
      }
    }
    const chosenStartObj = startSubjectLessons.find((x) => x.id === startLessonId);
    onSavePlan(
      {
        selectedSubjects,
        selectedLessonIds,
        startSubjectId,
        startLessonId,
        startLessonLabel: chosenStartObj ? chosenStartObj.title : null,
        selectedLessonNames: (pickedLessons.length ? pickedLessons : todayLessons.slice(0, 2)).map(
          (l) => `${l.subjectName}: ${l.title}`
        ),
        reminderEnabled,
        reminderTime,
      },
      priorCompletedIds
    );
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft }]}>
            <AppIcon name="close" size={18} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {isOnboarding ? 'أهلاً يا بطل! خصّص خطة مذاكرتك الآن' : 'جدول المذاكرة ونقطة البداية'}
            </Text>
            <Text style={[styles.headerSub, { color: theme.muted }]}>
              اختر موادك وحدّد الدرس الذي تريد أن تبدأ منه (يمكنك التعديل في أي وقت)
            </Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: theme.primaryBright }]}>
            <AppIcon name="calendar" size={20} color="#fff" />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 0. Custom Starting Lesson (للطلاب الذين يبدأون من درس معين) */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.primaryBright, borderWidth: 1.5 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>
              تحديد نقطة البداية الخاصة بك (لو بدأت متأخر أو عندك نظامك الخاص)
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right', marginBottom: 8 }}>
              اختر المادة ثم اضغط على الدرس الذي تريد أن تبدأ منه على خريطة العالم:
            </Text>
            <View style={[styles.chipsWrap, { marginBottom: 10 }]}>
              {subjects.map((s) => {
                const active = startSubjectId === s.id;
                return (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? '#0F172A' : theme.cardSoft,
                        borderColor: active ? '#0F172A' : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setStartSubjectId(s.id);
                      setStartLessonId(null);
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fb923c' : theme.text }}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.chipsWrap}>
              {startSubjectLessons.map((ls, idx) => {
                const isChosen = startLessonId === ls.id || (!startLessonId && idx === 0);
                return (
                  <TouchableOpacity
                    key={ls.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isChosen ? theme.primarySoft : theme.cardSoft,
                        borderColor: isChosen ? theme.primaryBright : theme.border,
                      },
                    ]}
                    onPress={() => setStartLessonId(ls.id)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: isChosen ? theme.primary : theme.text }}>
                      {idx + 1}. {ls.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 1. Multi-Subject Selector for Today */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>1. اختر المواد المطلوبة لمذاكرة اليوم (أكثر من مادة)</Text>
            <View style={styles.chipsWrap}>
              {subjects.map((s) => {
                const active = selectedSubjects.includes(s.id);
                return (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.primaryBright : theme.cardSoft,
                        borderColor: active ? theme.primaryBright : theme.border,
                      },
                    ]}
                    onPress={() => toggleSubject(s.id)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                      {active ? `✓ ${s.name}` : s.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 2. Student Lesson Picker */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>
              2. حدّد الدروس التي ستذاكرها اليوم (أو ابدأ أي درس مباشرة)
            </Text>
            <View style={{ gap: 8 }}>
              {todayLessons.map((ls) => {
                const checked = selectedLessonIds.includes(ls.id);
                return (
                  <View
                    key={ls.id}
                    style={[
                      styles.lessonRow,
                      {
                        backgroundColor: checked ? theme.primarySoft : theme.cardSoft,
                        borderColor: checked ? theme.primaryBright : theme.border,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={[styles.miniPlayBtn, { backgroundColor: theme.primaryBright }]}
                      onPress={() => {
                        onClose();
                        onStartLesson(ls);
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>ابدأ</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}
                      onPress={() => toggleLesson(ls.id)}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, textAlign: 'right' }}>
                        {ls.title}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>
                        {ls.subjectName} • {ls.unitTitle}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => toggleLesson(ls.id)}>
                      <AppIcon
                        name={checked ? 'checkCircle' : 'compass'}
                        size={20}
                        color={checked ? theme.primary : theme.muted}
                      />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          {/* 3. Official MOE Default Weekly Distribution */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>
              3. الخطة الأسبوعية الافتراضية (توزيع منهج الوزارة)
            </Text>
            <View style={{ gap: 8 }}>
              {defaultWeeklySchedule.map((day) => {
                const isSel = selectedDay === day.key;
                return (
                  <TouchableOpacity
                    key={day.key}
                    style={[
                      styles.dayRow,
                      {
                        backgroundColor: isSel ? theme.primarySoft : theme.cardSoft,
                        borderColor: isSel ? theme.primaryBright : theme.border,
                      },
                    ]}
                    onPress={() => setSelectedDay(day.key)}
                  >
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>
                        {day.label} • {day.pair.join(' + ')}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
                        {day.focus}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 4. Daily Reminder Settings */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <TouchableOpacity
                style={[
                  styles.togglePill,
                  { backgroundColor: reminderEnabled ? '#10b981' : theme.cardSoft },
                ]}
                onPress={() => setReminderEnabled((v) => !v)}
              >
                <Text style={{ color: reminderEnabled ? '#fff' : theme.muted, fontSize: 12, fontWeight: '900' }}>
                  {reminderEnabled ? 'مفعّل ✓' : 'متوقف'}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.secTitle, { color: theme.text, marginBottom: 0 }]}>
                4. التذكير اليومي بالدروس والأسئلة
              </Text>
            </View>
            {reminderEnabled && (
              <View style={styles.chipsWrap}>
                {REMINDER_TIMES.map((t) => {
                  const active = reminderTime === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.cardSoft,
                          borderColor: active ? theme.primaryBright : theme.border,
                        },
                      ]}
                      onPress={() => setReminderTime(t)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? theme.primary : theme.text }}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: theme.primaryBright }]}
            onPress={handleSave}
          >
            <AppIcon name="checkCircle" size={17} color="#fff" />
            <Text style={styles.saveBtnText}>حفظ جدول مذاكرتي وتفعيل التذكير اليومي</Text>
          </TouchableOpacity>
        </View>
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
  closeBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  headerSub: { fontSize: 12, fontWeight: '700' },
  scroll: { width: '100%', maxWidth: 780, alignSelf: 'center', padding: 14, gap: 12, paddingBottom: 24 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  secTitle: { fontSize: 14, fontWeight: '900', textAlign: 'right', marginBottom: 10 },
  chipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  miniPlayBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  dayRow: { borderRadius: 12, borderWidth: 1, padding: 10 },
  togglePill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  footer: { padding: 14, borderTopWidth: 1 },
  saveBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '900' },
});
