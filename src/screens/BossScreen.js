import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { QuestionSkeleton } from '../components/Skeleton';
import { AR_STRINGS } from '../i18n/strings.ar';
import { getBossExamFor, ensureSubjectBankLoaded, isSubjectBankReady } from '../data/curriculum';
import { fetchFriendsAndLeaders } from '../services/appBackend';

export default function BossScreen({
  theme,
  user,
  subject,
  xp = 0,
  coins,
  bossHp,
  onHitBoss,
  onBack,
}) {
  const [fighting, setFighting] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [examSeed, setExamSeed] = useState(0);
  const [feedback, setFeedback] = useState(null); // { selectedIdx, isCorrect }
  const [realLeaders, setRealLeaders] = useState([]);

  useEffect(() => {
    let active = true;
    fetchFriendsAndLeaders({ myUser: user }).then((res) => {
      if (active && Array.isArray(res?.gradeLeaders)) {
        setRealLeaders(res.gradeLeaders.slice(0, 5));
      }
    });
    return () => { active = false; };
  }, [user?.grade]);

  const [bankReadyVersion, setBankReadyVersion] = useState(0);
  const bankReady = bankReadyVersion >= 0 && isSubjectBankReady(user.grade, subject);

  useEffect(() => {
    let active = true;
    if (!isSubjectBankReady(user.grade, subject)) {
      ensureSubjectBankLoaded(user.system, user.grade, subject).then(() => {
        if (active) setBankReadyVersion((v) => v + 1);
      });
    }
    return () => { active = false; };
  }, [user.system, user.grade, subject]);

  const exam = useMemo(
    () => (bankReady ? getBossExamFor(user.system, user.grade, subject) : { badge: '', title: '', desc: '', questions: [] }),
    [bankReady, user.system, user.grade, subject, examSeed]
  );
  const bq = exam.questions[qIdx] || exam.questions[0];
  const hpPercent = Math.round((bossHp / 1000) * 100);

  const handleAnswer = (idx) => {
    if (feedback) return;
    const isCorrect = idx === bq.ans;
    onHitBoss(isCorrect);
    setFeedback({ selectedIdx: idx, isCorrect });
  };

  const handleNextBossQuestion = () => {
    setFeedback(null);
    if (qIdx + 1 >= exam.questions.length) {
      setQIdx(0);
      setExamSeed((s) => s + 1);
    } else {
      setQIdx(qIdx + 1);
    }
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={[styles.coinPill, { backgroundColor: theme.mode === 'dark' ? theme.primaryBright : theme.amberSoft }]}>
          <Text style={[styles.coinText, { color: theme.mode === 'dark' ? '#052e16' : '#78350f' }]}>{coins}</Text>
          <AppIcon name="coin" size={16} color={theme.mode === 'dark' ? '#052e16' : '#92400e'} />
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.topSub, { color: theme.muted }]}>تحدّي الأسبوع</Text>
          <Text style={[styles.topTitle, { color: theme.text }]}>الامتحان الشامل</Text>
        </View>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={fighting ? () => setFighting(false) : onBack}
        >
          <AppIcon name="arrowRight" size={18} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {!bankReady ? (
          <View style={{ gap: 12, paddingVertical: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, textAlign: 'center' }}>
              {AR_STRINGS.loading.loadingBank}
            </Text>
            <QuestionSkeleton theme={theme} />
          </View>
        ) : (
        <>
        {/* Main Boss Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.liveRow}>
            <Text style={[styles.mutedSmall, { color: theme.muted }]}>ينتهي خلال 3 ساعات</Text>
            <View style={[styles.liveBadge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.liveText, { color: theme.primary }]}>● مباشر الآن</Text>
            </View>
          </View>

          <View style={[styles.bossCircle, { borderColor: theme.primaryBright, backgroundColor: theme.mode === 'dark' ? theme.primarySoft : '#ffffff' }]}>
            <AppIcon name={theme.mode === 'dark' ? 'crown' : 'flask'} size={36} color={theme.primary} />
          </View>

          <Text style={[styles.blueLabel, { color: theme.blue }]}>{exam.badge}</Text>
          <Text style={[styles.bossTitle, { color: theme.text }]}>{exam.title}</Text>
          <Text style={[styles.bossDesc, { color: theme.muted }]}>
            {exam.desc}
          </Text>

          <View style={[styles.hpBox, { backgroundColor: theme.cardSoft }]}>
            <View style={styles.hpHeader}>
              <Text style={[styles.hpPct, { color: theme.primary }]}>{hpPercent}%</Text>
              <Text style={[styles.hpLabel, { color: theme.muted }]}>المتبقي من الشامل</Text>
            </View>
            <View style={[styles.hpTrack, { backgroundColor: theme.border }]}>
              <View style={[styles.hpFill, { width: `${hpPercent}%`, backgroundColor: theme.primaryBright }]} />
            </View>
            <View style={styles.hpFooter}>
              <Text style={[styles.mutedSmall, { color: theme.muted }]}>رصيدك: {xp.toLocaleString('en-US')} XP</Text>
              <Text style={[styles.mutedSmall, { color: theme.muted }]}>
                {`السؤال ${Math.min(qIdx + 1, exam.questions.length)} من ${exam.questions.length}`}
              </Text>
            </View>
          </View>
        </View>

        {!fighting ? (
          <>
            {/* 3 Stat Cards */}
            <View style={styles.statsRow}>
              <View style={[styles.miniStat, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <AppIcon name="timer" size={20} color="#78716c" />
                <Text style={[styles.miniLbl, { color: theme.muted }]}>الوقت</Text>
                <Text style={[styles.miniVal, { color: theme.text }]}>12 د</Text>
              </View>
              <View style={[styles.miniStat, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <AppIcon name="zap" size={20} color={theme.primary} />
                <Text style={[styles.miniLbl, { color: theme.muted }]}>المكافأة</Text>
                <Text style={[styles.miniVal, { color: theme.text }]}>+250 XP</Text>
              </View>
              <View style={[styles.miniStat, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <AppIcon name="help" size={20} color={theme.blue} />
                <Text style={[styles.miniLbl, { color: theme.muted }]}>الأسئلة</Text>
                <Text style={[styles.miniVal, { color: theme.text }]}>15</Text>
              </View>
            </View>

            {/* Real Grade Leaders Card (Zero Fake Names) */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.leadersHead}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>أوائل صفك الحقيقيون</Text>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.leadersTitle, { color: theme.text }]}>أوائل الشامل الآن</Text>
                  <Text style={[styles.mutedSmall, { color: theme.muted }]}>ترتيب الطلاب المسجّلين في صفك</Text>
                </View>
              </View>

              {realLeaders.length > 0 ? (
                realLeaders.map((ld, idx) => (
                  <View
                    key={ld.id || idx}
                    style={[
                      styles.leaderRow,
                      {
                        backgroundColor: ld.isMe ? theme.primarySoft : theme.cardSoft,
                        borderWidth: ld.isMe ? 1.5 : 0,
                        borderColor: ld.isMe ? theme.primaryBright : 'transparent',
                        marginTop: idx === 0 ? 0 : 8,
                      },
                    ]}
                  >
                    <AppIcon
                      name={idx === 0 ? 'crown' : ld.isMe ? 'pulse' : 'star'}
                      size={18}
                      color={idx === 0 ? '#854d0e' : theme.primary}
                    />
                    <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                      <Text style={[styles.leaderName, { color: theme.text }]}>
                        {ld.name} {ld.isMe ? <Text style={{ color: theme.primary }}>(أنت)</Text> : null}
                      </Text>
                      <Text style={[styles.mutedSmall, { color: theme.muted }]}>
                        {(ld.xp || 0).toLocaleString('en-US')} XP • {ld.gov}
                      </Text>
                    </View>
                    <Text style={[styles.rankNum, { color: idx === 0 ? '#854d0e' : theme.primary }]}>
                      0{idx + 1}
                    </Text>
                  </View>
                ))
              ) : (
                <View
                  style={[
                    styles.leaderRow,
                    {
                      backgroundColor: theme.primarySoft,
                      borderWidth: 1.5,
                      borderColor: theme.primaryBright,
                    },
                  ]}
                >
                  <AppIcon name="crown" size={18} color={theme.primary} />
                  <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                    <Text style={[styles.leaderName, { color: theme.text }]}>
                      {user.name} <Text style={{ color: theme.primary }}>(أنت)</Text>
                    </Text>
                    <Text style={[styles.mutedSmall, { color: theme.muted }]}>
                      {xp.toLocaleString('en-US')} XP • متصدر صفك الآن
                    </Text>
                  </View>
                  <Text style={[styles.rankNum, { color: theme.primary }]}>01</Text>
                </View>
              )}
            </View>
          </>
        ) : (
          /* Active Boss Question Panel */
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.liveBadge, { backgroundColor: theme.blueSoft, alignSelf: 'flex-end', marginBottom: 8 }]}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.blue }}>{bq.tag}</Text>
            </View>
            <Text style={[styles.questionText, { color: theme.text }]}>{bq.q}</Text>
            <View style={{ gap: 8, marginTop: 12 }}>
              {bq.opts.map((opt, idx) => {
                const isSelected = feedback?.selectedIdx === idx;
                const isRightOpt = idx === bq.ans;
                let optBg = theme.cardSoft;
                let optBorder = theme.border;
                if (feedback) {
                  if (isRightOpt) {
                    optBg = '#ecfdf5';
                    optBorder = '#10b981';
                  } else if (isSelected && !feedback.isCorrect) {
                    optBg = '#fef2f2';
                    optBorder = '#ef4444';
                  }
                }
                return (
                  <TouchableOpacity
                    key={idx}
                    disabled={Boolean(feedback)}
                    style={[
                      styles.optBtn,
                      { backgroundColor: optBg, borderColor: optBorder, borderWidth: feedback && (isRightOpt || isSelected) ? 1.5 : 1 },
                    ]}
                    onPress={() => handleAnswer(idx)}
                  >
                    <Text style={[styles.optText, { color: theme.text }]}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {feedback ? (
              <View
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  backgroundColor: feedback.isCorrect ? '#ecfdf5' : '#fef2f2',
                  borderColor: feedback.isCorrect ? '#10b981' : '#ef4444',
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '900',
                    textAlign: 'right',
                    color: feedback.isCorrect ? '#065f46' : '#9f1239',
                  }}
                >
                  {feedback.isCorrect ? 'عااااش يا بطل! إجابتك صح 100% (+60 XP)' : 'ولا يهمك يا بطل! اعرف الصح وثبّت المعلومة'}
                </Text>

                <Text style={{ fontSize: 13, fontWeight: '900', textAlign: 'right', color: '#065f46' }}>
                  الإجابة الصحيحة هي: {bq.opts[bq.ans]}
                </Text>

                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    textAlign: 'right',
                    lineHeight: 22,
                    color: feedback.isCorrect ? '#047857' : '#9f1239',
                  }}
                >
                  {feedback.isCorrect
                    ? `الشرح والتوضيح: ${bq.hint || 'إجابة صحيحة وفق القاعدة الأساسية للدرس.'}`
                    : `ليه خطأ والصح كده؟ ${bq.hint || 'راجع القاعدة الأساسية للدرس لتثبيت الإجابة الصحيحة.'}`}
                </Text>

                <TouchableOpacity
                  style={[styles.ctaBtn, { backgroundColor: theme.primaryBright, marginTop: 6 }]}
                  onPress={handleNextBossQuestion}
                >
                  <Text style={styles.ctaText}>السؤال التالي</Text>
                  <AppIcon name="arrowLeft" size={16} color="#29150a" />
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}
        </>
        )}
      </ScrollView>

      {!fighting && (
        <View style={[styles.bottomCtaWrap, { backgroundColor: theme.bg }]}>
          <TouchableOpacity
            style={[styles.ctaBtn, { backgroundColor: theme.primaryBright }]}
            onPress={() => setFighting(true)}
          >
            <Text style={styles.ctaText}>هل أنت مستعد يا بطل؟ ابدأ الشامل الآن</Text>
            <AppIcon name="play" size={16} color="#29150a" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topSub: { fontSize: 12, fontWeight: '700' },
  topTitle: { fontSize: 17, fontWeight: '900' },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  coinText: { fontSize: 13, fontWeight: '900' },
  scroll: { width: '100%', maxWidth: 780, alignSelf: 'center', padding: 14, paddingBottom: 90, gap: 12 },
  card: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  liveRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  liveBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  liveText: { fontSize: 12, fontWeight: '800' },
  mutedSmall: { fontSize: 12, fontWeight: '600' },
  bossCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 3,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  blueLabel: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  bossTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 2 },
  bossDesc: { fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 14 },
  hpBox: { borderRadius: 14, padding: 12 },
  hpHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  hpPct: { fontSize: 12, fontWeight: '900' },
  hpLabel: { fontSize: 12, fontWeight: '700' },
  hpTrack: { height: 9, borderRadius: 999, overflow: 'hidden' },
  hpFill: { height: '100%', borderRadius: 999 },
  hpFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  statsRow: { flexDirection: 'row', gap: 10 },
  miniStat: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    gap: 3,
  },
  miniLbl: { fontSize: 12, fontWeight: '700' },
  miniVal: { fontSize: 15, fontWeight: '900' },
  leadersHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  leadersTitle: { fontSize: 15, fontWeight: '900' },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  leaderName: { fontSize: 14, fontWeight: '800' },
  rankNum: { fontSize: 15, fontWeight: '900' },
  questionText: { fontSize: 16, fontWeight: '900', textAlign: 'right' },
  optBtn: { borderRadius: 14, padding: 14, borderWidth: 1, alignItems: 'flex-end' },
  optText: { fontSize: 14, fontWeight: '700' },
  bottomCtaWrap: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 },
  ctaBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
  },
  ctaText: { color: '#052e16', fontSize: 16, fontWeight: '900' },
});
