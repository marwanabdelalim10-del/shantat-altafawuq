import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { QuestionSkeleton } from '../components/Skeleton';
import { AR_STRINGS } from '../i18n/strings.ar';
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
  onSolvedQuestion,
  onWrongQuestion,
  onWin,
  onExit,
}) {
  const [bankReady, setBankReady] = useState(() => isSubjectBankReady(user.grade, subject));

  useEffect(() => {
    let active = true;
    if (!isSubjectBankReady(user.grade, subject)) {
      setBankReady(false);
      ensureSubjectBankLoaded(user.system, user.grade, subject).then(() => {
        if (active) setBankReady(true);
      });
    } else {
      setBankReady(true);
    }
    return () => { active = false; };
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

  // REAL PLAYERS ONLY — zero fake bot names (سلمى/عمر/مريم removed!)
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
  }, [activeRoom?.code]);

  const [players, setPlayers] = useState(initialPlayers);
  const [roundResult, setRoundResult] = useState(null);
  const [arenaNotice, setArenaNotice] = useState('');

  const showNotice = (msg) => {
    setArenaNotice(msg);
  };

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
  }, [activeRoom?.code, readyStarted]);

  const q = questions[lockIdx];

  const getSubjectIcon = (id) => {
    if (id === 'physics') return 'atom';
    if (id === 'chemistry' || id === 'integrated_science' || id === 'science') return 'flask';
    return 'book';
  };

  useEffect(() => {
    if (!q) return;
    if (q.type === 'sequence') {
      setSeqItems([...q.items]);
    }
    setKeypadVal('');
    setTextAnswer('');
    setSelectedChoice(null);
    setShowHint(false);
    setRoundResult(null);
  }, [lockIdx]);

  useEffect(() => {
    if (!readyStarted || !q) return undefined;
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
  }, [frozen, roundResult, readyStarted, Boolean(q)]);

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const getCorrectAnswerLabel = () => {
    if (q.type === 'choice' && Array.isArray(q.options) && typeof q.correctIndex === 'number') {
      return q.options[q.correctIndex];
    }
    if (q.type === 'keypad') return q.answer;
    if (q.type === 'sequence' && Array.isArray(q.correctOrder)) return q.correctOrder.join(' ← ');
    return null;
  };

  const getUserAnswerLabel = () => {
    if (q.type === 'choice' && selectedChoice !== null && Array.isArray(q.options)) {
      return q.options[selectedChoice];
    }
    if (q.type === 'keypad') return keypadVal;
    return null;
  };

  const evaluateRound = (userCorrect) => {
    if (roundResult) return;

    const myGain = userCorrect ? 75 : 0;
    const myCoins = userCorrect ? 25 : 0;

    if (userCorrect) {
      onSolvedQuestion(myGain, myCoins);
    } else {
      onWrongQuestion({ subject: subjName, question: q.question, explain: q.hint });
    }

    const roundDetails = players.map((p) => {
      if (p.me) {
        return { ...p, correct: userCorrect, gained: myGain };
      }
      // Real friends only — scores sync live from the server, zero fake bot points!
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
      evaluateRound(seqItems.every((v, i) => v === q.correctOrder[i]));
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
      setLockIdx(lockIdx + 1);
    }
  };

  const moveSeq = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= seqItems.length) return;
    const copy = [...seqItems];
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
        <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, textAlign: 'center' }}>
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
          <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, textAlign: 'center' }}>
            لا توجد أسئلة متاحة حالياً في هذا القسم
          </Text>
          <TouchableOpacity style={[styles.ctaBtn, { backgroundColor: theme.primaryBright, width: '100%' }]} onPress={onExit}>
            <Text style={[styles.ctaText, { color: '#fff' }]}>العودة للرئيسية</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const topScore = Math.max(...players.map((p) => p.score));
  const progressPct = ((lockIdx + 1) / questions.length) * 100;
  const praiseText = HERO_PRAISE[lockIdx % HERO_PRAISE.length];

  if (!readyStarted) {
    return (
      <View style={[styles.wrap, { backgroundColor: theme.bg, justifyContent: 'center', padding: 20 }]}>
        <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', gap: 14, padding: 24 }]}>
          <View style={[styles.qIconBox, { backgroundColor: '#0F172A', width: 72, height: 72, borderRadius: 24, alignSelf: 'center', marginBottom: 4 }]}>
            <AppIcon name="rocket" size={34} color="#f97316" />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text, textAlign: 'center' }}>
            هل أنت مستعد يا بطل؟
          </Text>
          <Text style={{ fontSize: 14, fontWeight: '700', color: theme.muted, textAlign: 'center', lineHeight: 22 }}>
            {stageFilter?.isUnitExam
              ? `امتحان شامل على الوحدة (${stageFilter.stageTitle || subjName}) — ${questions.length} أسئلة!`
              : stageFilter?.lessonFilter
              ? `تحدّي الدرس: ${stageFilter.stageTitle || stageFilter.lessonFilter} (${questions.length} أسئلة) — أكمله لفتح المحطة التالية على خريطة العالم!`
              : `تحدّي ${subjName} (${questions.length} أسئلة متدرّجة من سهل إلى صعب) — كل إجابة صح تكسبك +75 XP و +25 رصيد!`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
            <View style={{ flex: 1, backgroundColor: theme.cardSoft, borderRadius: 12, padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: theme.primary }}>{questions.length} أسئلة</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.muted }}>متنوعة بدون تكرار</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: theme.cardSoft, borderRadius: 12, padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: theme.primary }}>{isBlitz ? '3 د' : '15 د'}</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.muted }}>وقت التحدّي</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.ctaBtn, { backgroundColor: theme.primaryBright, width: '100%', marginTop: 6 }]}
            onPress={() => setReadyStarted(true)}
          >
            <Text style={[styles.ctaText, { color: '#fff' }]}>يلا بينا نكسر الدنيا!</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onExit} style={{ paddingVertical: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: theme.muted }}>رجوع للرئيسية</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      {/* Top Bar (Matches Image 2) */}
      <View style={styles.topBar}>
        <View style={[styles.timerPill, { backgroundColor: frozen ? '#3b82f6' : theme.primaryBright }]}>
          <Text style={styles.timerPillText}>{formatTime(timeLeft)}</Text>
          <AppIcon name="timer" size={16} color="#29150a" />
        </View>

        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.topSub, { color: theme.muted }]}>
            {activeRoom?.code ? `غرفة ${activeRoom.code} • ${subjName}` : `غرفة ${subjName}`}
          </Text>
          <Text style={[styles.topTitle, { color: theme.text }]}>
            {isBlitz ? 'مراجعة سريعة' : `السؤال ${lockIdx + 1}`}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={onExit}
        >
          <AppIcon name="arrowRight" size={18} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {arenaNotice ? (
          <View
            style={{
              backgroundColor: '#0F172A',
              borderColor: theme.primaryBright,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800', textAlign: 'center' }}>
              {arenaNotice}
            </Text>
          </View>
        ) : null}

        {/* Progress Bar Row (Matches Image 2) */}
        <View style={styles.progressWrap}>
          <View style={styles.progressLabels}>
            <Text style={[styles.xpTag, { color: theme.muted }]}>+75 XP</Text>
            <Text style={[styles.qCountTag, { color: theme.primary }]}>
              السؤال {lockIdx + 1} من {questions.length}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
            <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: theme.primaryBright }]} />
          </View>
        </View>

        {/* Compact 4-Player Live Race Strip */}
        <View style={styles.squadRow}>
          {players.map((p) => {
            const isLeader = p.score > 0 && p.score === topScore;
            return (
              <View
                key={p.id}
                style={[
                  styles.playerCard,
                  { backgroundColor: theme.card, borderColor: p.me ? theme.primaryBright : theme.border },
                  p.me && { borderWidth: 1.5, backgroundColor: theme.primarySoft },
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

        {/* Question Card */}
        <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            {q.difficulty ? (
              <View
                style={{
                  backgroundColor:
                    q.difficulty === 'سهل' ? '#dcfce7' : q.difficulty === 'صعب' ? '#ffe4e6' : '#fef3c7',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '900',
                    color: q.difficulty === 'سهل' ? '#15803d' : q.difficulty === 'صعب' ? '#be123c' : '#b45309',
                  }}
                >
                  المستوى: {q.difficulty}
                </Text>
              </View>
            ) : (
              <View />
            )}
            <View style={[styles.qIconBox, { backgroundColor: theme.primaryBright, marginBottom: 0 }]}>
              <AppIcon name={getSubjectIcon(subject)} size={24} color="#29150a" />
            </View>
          </View>
          <Text style={[styles.qTopic, { color: theme.muted }]}>{q.level}</Text>
          <Text style={[styles.qText, { color: theme.text }]}>{q.question}</Text>
          <Text style={[styles.qContext, { color: theme.muted }]}>{q.context}</Text>
        </View>

        {/* Interactive Area OR Group Correction */}
        {!roundResult ? (
          <>
            {q.type === 'choice' && (
              <View style={{ gap: 10 }}>
                {q.options.map((opt, idx) => {
                  const selected = selectedChoice === idx;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.choiceCard,
                        {
                          backgroundColor: selected ? theme.card : theme.cardSoft,
                          borderColor: selected ? theme.primaryBright : theme.border,
                          borderWidth: selected ? 2 : 1,
                        },
                      ]}
                      onPress={() => setSelectedChoice(idx)}
                    >
                      <View style={{ width: 22, alignItems: 'center' }}>
                        {selected && <AppIcon name="check" size={18} color={theme.primary} />}
                      </View>
                      <Text style={[styles.choiceText, { color: theme.text }]}>{opt}</Text>
                      <View
                        style={[
                          styles.letterCircle,
                          { backgroundColor: selected ? theme.primaryBright : theme.card },
                        ]}
                      >
                        <Text style={[styles.letterText, { color: selected ? '#29150a' : theme.text }]}>
                          {ARABIC_LETTERS[idx] || idx + 1}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {q.type === 'keypad' && (
              <View style={styles.keypadWrap}>
                <View style={[styles.vaultScreen, { backgroundColor: theme.card, borderColor: theme.primaryBright }]}>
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
                    <Text style={[styles.keyText, { color: theme.muted, fontSize: 13 }]}>مسح</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.keyBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                    onPress={() => keypadVal.length < 4 && setKeypadVal(keypadVal + '0')}
                  >
                    <Text style={[styles.keyText, { color: theme.text }]}>0</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.keyBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}
                    onPress={useFreeze}
                  >
                    <AppIcon name="snowflake" size={18} color={theme.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {q.type === 'sequence' && (
              <View style={{ gap: 8 }}>
                {seqItems.map((item, idx) => (
                  <View
                    key={idx}
                    style={[styles.seqItem, { backgroundColor: theme.card, borderColor: theme.border }]}
                  >
                    <View style={styles.seqBtns}>
                      <TouchableOpacity
                        style={[styles.seqBtn, { backgroundColor: theme.primarySoft }]}
                        onPress={() => moveSeq(idx, -1)}
                      >
                        <AppIcon name="chevronUp" size={16} color={theme.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.seqBtn, { backgroundColor: theme.primarySoft }]}
                        onPress={() => moveSeq(idx, 1)}
                      >
                        <AppIcon name="chevronDown" size={16} color={theme.primary} />
                      </TouchableOpacity>
                    </View>
                    <Text style={[styles.seqText, { color: theme.text }]}>
                      {idx + 1}. {item}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {q.type === 'textbook' && (
              <View style={{ gap: 10 }}>
                <TextInput
                  style={{
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: 14,
                    padding: 14,
                    minHeight: 84,
                    color: theme.text,
                    fontSize: 14,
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
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.cardSoft,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingVertical: 10,
                    alignItems: 'center',
                  }}
                  onPress={() => evaluateRound(false)}
                >
                  <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '800' }}>
                    مش متأكد من الحل — أضفه لدفتر أخطائي للمراجعة
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Orange Hint Card (Matches Image 2) */}
            {showHint ? (
              <View style={[styles.hintCard, { backgroundColor: '#fb923c' }]}>
                <Text style={styles.hintCardText}>فكرة الحل: {q.hint}</Text>
                <AppIcon name="zap" size={20} color="#29150a" />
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
                  <AppIcon name="zap" size={15} color={theme.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toolBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
                  disabled={freezesLeft <= 0}
                  onPress={useFreeze}
                >
                  <Text style={[styles.toolText, { color: theme.text }]}>وقّف الوقت 30ث ({freezesLeft})</Text>
                  <AppIcon name="snowflake" size={15} color={theme.primary} />
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : (
          /* Group Correction Card */
          <View style={[styles.questionCard, { backgroundColor: theme.card, borderColor: theme.border, gap: 10 }]}>
            <View
              style={[
                styles.rewardBanner,
                {
                  backgroundColor: roundResult.userCorrect ? '#ecfdf5' : theme.roseSoft,
                  borderColor: roundResult.userCorrect ? '#10b981' : theme.rose,
                },
              ]}
            >
              <View style={styles.inlineRowEnd}>
                <Text
                  style={[
                    styles.rewardTitle,
                    { color: roundResult.userCorrect ? '#065f46' : '#9f1239' },
                  ]}
                >
                  {roundResult.userCorrect
                    ? `${praiseText} (+${roundResult.myGain} XP و +${roundResult.myCoins} رصيد)`
                    : 'ولا يهمك يا بطل! الغلطة دي هتحفظك الصح للأبد — اتحفظت في دفتر أخطائك'}
                </Text>
                <AppIcon
                  name={roundResult.userCorrect ? 'checkCircle' : 'xCircle'}
                  size={18}
                  color={roundResult.userCorrect ? '#059669' : theme.rose}
                />
              </View>

              {roundResult.userCorrect ? (
                <View style={{ marginTop: 6, gap: 4 }}>
                  {getCorrectAnswerLabel() ? (
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857', textAlign: 'right' }}>
                      الإجابة الصحيحة: {getCorrectAnswerLabel()}
                    </Text>
                  ) : null}
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#065f46', textAlign: 'right', lineHeight: 20 }}>
                    ليه إجابتك صح؟ {q.hint}
                  </Text>
                </View>
              ) : (
                <View style={{ marginTop: 6, gap: 6 }}>
                  {getUserAnswerLabel() ? (
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#be123c', textAlign: 'right' }}>
                      إجابتك: {getUserAnswerLabel()} (غير صحيحة)
                    </Text>
                  ) : null}
                  {getCorrectAnswerLabel() ? (
                    <View
                      style={{
                        backgroundColor: '#ecfdf5',
                        borderColor: '#10b981',
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: '#065f46', textAlign: 'right' }}>
                        الإجابة الصحيحة هي: {getCorrectAnswerLabel()}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[styles.explainText, { color: '#9f1239', lineHeight: 20 }]}>
                    ليه خطأ والصح كده؟ {q.hint}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.inlineRowEnd}>
              <Text style={[styles.correctionHeader, { color: theme.text }]}>
                نتيجة زمايلك في الغرفة:
              </Text>
              <AppIcon name="barChart" size={16} color={theme.primary} />
            </View>

            <View style={{ gap: 6 }}>
              {roundResult.details.map((d) => (
                <View
                  key={d.id}
                  style={[
                    styles.corrRow,
                    { backgroundColor: theme.cardSoft, borderColor: d.me ? theme.primaryBright : theme.border },
                    d.me && { backgroundColor: theme.primarySoft },
                  ]}
                >
                  <View style={styles.inlineRow}>
                    <AppIcon
                      name={d.correct ? 'checkCircle' : 'xCircle'}
                      size={14}
                      color={d.correct ? theme.primary : theme.rose}
                    />
                    <Text style={[styles.corrStatus, { color: d.correct ? theme.primary : theme.rose }]}>
                      {d.correct ? `صح (+${d.gained})` : 'غلط (0)'}
                    </Text>
                  </View>
                  <View style={styles.inlineRow}>
                    <Text style={[styles.corrName, { color: theme.text }]}>{d.name}</Text>
                    <AppIcon name={d.iconName} size={15} color={theme.primary} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom CTA Button */}
      <View style={[styles.bottomCtaWrap, { backgroundColor: theme.bg }]}>
        {!roundResult ? (
          <TouchableOpacity
            style={[styles.ctaBtn, { backgroundColor: theme.primaryBright }]}
            onPress={handleConfirmAnswer}
          >
            <Text style={styles.ctaText}>تأكيد الإجابة</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.ctaBtn, { backgroundColor: theme.primaryBright }]}
            onPress={handleNextStep}
          >
            <Text style={styles.ctaText}>
              {lockIdx + 1 >= questions.length ? 'شوف ترتيب الغرفة والفائزين' : 'السؤال اللي بعده'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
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
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  timerPillText: { fontSize: 13, fontWeight: '900', color: '#29150a' },
  topSub: { fontSize: 11, fontWeight: '700' },
  topTitle: { fontSize: 17, fontWeight: '900' },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: { padding: 14, paddingBottom: 92, gap: 12 },
  progressWrap: { gap: 6 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  xpTag: { fontSize: 12, fontWeight: '800' },
  qCountTag: { fontSize: 13, fontWeight: '900' },
  progressTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  squadRow: { flexDirection: 'row', gap: 6 },
  playerCard: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
  },
  playerName: { fontSize: 10, fontWeight: '800', marginTop: 2 },
  playerScore: { fontSize: 10, fontWeight: '900' },
  questionCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  qIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignSelf: 'flex-end',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  qTopic: { fontSize: 12, fontWeight: '700', textAlign: 'right', marginBottom: 4 },
  qText: { fontSize: 18, fontWeight: '900', textAlign: 'right', lineHeight: 28 },
  qContext: { fontSize: 12, textAlign: 'right', marginTop: 6 },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 10,
  },
  choiceText: { flex: 1, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  letterCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  letterText: { fontSize: 13, fontWeight: '900' },
  keypadWrap: { alignItems: 'center', gap: 12 },
  vaultScreen: {
    borderWidth: 2,
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 10,
    minWidth: 180,
    alignItems: 'center',
  },
  vaultDigits: { fontSize: 26, fontWeight: '900', letterSpacing: 6 },
  keypadGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 240, gap: 8, justifyContent: 'center' },
  keyBtn: {
    width: 72,
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyText: { fontSize: 17, fontWeight: '800' },
  seqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  seqBtns: { flexDirection: 'row', gap: 4 },
  seqBtn: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  seqText: { flex: 1, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    borderRadius: 16,
    padding: 14,
  },
  hintCardText: { flex: 1, fontSize: 13, fontWeight: '800', color: '#29150a', textAlign: 'right' },
  toolsRow: { flexDirection: 'row', gap: 10 },
  toolBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 9,
  },
  toolText: { fontSize: 13, fontWeight: '800' },
  rewardBanner: { borderWidth: 1.5, borderRadius: 14, padding: 12 },
  inlineRowEnd: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rewardTitle: { flex: 1, fontSize: 13, fontWeight: '900', textAlign: 'right' },
  explainText: { fontSize: 12, fontWeight: '700', textAlign: 'right', marginTop: 4 },
  correctionHeader: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  corrRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  corrName: { fontSize: 13, fontWeight: '800' },
  corrStatus: { fontSize: 12, fontWeight: '900' },
  bottomCtaWrap: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 },
  ctaBtn: { borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  ctaText: { color: '#29150a', fontSize: 15, fontWeight: '900' },
});
