import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { QuestionSkeleton } from '../components/Skeleton';
import {
  Button,
  Badge,
  ProgressBar,
  BottomSheet,
  ConfettiBurst,
} from '../components/ui';
import { AR_STRINGS } from '../i18n/strings.ar';
import { TYPE_SCALE } from '../design/tokens';
import { formatFormulaText } from '../utils/formulaText';
import { triggerSelectionHaptic, triggerAnswerFeedback } from '../services/feedbackFx';
import {
  CATEGORY_AVATARS,
  getTracksForGrade,
  getQuestionsFor,
  ensureSubjectBankLoaded,
  isSubjectBankReady,
} from '../data/curriculum';
import { syncRoomState } from '../services/appBackend';

const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د'];
const HERO_PRAISE = [
  'عااااش يا بطل! إجابتك صح 100%',
  'برافو عليك يا وحش! مستواك في العالي',
  'جامد يا بطل! كمّل بنفس الحماس',
  'إجابة نموذجية يا نجم! كسبت النقاط',
];

export default function ArenaScreen({
  theme,
  user,
  subject,
  isBlitz,
  stageFilter,
  activeRoom,
  bonusHints,
  bonusFreezes,
  fxSettings = { haptics: true, sound: true, confetti: true },
  onChangeFxSettings,
  onSolvedQuestion,
  onWrongQuestion,
  onWin,
  onExit,
}) {
  const [bankReady, setBankReady] = useState(() => isSubjectBankReady(user.grade, subject));
  const [reduceMotion, setReduceMotion] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!isSubjectBankReady(user.grade, subject)) {
      ensureSubjectBankLoaded(user.system, user.grade, subject).then(() => {
        if (active) setBankReady(true);
      });
    }
    return () => {
      active = false;
    };
  }, [user.system, user.grade, subject]);

  const questions = useMemo(
    () =>
      bankReady
        ? getQuestionsFor(user.system, user.grade, subject, {
            unitFilter: stageFilter?.unitFilter || null,
            lessonFilter: stageFilter?.lessonFilter || null,
            difficultyFilter: stageFilter?.difficultyFilter || null,
            count: stageFilter?.isUnitExam ? 10 : isBlitz ? 5 : stageFilter?.lessonFilter ? 6 : 10,
            seed: activeRoom?.seed || null,
          })
        : [],
    [bankReady, user.system, user.grade, subject, isBlitz, stageFilter, activeRoom?.seed]
  );

  const tracksList = getTracksForGrade(user.system, user.grade);
  const track = tracksList.find((t) => t.id === user.track) || tracksList[0];
  const subjName = track.subjects.find((s) => s.id === subject)?.name || 'المادة';
  const myIcon = CATEGORY_AVATARS[user.avatarType || 'science']?.iconName || 'atom';
  const myId = user.id || user.identifier || 'me';

  const [readyStarted, setReadyStarted] = useState(Boolean(activeRoom));
  const [lockIdx, setLockIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(isBlitz ? 180 : 900);
  const [frozen, setFrozen] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(2 + bonusHints);
  const [freezesLeft, setFreezesLeft] = useState(1 + bonusFreezes);
  const [showHint, setShowHint] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [keypadVal, setKeypadVal] = useState('');
  const [textAnswer, setTextAnswer] = useState('');
  const [seqItems, setSeqItems] = useState([]);

  const initialPlayers = useMemo(() => {
    if (activeRoom && Array.isArray(activeRoom.players) && activeRoom.players.length > 0) {
      return activeRoom.players.map((rp) => ({
        id: rp.id,
        name: rp.id === myId ? `${rp.name.split(' ')[0]} (أنت)` : rp.name.split(' ')[0],
        iconName: CATEGORY_AVATARS[rp.avatarType || 'science']?.iconName || 'student',
        score: rp.score || 0,
        me: rp.id === myId,
        isReal: true,
      }));
    }
    return [
      { id: myId, name: `${user.name.split(' ')[0]} (أنت)`, iconName: myIcon, score: 0, me: true, isReal: true },
    ];
  }, [activeRoom, myId, myIcon, user.name]);

  const [players, setPlayers] = useState(initialPlayers);
  const [roundResult, setRoundResult] = useState(null);
  const [arenaNotice, setArenaNotice] = useState('');

  const showNotice = (msg) => setArenaNotice(msg);

  useEffect(() => {
    if (!arenaNotice) return undefined;
    const t = setTimeout(() => setArenaNotice(''), 3500);
    return () => clearTimeout(t);
  }, [arenaNotice]);

  // Live poll real multiplayer room scores every 3 seconds
  useEffect(() => {
    if (!activeRoom?.code || !readyStarted) return undefined;
    let active = true;
    const poll = setInterval(() => {
      syncRoomState(activeRoom.code, {}).then((rm) => {
        if (!active || !rm || !Array.isArray(rm.players)) return;
        setPlayers((prev) =>
          rm.players.map((rp) => {
            const isMe = rp.id === myId;
            const localMe = isMe ? prev.find((x) => x.me) : null;
            return {
              id: rp.id,
              name: isMe ? `${rp.name.split(' ')[0]} (أنت)` : rp.name.split(' ')[0],
              iconName: CATEGORY_AVATARS[rp.avatarType || 'science']?.iconName || 'student',
              score: isMe ? Math.max(localMe?.score || 0, rp.score || 0) : rp.score || 0,
              me: isMe,
              isReal: true,
            };
          })
        );
      });
    }, 3000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [activeRoom?.code, readyStarted, myId]);

  const q = questions[lockIdx];
  const hasQuestion = Boolean(q);

  useEffect(() => {
    if (!readyStarted || !hasQuestion) return undefined;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (frozen || roundResult) return prev;
        if (prev <= 1) {
          clearInterval(timer);
          onExit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [frozen, roundResult, readyStarted, hasQuestion, onExit]);

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const getCorrectAnswerLabel = () => {
    if (!q) return null;
    if (q.type === 'choice' && Array.isArray(q.options) && typeof q.correctIndex === 'number') {
      return formatFormulaText(q.options[q.correctIndex]);
    }
    if (q.type === 'keypad') return q.answer;
    if (q.type === 'sequence' && Array.isArray(q.correctOrder)) return q.correctOrder.join(' ← ');
    return null;
  };

  const fxEnabled = fxSettings.sound !== false || fxSettings.haptics !== false || fxSettings.confetti !== false;

  const handleToggleAllFx = () => {
    const nextVal = !fxEnabled;
    if (onChangeFxSettings) {
      onChangeFxSettings({ haptics: nextVal, sound: nextVal, confetti: nextVal });
    }
    showNotice(nextVal ? 'تم تفعيل المؤثرات (الصوت والاهتزاز والاحتفال).' : 'تم إيقاف المؤثرات الصوتية والحركية.');
  };

  const evaluateRound = (userCorrect) => {
    if (roundResult || !q) return;

    triggerAnswerFeedback(userCorrect, fxSettings);
    if (userCorrect && fxSettings.confetti !== false && !reduceMotion) {
      setConfettiKey((k) => k + 1);
    }

    const myGain = userCorrect ? 75 : 0;
    const myCoins = userCorrect ? 25 : 0;

    if (userCorrect) {
      onSolvedQuestion(myGain, myCoins);
    } else {
      onWrongQuestion({ subject: subjName, question: q.question, explain: q.hint });
    }

    const roundDetails = players.map((p) => {
      if (p.me) return { ...p, correct: userCorrect, gained: myGain };
      return { ...p, correct: null, gained: 0 };
    });

    const updatedPlayers = roundDetails.map((d) => ({
      id: d.id,
      name: d.name,
      iconName: d.iconName,
      me: d.me,
      isReal: true,
      score: d.score + d.gained,
    }));

    setPlayers(updatedPlayers);
    if (activeRoom?.code) {
      const meObj = updatedPlayers.find((p) => p.me);
      if (meObj) {
        syncRoomState(activeRoom.code, { playerScore: { id: myId, score: meObj.score } }).then((rm) => {
          if (rm && Array.isArray(rm.players)) {
            setPlayers((prev) =>
              prev.map((pl) => {
                if (pl.me) return pl;
                const remote = rm.players.find((r) => r.id === pl.id);
                return remote ? { ...pl, score: remote.score || 0 } : pl;
              })
            );
          }
        });
      }
    }
    setRoundResult({
      userCorrect,
      myGain,
      myCoins,
      details: roundDetails,
    });
  };

  const handleConfirmAnswer = () => {
    if (!q) return;
    if (q.type === 'choice') {
      if (selectedChoice === null) {
        showNotice('اختر إحدى الإجابات أولاً يا بطل.');
        return;
      }
      evaluateRound(selectedChoice === q.correctIndex);
    } else if (q.type === 'keypad') {
      if (!keypadVal) {
        showNotice('أدخل الرقم المطلوب أولاً يا بطل.');
        return;
      }
      evaluateRound(keypadVal === q.answer);
    } else if (q.type === 'sequence') {
      const currentSeq = seqItems.length > 0 ? seqItems : q.items || [];
      evaluateRound(currentSeq.every((v, i) => v === q.correctOrder[i]));
    } else if (q.type === 'textbook') {
      if (!textAnswer.trim()) {
        showNotice('اكتب إجابتك أولاً ثم اضغط تثبيت الإجابة.');
        return;
      }
      evaluateRound(true);
    }
  };

  const handleNextStep = () => {
    if (lockIdx + 1 >= questions.length) {
      const sorted = [...players].sort((a, b) => b.score - a.score);
      onWin(formatTime(timeLeft), sorted);
    } else {
      const nextQ = questions[lockIdx + 1];
      setLockIdx(lockIdx + 1);
      setSeqItems(nextQ?.type === 'sequence' && Array.isArray(nextQ.items) ? [...nextQ.items] : []);
      setKeypadVal('');
      setTextAnswer('');
      setSelectedChoice(null);
      setShowHint(false);
      setRoundResult(null);
    }
  };

  const moveSeq = (idx, dir) => {
    const base = seqItems.length > 0 ? seqItems : q?.items || [];
    const target = idx + dir;
    if (target < 0 || target >= base.length) return;
    const copy = [...base];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSeqItems(copy);
  };

  const useFreeze = () => {
    if (freezesLeft <= 0 || frozen) return;
    setFreezesLeft(freezesLeft - 1);
    setFrozen(true);
    showNotice('تم تجميد الوقت لمدة 30 ثانية! ركّز يا بطل.');
    setTimeout(() => setFrozen(false), 30000);
  };

  if (!bankReady) {
    return (
      <View style={[styles.wrap, { backgroundColor: theme.bg, justifyContent: 'center', padding: 20, gap: 14 }]}>
        <Text style={{ fontSize: TYPE_SCALE.body, fontWeight: '800', color: theme.text, textAlign: 'center' }}>
          {AR_STRINGS.loading.loadingBank}
        </Text>
        <QuestionSkeleton theme={theme} />
      </View>
    );
  }

  if (!q) {
    return (
      <View style={[styles.wrap, { backgroundColor: theme.bg, justifyContent: 'center', padding: 20 }]}>
        <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', gap: 12, padding: 24 }]}>
          <AppIcon name="book" size={34} color={theme.primary} />
          <Text style={{ fontSize: TYPE_SCALE.heading, fontWeight: '900', color: theme.text, textAlign: 'center' }}>
            لا توجد أسئلة متاحة حالياً في هذا القسم
          </Text>
          <Button theme={theme} label="العودة للرئيسية" onPress={onExit} style={{ width: '100%' }} />
        </View>
      </View>
    );
  }

  const topScore = Math.max(...players.map((p) => p.score));
  const progressPct = ((lockIdx + (roundResult ? 1 : 0)) / Math.max(1, questions.length)) * 100;
  const praiseText = HERO_PRAISE[lockIdx % HERO_PRAISE.length];
  const activeSeq = seqItems.length > 0 ? seqItems : q.items || [];

  if (!readyStarted) {
    return (
      <View style={[styles.wrap, { backgroundColor: theme.bg, justifyContent: 'center', padding: 20 }]}>
        <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', gap: 14, padding: 24 }]}>
          <View style={[styles.qIconBox, { backgroundColor: '#0F172A', width: 72, height: 72, borderRadius: 24, alignSelf: 'center' }]}>
            <AppIcon name="rocket" size={34} color="#F97316" />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text, textAlign: 'center' }}>
            هل أنت مستعد يا بطل؟
          </Text>
          <Text style={{ fontSize: TYPE_SCALE.bodySm, fontWeight: '700', color: theme.muted, textAlign: 'center', lineHeight: 24 }}>
            {stageFilter?.isUnitExam
              ? `امتحان شامل على الوحدة (${stageFilter.stageTitle || subjName}) — ${questions.length} أسئلة!`
              : stageFilter?.lessonFilter
              ? `تحدّي الدرس: ${stageFilter.stageTitle || stageFilter.lessonFilter} (${questions.length} أسئلة) — أكمله لفتح المحطة التالية على خريطة العالم!`
              : `تحدّي ${subjName} (${questions.length} أسئلة متدرّجة) — كل إجابة صح تكسبك +75 XP و +25 رصيد!`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
            <View style={{ flex: 1, backgroundColor: theme.cardSoft, borderRadius: 14, padding: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: TYPE_SCALE.body, fontWeight: '900', color: theme.primary }}>{questions.length} أسئلة</Text>
              <Text style={{ fontSize: TYPE_SCALE.caption, fontWeight: '700', color: theme.muted }}>متنوعة بدون تكرار</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: theme.cardSoft, borderRadius: 14, padding: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: TYPE_SCALE.body, fontWeight: '900', color: theme.primary }}>{isBlitz ? '3 د' : '15 د'}</Text>
              <Text style={{ fontSize: TYPE_SCALE.caption, fontWeight: '700', color: theme.muted }}>وقت التحدّي</Text>
            </View>
          </View>
          <Button
            theme={theme}
            label="يلا بينا نكسر الدنيا!"
            onPress={() => {
              if (q.type === 'sequence' && Array.isArray(q.items)) setSeqItems([...q.items]);
              setReadyStarted(true);
            }}
            style={{ width: '100%', marginTop: 4 }}
          />
          <TouchableOpacity onPress={onExit} style={{ paddingVertical: 8 }}>
            <Text style={{ fontSize: TYPE_SCALE.secondary, fontWeight: '800', color: theme.muted }}>رجوع للرئيسية</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const diffTone = q.difficulty === 'سهل' ? 'success' : q.difficulty === 'صعب' ? 'error' : 'gold';

  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      <ConfettiBurst triggerKey={confettiKey} enabled={fxSettings.confetti !== false} reduceMotion={reduceMotion} />

      {/* Compact Top Bar + Thin Progress Bar */}
      <View style={[styles.headerShell, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <View style={styles.topBar}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.timerPill, { backgroundColor: frozen ? theme.info : theme.brand }]}>
              <Text style={styles.timerPillText}>{formatTime(timeLeft)}</Text>
              <AppIcon name="timer" size={15} color="#FFFFFF" />
            </View>
            <TouchableOpacity
              accessibilityLabel="تبديل المؤثرات الصوتية والاهتزاز"
              onPress={handleToggleAllFx}
              style={[
                styles.iconPillBtn,
                {
                  backgroundColor: fxEnabled ? theme.infoSoft : theme.cardSoft,
                  borderColor: fxEnabled ? theme.infoAccent : theme.border,
                },
              ]}
            >
              <AppIcon name={fxEnabled ? 'zap' : 'lock'} size={15} color={fxEnabled ? theme.blue : theme.muted} />
            </TouchableOpacity>
          </View>

          <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
            <Text style={[styles.topSub, { color: theme.muted }]} numberOfLines={1}>
              {activeRoom?.code ? `غرفة ${activeRoom.code} • ${subjName}` : subjName}
            </Text>
            <Text style={[styles.topTitle, { color: theme.text }]}>
              السؤال {lockIdx + 1} من {questions.length}
            </Text>
          </View>

          <TouchableOpacity
            accessibilityLabel="رجوع"
            style={[styles.backBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
            onPress={onExit}
          >
            <AppIcon name="arrowRight" size={18} color={theme.text} />
          </TouchableOpacity>
        </View>

        <ProgressBar theme={theme} percent={progressPct} height={5} color={theme.brandAccent} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, roundResult && { paddingBottom: 290 }]}
        showsVerticalScrollIndicator={false}
      >
        {arenaNotice ? (
          <View
            style={{
              backgroundColor: '#0F172A',
              borderColor: theme.brandAccent,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '800', textAlign: 'center' }}>
              {arenaNotice}
            </Text>
          </View>
        ) : null}

        {/* Live Players Strip (when in multiplayer room) */}
        {players.length > 1 ? (
          <View style={styles.squadRow}>
            {players.map((p) => {
              const isLeader = p.score > 0 && p.score === topScore;
              return (
                <View
                  key={p.id}
                  style={[
                    styles.playerCard,
                    { backgroundColor: theme.card, borderColor: p.me ? theme.brandAccent : theme.border },
                    p.me && { borderWidth: 1.5, backgroundColor: theme.brandSoft },
                  ]}
                >
                  <AppIcon
                    name={isLeader ? 'crown' : p.iconName}
                    size={15}
                    color={isLeader ? theme.amber : theme.primary}
                  />
                  <Text style={[styles.playerName, { color: theme.text }]} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={[styles.playerScore, { color: theme.primary }]}>{p.score} ن</Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Large Readable Question Card */}
        <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.qMetaRow}>
            {q.difficulty ? (
              <Badge theme={theme} label={`المستوى: ${q.difficulty}`} tone={diffTone} />
            ) : (
              <View />
            )}
            <Badge theme={theme} label={q.level || subjName} tone="info" />
          </View>

          <Text style={[styles.qText, { color: theme.text }]}>
            {formatFormulaText(q.question)}
          </Text>

          {q.context ? (
            <Text style={[styles.qContext, { color: theme.muted }]}>
              {formatFormulaText(q.context)}
            </Text>
          ) : null}
        </View>

        {/* Choice Cards — stay visible in semantic correct/wrong states when answered */}
        {q.type === 'choice' && (
          <View style={{ gap: 10 }}>
            {q.options.map((opt, idx) => {
              const isSelected = selectedChoice === idx;
              const isCorrectOpt = roundResult && idx === q.correctIndex;
              const isWrongSelected = roundResult && isSelected && !roundResult.userCorrect;

              let cardBg = theme.card;
              let cardBorder = theme.border;
              let letterBg = theme.cardSoft;
              let letterFg = theme.text;
              let statusIcon = null;

              if (isCorrectOpt) {
                cardBg = theme.successSoft;
                cardBorder = theme.successAccent;
                letterBg = theme.success;
                letterFg = '#FFFFFF';
                statusIcon = <AppIcon name="checkCircle" size={20} color={theme.emerald} />;
              } else if (isWrongSelected) {
                cardBg = theme.errorSoft;
                cardBorder = theme.errorAccent;
                letterBg = theme.error;
                letterFg = '#FFFFFF';
                statusIcon = <AppIcon name="xCircle" size={20} color={theme.rose} />;
              } else if (isSelected) {
                cardBg = theme.brandSoft;
                cardBorder = theme.brandAccent;
                letterBg = theme.brand;
                letterFg = '#FFFFFF';
                statusIcon = <AppIcon name="check" size={18} color={theme.primary} />;
              }

              return (
                <TouchableOpacity
                  key={idx}
                  disabled={Boolean(roundResult)}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.choiceCard,
                    {
                      backgroundColor: cardBg,
                      borderColor: cardBorder,
                      borderWidth: isSelected || isCorrectOpt || isWrongSelected ? 2 : 1,
                    },
                  ]}
                  onPress={() => {
                    triggerSelectionHaptic(fxSettings);
                    setSelectedChoice(idx);
                  }}
                >
                  <View style={{ width: 24, alignItems: 'center' }}>{statusIcon}</View>
                  <Text style={[styles.choiceText, { color: theme.text }]}>
                    {formatFormulaText(opt)}
                  </Text>
                  <View style={[styles.letterCircle, { backgroundColor: letterBg }]}>
                    <Text style={[styles.letterText, { color: letterFg }]}>
                      {ARABIC_LETTERS[idx] || idx + 1}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Keypad / Sequence / Textbook Inputs */}
        {!roundResult && q.type === 'keypad' && (
          <View style={styles.keypadWrap}>
            <View style={[styles.vaultScreen, { backgroundColor: theme.card, borderColor: theme.brandAccent }]}>
              <Text style={[styles.vaultDigits, { color: theme.primary }]}>{keypadVal || '----'}</Text>
            </View>
            <View style={styles.keypadGrid}>
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                <TouchableOpacity
                  key={n}
                  style={[styles.keyBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                  onPress={() => keypadVal.length < 4 && setKeypadVal(keypadVal + n)}
                >
                  <Text style={[styles.keyText, { color: theme.text }]}>{n}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.keyBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                onPress={() => setKeypadVal('')}
              >
                <Text style={[styles.keyText, { color: theme.muted, fontSize: TYPE_SCALE.secondary }]}>مسح</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.keyBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={() => keypadVal.length < 4 && setKeypadVal(keypadVal + '0')}
              >
                <Text style={[styles.keyText, { color: theme.text }]}>0</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.keyBtn, { backgroundColor: theme.infoSoft, borderColor: theme.infoAccent }]}
                onPress={useFreeze}
              >
                <AppIcon name="snowflake" size={18} color={theme.blue} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!roundResult && q.type === 'sequence' && (
          <View style={{ gap: 8 }}>
            {activeSeq.map((item, idx) => (
              <View
                key={idx}
                style={[styles.seqItem, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={styles.seqBtns}>
                  <TouchableOpacity
                    style={[styles.seqBtn, { backgroundColor: theme.brandSoft }]}
                    onPress={() => moveSeq(idx, -1)}
                  >
                    <AppIcon name="chevronUp" size={16} color={theme.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.seqBtn, { backgroundColor: theme.brandSoft }]}
                    onPress={() => moveSeq(idx, 1)}
                  >
                    <AppIcon name="chevronDown" size={16} color={theme.primary} />
                  </TouchableOpacity>
                </View>
                <Text style={[styles.seqText, { color: theme.text }]}>
                  {idx + 1}. {formatFormulaText(item)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {!roundResult && q.type === 'textbook' && (
          <View style={{ gap: 10 }}>
            <TextInput
              style={{
                backgroundColor: theme.card,
                borderColor: theme.border,
                borderWidth: 1,
                borderRadius: 14,
                padding: 14,
                minHeight: 88,
                color: theme.text,
                fontSize: TYPE_SCALE.bodySm,
                fontWeight: '600',
                textAlign: 'right',
                textAlignVertical: 'top',
              }}
              multiline
              placeholder="اكتب إجابتك النموذجية هنا..."
              placeholderTextColor={theme.muted}
              value={textAnswer}
              onChangeText={setTextAnswer}
            />
            <Button
              theme={theme}
              variant="secondary"
              label="مش متأكد من الحل — أضفه لدفتر أخطائي للمراجعة"
              onPress={() => evaluateRound(false)}
            />
          </View>
        )}

        {/* Hint & Freeze Tools */}
        {!roundResult && (
          showHint ? (
            <View style={[styles.hintCard, { backgroundColor: theme.goldSoft, borderColor: theme.goldAccent }]}>
              <Text style={[styles.hintCardText, { color: theme.text }]}>
                فكرة الحل: {formatFormulaText(q.hint || 'راجع قاعدة الدرس الأساسية.')}
              </Text>
              <AppIcon name="zap" size={20} color={theme.amber} />
            </View>
          ) : (
            <View style={styles.toolsRow}>
              <TouchableOpacity
                style={[styles.toolBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                disabled={hintsLeft <= 0}
                onPress={() => {
                  setHintsLeft(hintsLeft - 1);
                  setShowHint(true);
                }}
              >
                <Text style={[styles.toolText, { color: theme.text }]}>فكرة الحل ({hintsLeft})</Text>
                <AppIcon name="zap" size={15} color={theme.amber} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toolBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                disabled={freezesLeft <= 0}
                onPress={useFreeze}
              >
                <Text style={[styles.toolText, { color: theme.text }]}>وقّف الوقت 30ث ({freezesLeft})</Text>
                <AppIcon name="snowflake" size={15} color={theme.blue} />
              </TouchableOpacity>
            </View>
          )
        )}
      </ScrollView>

      {/* Primary Submit Footer (when waiting for answer) */}
      {!roundResult ? (
        <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
          <Button
            theme={theme}
            variant="primary"
            label="تثبيت الإجابة"
            onPress={handleConfirmAnswer}
            style={{ width: '100%' }}
          />
        </View>
      ) : null}

      {/* Semantic Green/Red Feedback BottomSheet */}
      <BottomSheet
        visible={Boolean(roundResult)}
        reduceMotion={reduceMotion}
        backgroundColor={roundResult?.userCorrect ? theme.successSoft : theme.errorSoft}
        borderColor={roundResult?.userCorrect ? theme.successAccent : theme.errorAccent}
      >
        {roundResult ? (
          <>
            <View style={styles.sheetHeader}>
              <Text
                style={[
                  styles.sheetTitle,
                  { color: roundResult.userCorrect ? theme.emerald : theme.rose },
                ]}
              >
                {roundResult.userCorrect
                  ? `${praiseText} (+${roundResult.myGain} XP)`
                  : 'ولا يهمك يا بطل! اتحفظت في دفتر أخطائك'}
              </Text>
              <AppIcon
                name={roundResult.userCorrect ? 'checkCircle' : 'xCircle'}
                size={22}
                color={roundResult.userCorrect ? theme.emerald : theme.rose}
              />
            </View>

            {!roundResult.userCorrect && getCorrectAnswerLabel() ? (
              <View
                style={[
                  styles.correctBox,
                  { backgroundColor: theme.card, borderColor: theme.successAccent },
                ]}
              >
                <Text style={[styles.correctBoxText, { color: theme.emerald }]}>
                  الإجابة الصحيحة: {getCorrectAnswerLabel()}
                </Text>
              </View>
            ) : null}

            {q.hint ? (
              <Text style={[styles.sheetExplain, { color: theme.text }]}>
                {roundResult.userCorrect ? 'الشرح: ' : 'ليه الصح كده؟ '}
                {formatFormulaText(q.hint)}
              </Text>
            ) : null}

            <Button
              theme={theme}
              variant={roundResult.userCorrect ? 'success' : 'danger'}
              label={lockIdx + 1 >= questions.length ? 'إنهاء التحدّي وعرض النتيجة' : 'التالي'}
              onPress={handleNextStep}
              style={{ width: '100%', marginTop: 4 }}
            />
          </>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  headerShell: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  timerPillText: { color: '#FFFFFF', fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  iconPillBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSub: { fontSize: TYPE_SCALE.caption, fontWeight: '700' },
  topTitle: { fontSize: TYPE_SCALE.bodySm, fontWeight: '900' },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  squadRow: { flexDirection: 'row-reverse', gap: 8 },
  playerCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  playerName: { fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  playerScore: { fontSize: TYPE_SCALE.caption, fontWeight: '900' },
  questionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  qIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  qText: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 30,
  },
  qContext: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '600',
    textAlign: 'right',
    lineHeight: 21,
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
    minHeight: 58,
  },
  choiceText: {
    flex: 1,
    fontSize: TYPE_SCALE.body,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 24,
  },
  letterCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '900',
  },
  keypadWrap: { gap: 12 },
  vaultScreen: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  vaultDigits: { fontSize: 28, fontWeight: '900', letterSpacing: 6 },
  keypadGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  keyBtn: {
    width: '31%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  keyText: { fontSize: 18, fontWeight: '900' },
  seqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  seqBtns: { flexDirection: 'row', gap: 6 },
  seqBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  seqText: { flex: 1, fontSize: TYPE_SCALE.bodySm, fontWeight: '700', textAlign: 'right' },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  hintCardText: {
    flex: 1,
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 22,
  },
  toolsRow: { flexDirection: 'row', gap: 10 },
  toolBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
  },
  toolText: { fontSize: TYPE_SCALE.secondary, fontWeight: '800' },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  sheetTitle: {
    flex: 1,
    fontSize: TYPE_SCALE.body,
    fontWeight: '900',
    textAlign: 'right',
  },
  correctBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  correctBoxText: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '900',
    textAlign: 'right',
  },
  sheetExplain: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 22,
  },
});
