import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';

function LessonActionSheetModal({
  theme,
  visible,
  lesson = null,
  subjectName = '',
  progress = null,
  homeworkCount = 25,
  examCount = 10,
  onOpenTutor,
  onStartHomework,
  onStartExam,
  onDownloadHomeworkPdf,
  onDownloadExamPdf,
  onClose,
}) {
  if (!lesson) return null;
  const hwDone = Boolean(progress?.homeworkDone);
  const examPassed = Boolean(progress?.examPassed);
  const hwScore = progress?.homeworkScore;
  const examScore = progress?.examScore;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <AppIcon name="close" size={16} color={theme.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
                {lesson.lessonTitle || lesson.title}
              </Text>
              <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
                {subjectName} • مسار الدرس من 3 خطوات
              </Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                onClose();
                if (onOpenTutor) onOpenTutor(lesson);
              }}
              style={[styles.stepRow, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}
            >
              <AppIcon name="chevronLeft" size={16} color={theme.primary} />
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: theme.text }]}>1. شرح الدرس مع سَند AI</Text>
                <Text style={[styles.stepSub, { color: theme.muted }]}>سبورة ذكية + صوت + 3 مودات شرح</Text>
              </View>
              <View style={[styles.numBadge, { backgroundColor: '#7C3AED' }]}>
                <Text style={styles.numText}>1</Text>
              </View>
            </TouchableOpacity>

            <View style={{ gap: 6 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  onClose();
                  if (onStartHomework) onStartHomework(lesson);
                }}
                style={[styles.stepRow, { backgroundColor: theme.cardSoft, borderColor: hwDone ? '#10B981' : theme.border }]}
              >
                <View style={styles.badgeWrap}>
                  {hwDone ? (
                    <Text style={[styles.doneTag, { color: '#059669' }]}>مكتمل {hwScore}% ✓</Text>
                  ) : (
                    <AppIcon name="chevronLeft" size={16} color={theme.muted} />
                  )}
                </View>
                <View style={styles.stepTextCol}>
                  <Text style={[styles.stepTitle, { color: theme.text }]}>
                    2. واجب الدرس ({homeworkCount} سؤال)
                  </Text>
                  <Text style={[styles.stepSub, { color: theme.muted }]}>تصحيح فوري مع شرح كل إجابة وتحليل الثغرات</Text>
                </View>
                <View style={[styles.numBadge, { backgroundColor: '#0891B2' }]}>
                  <Text style={styles.numText}>2</Text>
                </View>
              </TouchableOpacity>
              {onDownloadHomeworkPdf && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onDownloadHomeworkPdf(lesson)}
                  style={[styles.pdfPill, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}
                >
                  <Text style={[styles.pdfPillText, { color: theme.primary }]}>تحميل الواجب قبل الحل PDF 📄</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={{ gap: 6 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  onClose();
                  if (onStartExam) onStartExam(lesson);
                }}
                style={[styles.stepRow, { backgroundColor: theme.cardSoft, borderColor: examPassed ? '#10B981' : theme.border }]}
              >
                <View style={styles.badgeWrap}>
                  {examPassed ? (
                    <Text style={[styles.doneTag, { color: '#059669' }]}>ناجح {examScore}% ✓</Text>
                  ) : (
                    <AppIcon name="chevronLeft" size={16} color={theme.muted} />
                  )}
                </View>
                <View style={styles.stepTextCol}>
                  <Text style={[styles.stepTitle, { color: theme.text }]}>
                    3. امتحان الانتقال ({examCount} أسئلة)
                  </Text>
                  <Text style={[styles.stepSub, { color: theme.muted }]}>مطلوب 70% لفتح المستوى التالي</Text>
                </View>
                <View style={[styles.numBadge, { backgroundColor: '#059669' }]}>
                  <Text style={styles.numText}>3</Text>
                </View>
              </TouchableOpacity>
              {onDownloadExamPdf && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onDownloadExamPdf(lesson)}
                  style={[styles.pdfPill, { backgroundColor: theme.successSoft, borderColor: theme.emerald || '#10B981' }]}
                >
                  <Text style={[styles.pdfPillText, { color: theme.emerald || '#047857' }]}>تحميل الامتحان PDF 📄</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 12, 34, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  closeBtn: { width: 34, height: 34, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15.5, fontWeight: '900', textAlign: 'right', lineHeight: 23 },
  sub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  stepTextCol: { flex: 1, alignItems: 'flex-end', gap: 2 },
  stepTitle: { fontSize: 13.5, fontWeight: '900', textAlign: 'right' },
  stepSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  numBadge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  badgeWrap: { minWidth: 22, alignItems: 'flex-start' },
  doneTag: { fontSize: 12, fontWeight: '900' },
  pdfPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pdfPillText: { fontSize: 12, fontWeight: '800' },
});

export default React.memo(LessonActionSheetModal);
