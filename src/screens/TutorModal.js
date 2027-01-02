import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppIcon from '../components/AppIcon';
import TutorMascot from '../components/TutorMascot';
import SmartWhiteboard from '../components/SmartWhiteboard';
import {
  getPersonaWelcomeText,
  adaptSpokenBeatToPersona,
  getPersonaSpeechRateMultiplier,
} from '../components/tutor/TutorModePicker';
import {
  pickMoatazQaReaction,
  pickMoatazFeedbackReaction,
} from '../data/moatazVoiceReactions';
import LessonCheckpointCard from '../components/tutor/LessonCheckpointCard';
import LessonArrowMapCard from '../components/tutor/LessonArrowMapCard';
import CinemaWhiteboardModal from '../components/tutor/CinemaWhiteboardModal';
import ContinuousMasterBoard, { isLtrSubject } from '../components/tutor/ContinuousMasterBoard';
import FocusTimerPill from '../components/tutor/FocusTimerPill';
import StackedFlashcardsDeck from '../components/tutor/StackedFlashcardsDeck';
import MathSymbolsBar from '../components/tutor/MathSymbolsBar';
import MasteryReviewCampView from '../components/tutor/MasteryReviewCampView';
import ScienceDiagramCard from '../components/tutor/ScienceDiagramCard';
import { getMasteryCampForSubject } from '../data/masteryCampsRegistry';
import {
  fetchArrowMapFromSupabase,
  fetchSubjectArrowMaps,
  mapSubjectToSupabase,
} from '../services/supabaseContentClient';
import { buildLessonPdfHtml, exportBrandedPdf } from '../services/pdfExportService';
import { PUBLIC_APP_URL } from '../services/appBackend';
import {
  speakTutorText,
  stopTutorSpeech,
  unlockTutorAudio,
  prefetchTutorAudio,
  playStaticClipUrl,
  normalizeArabicMathSpeech,
} from '../services/tutorVoice';
import {
  SYSTEM_CONFIG,
  getTracksForGrade,
  getWorldMapFor,
  getQuestionsFor,
  ensureSubjectBankLoaded,
} from '../data/curriculum';
import { formatFormulaText } from '../utils/formulaText';
import { tokenizeGlossaryText, extractGlossaryForSegment } from '../data/glossaryTerms';
import { buildInstantMasterLesson } from '../data/instantMasterLessons';
import {
  getSmartInsightVariant,
  formatSmartInsightBody,
  getFocusWakeUpFeedback,
  getInteractiveClickFeedback,
  deriveSegmentBoardInteraction,
} from '../utils/tutorBoardInteractions';
import { styles } from '../styles/tutorModalStyles';
import { FEATURE_FLAGS } from '../config/featureFlags';


const getClockMs = () => Date.now();

export default function TutorModal({
  theme,
  visible,
  user,
  selectedSubject,
  onSelectSubject,
  initialLesson = null,
  initialQuestion = null,
  onRecordCampActivity = null,
  onClose,
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const isTabletSplit = width >= 560 && width < 920;
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const [showCinemaBoard, setShowCinemaBoard] = useState(false);
  const [isHoldingTalk, setIsHoldingTalk] = useState(false);
  const pttTranscriptRef = useRef('');
  const pttRecRef = useRef(null);
  const pttHoldStartRef = useRef(0);
  const wasPlayingAtPttStartRef = useRef(false);
  const shouldAutoResumeAfterQaRef = useRef(false);
  const [activeSpokenText, setActiveSpokenText] = useState('');
  const [boardQaNote, setBoardQaNote] = useState(null);
  const [liveInteraction, setLiveInteraction] = useState(null);
  const interactionTimerRef = useRef(null);
  const interactionContRef = useRef(null);
  const [showInlineBoardInput, setShowInlineBoardInput] = useState(false);
  const [inlineBoardDraft, setInlineBoardDraft] = useState('');
  const sys = SYSTEM_CONFIG[user?.system] || SYSTEM_CONFIG.thanawiya;
  const gradeObj = sys.grades.find((g) => g.id === user?.grade) || sys.grades[0];
  const tracksList = getTracksForGrade(user?.system, gradeObj.id);
  const trackObj = tracksList.find((t) => t.id === user?.track) || tracksList[0];
  const subjObj = trackObj.subjects.find((s) => s.id === selectedSubject) || trackObj.subjects[0];
  const gradeIdStr = String(gradeObj?.id || '');
  const subjIdStr = String(subjObj?.id || '');
  const subjNameStr = String(subjObj?.name || '');
  const subjectChips = trackObj.subjects.map((s) => ({ id: String(s.id), name: String(s.name) }));

  const [bankReady, setBankReady] = useState(false);
  const [contentMode, setContentMode] = useState(initialLesson?.openReviewCamp ? 'review' : 'lesson'); // 'lesson' | 'review'
  const [styleVariant, setStyleVariant] = useState('standard'); // 'standard' | 'simple'
  const [tutorMode, setTutorMode] = useState('calm'); // 'calm' | 'fun' | 'strict'
  const [checkpointResults, setCheckpointResults] = useState({});
  const [stepTab, setStepTab] = useState('explain'); // 'explain' | 'chat' | 'practice'
  const [mascotState, setMascotState] = useState('idle'); // 'idle' | 'talking' | 'thinking' | 'celebrating'
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const voicePersona = 'shakir'; // 'shakir' | 'salma'
  const [speechRate, setSpeechRate] = useState(1);

  const [canonicalMap, setCanonicalMap] = useState({});
  const [segIdx, setSegIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [segmentCompleted, setSegmentCompleted] = useState(false);
  const [activeTerm, setActiveTerm] = useState(null);
  const [loadingIntro] = useState(false);
  const [arrowMap, setArrowMap] = useState(null);

  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [sendingChat, setSendingChat] = useState(false);
  const [dailyRemaining, setDailyRemaining] = useState(12);
  const [lessonQaBank, setLessonQaBank] = useState([]);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [showMathSymbols, setShowMathSymbols] = useState(false);
  const [boardTheme, setBoardTheme] = useState('dark');
  const [revealAllBoard, setRevealAllBoard] = useState(false);
  const [inputNotice, setInputNotice] = useState('');
  const [exitResumeToast, setExitResumeToast] = useState(false);
  const exitCloseTimerRef = useRef(null);

  const handleFriendlyClose = () => {
    stopTutorSpeech();
    if (exitResumeToast) {
      if (exitCloseTimerRef.current) clearTimeout(exitCloseTimerRef.current);
      setExitResumeToast(false);
      onClose();
      return;
    }
    if (!segmentCompleted || contentMode === 'review') {
      setExitResumeToast(true);
      exitCloseTimerRef.current = setTimeout(() => {
        setExitResumeToast(false);
        onClose();
      }, 1100);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    return () => {
      if (exitCloseTimerRef.current) clearTimeout(exitCloseTimerRef.current);
    };
  }, []);

  const handleChangeBoardTheme = (nextTheme) => {
    const val = nextTheme === 'white' ? 'white' : 'dark';
    setBoardTheme(val);
    AsyncStorage.setItem('@shantat_board_theme_v1', val).catch(() => {});
  };
  const [pendingImage, setPendingImage] = useState(null); // { dataUrl, base64, mimeType }
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const [practiceIdx, setPracticeIdx] = useState(0);
  const [practiceSelected, setPracticeSelected] = useState(null);
  const [activeBeatKind, setActiveBeatKind] = useState('idle');
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [beatProgress, setBeatProgress] = useState(1);
  const [beatWriteRatio, setBeatWriteRatio] = useState(0.5);
  const [isPreparingVoice, setIsPreparingVoice] = useState(false);
  const [isLessonPlaying, setIsLessonPlaying] = useState(false);
  const [pausedBeatIdx, setPausedBeatIdx] = useState(0);
  const beatSessionRef = useRef(0);
  const hasStartedInteractingRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      stopTutorSpeech();
      return undefined;
    }
    let active = true;
    ensureSubjectBankLoaded(user?.system, gradeObj.id, subjObj.id).then(() => {
      if (active) setBankReady(true);
    });
    return () => {
      active = false;
      stopTutorSpeech();
    };
  }, [visible, user?.system, gradeObj.id, subjObj.id]);

  useEffect(() => {
    if (!visible) return undefined;
    const directSlug = initialLesson?.lessonSlug || initialLesson?.lesson_slug || '';
    const subjCode = mapSubjectToSupabase(subjObj.id);
    const targetTitle = String(initialLesson?.lessonTitle || initialLesson?.title || '').trim();
    let alive = true;

    async function loadMap() {
      if (directSlug) {
        const res = await fetchArrowMapFromSupabase(directSlug);
        if (alive) setArrowMap(res?.ok && res.map ? res.map : null);
        return;
      }
      const listRes = await fetchSubjectArrowMaps({ grade: gradeObj.id, subjectCode: subjCode });
      if (!alive || !listRes?.ok || !Array.isArray(listRes.maps) || listRes.maps.length === 0) {
        if (alive) setArrowMap(null);
        return;
      }
      const norm = (s) =>
        String(s || '')
          .replace(/[أإآ]/g, 'ا')
          .replace(/ة/g, 'ه')
          .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      const targetNorm = norm(targetTitle);
      if (!targetNorm) {
        if (alive) setArrowMap(null);
        return;
      }
      const targetWords = targetNorm.split(' ').filter((w) => w.length >= 3);
      let best = null;
      let bestScore = 0;
      for (const m of listRes.maps) {
        const mNorm = norm(m.lesson_title);
        if (!mNorm) continue;
        if (mNorm === targetNorm || mNorm.includes(targetNorm) || targetNorm.includes(mNorm)) {
          best = m;
          bestScore = 999;
          break;
        }
        const hits = targetWords.filter((w) => mNorm.includes(w)).length;
        const minRequired = Math.max(2, Math.ceil(targetWords.length * 0.6));
        if (hits >= minRequired && hits > bestScore) {
          bestScore = hits;
          best = m;
        }
      }
      if (best?.lesson_slug) {
        const fullRes = await fetchArrowMapFromSupabase(best.lesson_slug);
        if (alive) setArrowMap(fullRes?.ok && fullRes.map ? fullRes.map : null);
      } else if (alive) {
        setArrowMap(null);
      }
    }

    loadMap().catch(() => {
      if (alive) setArrowMap(null);
    });
    return () => {
      alive = false;
    };
  }, [visible, gradeObj.id, subjObj.id, initialLesson?.lessonSlug, initialLesson?.lesson_slug, initialLesson?.lessonTitle, initialLesson?.title]);

  // Persist & restore student's lesson paragraph progress so exiting & returning never resets it
  const lessonProgressStorageKey = `@shantat_tutor_prog:${user?.id || user?.identifier || 'guest'}:${gradeObj.id}:${subjObj.id}:${String(initialLesson?.lessonTitle || initialLesson?.title || 'default').slice(0, 48)}`;

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    AsyncStorage.getItem(lessonProgressStorageKey)
      .then((raw) => {
        if (!alive || !raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved?.segIdx === 'number' && saved.segIdx >= 0) {
          setSegIdx(saved.segIdx);
        }
        // Keep chalkboard 100% clean on fresh open so replay/start always begins on a clean slate!
        setRevealedCount(0);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, lessonProgressStorageKey]);

  useEffect(() => {
    if (!visible) return;
    AsyncStorage.setItem(
      lessonProgressStorageKey,
      JSON.stringify({ segIdx, revealedCount, updatedAt: Date.now() })
    ).catch(() => {});
  }, [visible, lessonProgressStorageKey, segIdx, revealedCount]);

  const worldMap = useMemo(() => {
    const map = getWorldMapFor(user?.system, gradeIdStr, subjIdStr, []);
    return bankReady ? map : map;
  }, [bankReady, user?.system, gradeIdStr, subjIdStr]);

  const lessonsList = useMemo(() => {
    const out = [];
    (worldMap.regions || []).forEach((reg) => {
      (reg.lessons || []).forEach((l) => {
        if (!l.isUnitExam) out.push(l);
      });
    });
    return out;
  }, [worldMap]);

  const [pickedBySubject, setPickedBySubject] = useState({});
  const pickedLesson = pickedBySubject[subjIdStr] || null;
  const setPickedLesson = (lessonObj) => {
    setPickedBySubject((prev) => ({ ...prev, [subjIdStr]: lessonObj }));
  };
  const validInitialLesson =
    initialLesson && (initialLesson.lessonTitle || initialLesson.title) ? initialLesson : null;
  const activeLesson = pickedLesson || validInitialLesson || lessonsList[0] || null;

  const lessonTitle = activeLesson?.lessonTitle || activeLesson?.title || `أساسيات ${subjNameStr}`;
  const unitTitle = activeLesson?.unitTitle || '';
  const activeLessonTitle = activeLesson?.lessonTitle || null;

  const practiceQuestions = useMemo(() => {
    if (!bankReady) return [];
    return getQuestionsFor(user?.system, gradeIdStr, subjIdStr, {
      unitFilter: unitTitle || null,
      lessonFilter: activeLessonTitle,
      count: 5,
    }).filter((q) => q.type === 'choice' && Array.isArray(q.options) && q.options.length >= 2);
  }, [bankReady, user?.system, gradeIdStr, subjIdStr, unitTitle, activeLessonTitle]);

  const lessonFacts = useMemo(
    () =>
      practiceQuestions.slice(0, 5).map((q) => ({
        question: q.question,
        answer: q.options?.[q.correctIndex] || '',
        hint: q.hint || '',
      })),
    [practiceQuestions]
  );

  const resolveTalkingEmotion = (text = '') => {
    const s = String(text || '');
    if (tutorMode === 'strict' || /(ركّز|ركز|خلي بالك|ممنوع|انتبه|تريكة الامتحان|اوعى|اوعي|غلطت|تحذير|بجدية|⚠️)/.test(s)) {
      return 'talking_strict';
    }
    if (tutorMode === 'fun' || /(ممتاز|برافو|عاش|شاطر|يا بطل|يا فنان|حكاية|هاها|ضحك|فرحان|أحسنت|احسنت|رائع|😂|😄|🎉)/.test(s)) {
      return 'talking_fun';
    }
    return 'talking';
  };

  const effectiveSpeechRate = Number((speechRate * getPersonaSpeechRateMultiplier(tutorMode)).toFixed(2));

  const playVoice = (text) => {
    if (!voiceEnabled || !text) {
      setMascotState('idle');
      return;
    }
    unlockTutorAudio();
    const talkState = resolveTalkingEmotion(text);
    speakTutorText(text, {
      voice: voicePersona,
      rate: effectiveSpeechRate,
      tutorMode,
      onProvider: () => {},
      onStart: () => setMascotState(talkState),
      onEnd: () => setMascotState('idle'),
    });
  };

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem('@shantat_board_theme_v1')
      .then((savedBoard) => {
        if (!mounted) return;
        if (savedBoard === 'white' || savedBoard === 'dark') {
          setBoardTheme(savedBoard);
        }
      })
      .catch(() => {});
    AsyncStorage.getItem('@shantat_tutor_mode_v1')
      .then((saved) => {
        if (!mounted) return;
        if (saved === 'calm' || saved === 'fun' || saved === 'strict') {
          setTutorMode(saved);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const focusStats = useMemo(() => {
    const vals = Object.values(checkpointResults);
    const answered = vals.length;
    const correct = vals.filter((v) => v?.isCorrect).length;
    return { answered, correct };
  }, [checkpointResults]);

  const handleCheckpointAnswer = (idx, resObj) => {
    setCheckpointResults((prev) => ({ ...prev, [idx]: resObj }));
    if (resObj?.isCorrect) {
      setMascotState('celebrating');
    } else if (tutorMode === 'strict') {
      setMascotState('angry');
    } else {
      setMascotState('sad');
    }
    setTimeout(() => {
      setMascotState((curr) =>
        curr === 'celebrating' || curr === 'angry' || curr === 'sad' ? 'idle' : curr
      );
    }, 2600);
  };

  // Instant 0ms Story-Driven Master Lesson (Zero loading spinner! Real-life story -> Visual -> Law -> Exam!)
  const instantMaster = useMemo(
    () =>
      buildInstantMasterLesson({
        subjectId: subjIdStr,
        subjectName: subjNameStr,
        lessonTitle,
        tutorMode,
        lessonFacts,
      }),
    [subjIdStr, subjNameStr, lessonTitle, tutorMode, lessonFacts]
  );

  const masteryCamp = useMemo(
    () => getMasteryCampForSubject(gradeIdStr, subjIdStr),
    [gradeIdStr, subjIdStr]
  );
  const [activeCampLesson, setActiveCampLesson] = useState(null);
  const isCampModeActive = contentMode === 'review' && Boolean(masteryCamp);
  const effectiveCampLesson = isCampModeActive
    ? activeCampLesson || masteryCamp?.parts?.[0]?.lessons?.[0] || null
    : null;

  const lessonScopeKey = `${gradeObj.id}::${subjObj.id}::${lessonTitle}::${contentMode}::${styleVariant}::${tutorMode}`;
  const segments = effectiveCampLesson?.segments
    ? effectiveCampLesson.segments
    : canonicalMap[lessonScopeKey] || instantMaster.segments;

  // Silently check canonical DB row in the background without any blocking loading state or cascading effect setState
  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    hasStartedInteractingRef.current = false;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), 8000) : null;

    fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        mode: contentMode === 'review' ? 'unit_review' : 'lesson_intro',
        styleVariant,
        tutorMode,
        gradeId: gradeObj.id,
        subjectId: subjObj.id,
        gradeName: gradeObj.name,
        subjectName: subjObj.name,
        unitTitle,
        lessonTitle,
        lessonSlug: activeLesson?.lessonSlug || activeLesson?.lesson_slug || '',
        lessonFacts,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (abortTimer) clearTimeout(abortTimer);
        if (!active || hasStartedInteractingRef.current) return;
        // Never downgrade a local curated lesson that already carries bespoke per-scene visuals
        const localHasBespokeVisuals = Boolean(instantMaster?.segments?.[0]?.sceneVisual);
        const serverHasBespokeVisuals = Boolean(data?.segments?.[0]?.sceneVisual);
        if (localHasBespokeVisuals && !serverHasBespokeVisuals) return;
        // Only swap in server segments if they come from a curated/canonical DB cache
        if (
          data?.canonical &&
          (data?.cached === 'redis' || data?.cached === 'supabase' || String(data?.engine || '').includes('admin-curated')) &&
          Array.isArray(data?.segments) &&
          data.segments.length >= 3
        ) {
          setCanonicalMap((prev) => ({ ...prev, [lessonScopeKey]: data.segments }));
        }
      })
      .catch(() => {
        if (abortTimer) clearTimeout(abortTimer);
      });

    // Also fetch top verified student Q&As for this lesson (for peer learning & zero-cost reuse)
    fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'qa_list',
        gradeId: gradeObj.id,
        subjectId: subjObj.id,
        lessonTitle,
        limit: 8,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (active && Array.isArray(d?.items)) setLessonQaBank(d.items);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (abortTimer) clearTimeout(abortTimer);
      if (controller) controller.abort();
      stopTutorSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, contentMode, styleVariant, tutorMode, lessonTitle, unitTitle, subjObj.id, gradeObj.id]);

  const currentSegment = segments[segIdx] || null;

  // Step reveal is now 100% synchronized with real spoken beats in playBeatAt()
  const handleSelectSegment = (idx) => {
    unlockTutorAudio();
    hasStartedInteractingRef.current = true;
    stopSyncedLesson();
    setSegIdx(idx);
    setSegmentCompleted(false);
    setRevealedCount(0);
    setPausedBeatIdx(0);
    setBoardQaNote(null);
    setLiveInteraction(null);
    setActiveBeatKind('diagram');
    setActiveStepIndex(-1);
    setActiveTerm(null);
    const seg = segments[idx];
    if (seg) {
      const beats = buildSegmentBeats(seg, false);
      if (beats.length > 0) {
        beatSessionRef.current += 1;
        const myId = beatSessionRef.current;
        setIsLessonPlaying(true);
        playBeatAt(beats, 0, myId);
      }
    }
  };

  const renderInteractiveLine = (rawText, baseStyle) => {
    const tokens = tokenizeGlossaryText(formatFormulaText(rawText));
    return (
      <Text style={baseStyle}>
        {tokens.map((tok, ti) =>
          tok.entry ? (
            <Text
              key={ti}
              onPress={() => setActiveTerm(tok.entry)}
              style={styles.glossaryInlineToken}
            >
              {tok.text}
            </Text>
          ) : (
            <Text key={ti}>{tok.text}</Text>
          )
        )}
      </Text>
    );
  };

  const handleSendChat = async (overrideMsg = null, overrideImg = null) => {
    const imgObj = overrideImg || pendingImage;
    const text = String(overrideMsg ?? chatInput).trim();
    if ((!text && !imgObj) || sendingChat) return;
    if (!overrideMsg) setChatInput('');
    if (!overrideImg && pendingImage) setPendingImage(null);
    setInputNotice('');

    const displayUserMsg = text || '📷 صورة سؤال — اشرحلي الحل خطوة بخطوة';
    const nextHistory = [
      ...chatHistory,
      { role: 'user', text: displayUserMsg, imageUri: imgObj?.dataUrl || null },
    ];
    setChatHistory(nextHistory);
    setSendingChat(true);
    setMascotState('thinking');
    stopTutorSpeech();

    try {
      const res = await fetch(`${PUBLIC_APP_URL}/api/tutor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          tutorMode,
          userId: user?.id || user?.identifier || '',
          gradeId: gradeObj.id,
          subjectId: subjObj.id,
          gradeName: gradeObj.name,
          subjectName: subjObj.name,
          unitTitle,
          lessonTitle,
          lessonSlug: activeLesson?.lessonSlug || activeLesson?.lesson_slug || '',
          message: text,
          imageBase64: imgObj?.base64 || '',
          imageMimeType: imgObj?.mimeType || 'image/jpeg',
          history: nextHistory.slice(-4).map((m) => ({ role: m.role, text: m.text })),
          lessonFacts,
        }),
      });
      const data = await res.json();
      if (typeof data?.dailyQuota?.remaining === 'number') {
        setDailyRemaining(data.dailyQuota.remaining);
      }
      const reply = data?.reply || 'اسألني عن أي قانون أو فكرة في الدرس وهشرحهالك ببساطة!';
      setChatHistory((prev) => [...prev, { role: 'tutor', text: reply, qaCached: Boolean(data?.qaCached) }]);
      if (data?.qaSaved) {
        setLessonQaBank((prev) => {
          if (prev.some((x) => x.question_text === text)) return prev;
          return [{ id: `new_${Date.now()}`, question_text: text, answer_text: reply, ask_count: 1 }, ...prev].slice(0, 8);
        });
      }
      setSendingChat(false);
      if (voiceEnabled) playVoice(reply);
      else setMascotState('idle');
    } catch {
      const fallback = 'تعذر الاتصال الآن — جرّب تاني بعد ثواني أو انتقل لتبويب «حل مع المدرّس».';
      setChatHistory((prev) => [...prev, { role: 'tutor', text: fallback }]);
      setSendingChat(false);
      setMascotState('idle');
    }
  };

  // Voice Question Input (Egyptian Arabic Web Speech Recognition — zero AI cost!)
  const handleToggleVoiceInput = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      setInputNotice('التسجيل الصوتي متاح على متصفح الويب (Chrome / Edge / Safari).');
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setInputNotice('متصفحك لا يدعم تحويل الصوت لنص — يمكنك تصوير السؤال أو كتابته.');
      return;
    }
    if (isListeningVoice && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListeningVoice(false);
      return;
    }
    stopTutorSpeech();
    setInputNotice('');
    try {
      const rec = new SpeechRec();
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setIsListeningVoice(true);
      rec.onresult = (evt) => {
        const transcript = String(evt?.results?.[0]?.[0]?.transcript || '').trim();
        setIsListeningVoice(false);
        if (transcript) {
          handleSendChat(transcript);
        } else {
          setInputNotice('لم أسمع السؤال بوضوح — جرّب تتكلم أقرب للميكروفون.');
        }
      };
      rec.onerror = () => {
        setIsListeningVoice(false);
        setInputNotice('تأكد من السماح للمتصفح باستخدام الميكروفون ثم جرّب تاني.');
      };
      rec.onend = () => setIsListeningVoice(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListeningVoice(false);
      setInputNotice('تعذر بدء الميكروفون الآن.');
    }
  };

  // Photo / Camera Question Compression (resizes to <= 900px JPEG ~80KB for instant upload)
  const handlePickImage = () => {
    if (Platform.OS !== 'web') {
      setInputNotice('تصوير السؤال متاح مباشرة من المتصفح الآن.');
      return;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleImageFileChange = (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      setInputNotice('اختر ملف صورة فقط (JPG أو PNG).');
      return;
    }
    setInputNotice('');
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new window.Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.78);
        const base64 = compressedUrl.split(',')[1] || '';
        setPendingImage({ dataUrl: compressedUrl, base64, mimeType: 'image/jpeg' });
      };
      img.onerror = () => setInputNotice('تعذر قراءة الصورة — جرّب صورة أخرى أوضح.');
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const currentPracticeQ = practiceQuestions[practiceIdx] || null;

  const handlePracticeSelect = (optIdx) => {
    if (practiceSelected !== null || !currentPracticeQ) return;
    setPracticeSelected(optIdx);
    const isRight = optIdx === currentPracticeQ.correctIndex;
    if (isRight) {
      setMascotState('celebrating');
      if (voiceEnabled) {
        speakTutorText(
          `عااش يا بطل! إجابة صحيحة. ${currentPracticeQ.hint || ''}`,
          {
            voice: voicePersona,
            rate: speechRate,
            onProvider: () => {},
            onStart: () => setMascotState('celebrating'),
            onEnd: () => setMascotState('idle'),
          }
        );
      }
    } else if (voiceEnabled) {
      playVoice(
        `محاولة جميلة يا بطل! الغلط هو أول خطوة للتفوّق. الإجابة الصح هي ${currentPracticeQ.options[currentPracticeQ.correctIndex]}. ${currentPracticeQ.hint || ''}`
      );
    }
  };

  const cycleRate = () => {
    setSpeechRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1));
  };

  const clearInteractionTimer = () => {
    if (interactionTimerRef.current) {
      clearInterval(interactionTimerRef.current);
      interactionTimerRef.current = null;
    }
  };

  const stopSyncedLesson = () => {
    beatSessionRef.current += 1;
    clearInteractionTimer();
    stopTutorSpeech();
    setIsLessonPlaying(false);
    setIsPreparingVoice(false);
    setMascotState('idle');
  };

  const buildSegmentBeats = (seg, isFirstSeg, targetSegIdx = segIdx) => {
    if (!seg) return [];
    const beats = [];
    const studentFirst = (user?.name || '').trim().split(' ')[0] || 'صديقي';
    const activeLessonTitle = effectiveCampLesson?.title || lessonTitle;
    if (isFirstSeg) {
      beats.push({
        kind: 'welcome',
        text: getPersonaWelcomeText(tutorMode, studentFirst, activeLessonTitle, subjObj.name),
      });
      const openTxt = effectiveCampLesson?.openingText || segments[0]?.openingText || instantMaster?.openingText;
      if (openTxt && (openTxt.body || (Array.isArray(openTxt.verses) && openTxt.verses.length > 0))) {
        const excerpt =
          openTxt.kind === 'poetry' && Array.isArray(openTxt.verses)
            ? openTxt.verses.map((v) => `${v.first}، ${v.second}`).join('. ')
            : String(openTxt.body || '');
        beats.push({
          kind: 'opening',
          text: isCampModeActive
            ? `أول حاجة نثبّت أهم ثوابت وقوانين المحور ده قدامنا على السبورة: ${excerpt}`
            : `أول حاجة هنقرأ مع بعض النص الأصلي للدرس قدامنا على السبورة: ${excerpt}`,
        });
      }
    }

    const pts = Array.isArray(seg.boardPoints) ? seg.boardPoints : [];
    const customExpl = Array.isArray(seg.beatExplanations) ? seg.beatExplanations : [];
    const rawSpeech = String(seg.speechText || '').trim();
    const sentences = rawSpeech
      ? rawSpeech.split(/(?<=[.؟!،\n])\s+/).map((s) => s.trim()).filter((s) => s.length > 6)
      : [];

    const isScienceOrMath = ['math', 'physics', 'chemistry', 'science', 'integrated_science', 'statistics'].includes(
      String(subjObj.id || '').toLowerCase()
    );
    const visualTitle = seg.sceneVisual?.header || seg.boardTitle || seg.title || lessonTitle;
    beats.push({
      kind: 'diagram',
      text: isScienceOrMath
        ? `بص معايا دلوقتي على المخطط والقانون قدامك في «${visualTitle}» عشان هنبني عليه كل الخطوات الجاية.`
        : `بص معايا دلوقتي على اللوحة التوضيحية قدامك على السبورة: «${visualTitle}»، وتعال نشرحها مع بعض خطوة خطوة ببساطة.`,
    });

    const remainingSentences = sentences.slice(1);
    const perStep = pts.length > 0 ? Math.max(1, Math.ceil(remainingSentences.length / pts.length)) : 1;

    pts.forEach((pt, idx) => {
      const written = String(pt || '').trim();
      let elaboration = '';
      if (customExpl[idx] && String(customExpl[idx]).trim().length > 12) {
        elaboration = String(customExpl[idx]).trim();
      } else {
        const chunk = remainingSentences.slice(idx * perStep, (idx + 1) * perStep).join(' ').trim();
        elaboration = chunk || 'ركّز في النقطة دي كويس لأنها مفتاح أساسي في أسئلة الامتحان.';
      }
      const personaElaboration = adaptSpokenBeatToPersona(elaboration, tutorMode, idx);
      // Exact 1-to-1 Voice-to-Board Sync:
      // Phase 1 (first writeRatio of beat): Teacher reads the EXACT line the stylus is writing!
      // Phase 2 (rest of beat): Stylus stops, live highlights/circles draw & Sanad speaks in chosen persona!
      const writtenHead = written.split(':')[0]?.trim() || written;
      const alreadyEchoed =
        elaboration.startsWith(written.slice(0, Math.min(20, written.length))) ||
        (writtenHead.length >= 6 && elaboration.slice(0, 36).includes(writtenHead));
      const fullSpoken = alreadyEchoed ? personaElaboration : `${written}. ${personaElaboration}`;
      const spokenWrittenLen = Math.max(8, normalizeArabicMathSpeech(written).length);
      const spokenTotalLen = Math.max(spokenWrittenLen + 16, normalizeArabicMathSpeech(fullSpoken).length);
      const writeRatio = Math.max(0.18, Math.min(0.32, spokenWrittenLen / spokenTotalLen));

      beats.push({
        kind: 'step',
        stepIndex: idx,
        writeRatio,
        text: fullSpoken,
      });

      const checkAnchorIdx = Math.min(1, Math.max(0, pts.length - 1));
      if (idx === checkAnchorIdx) {
        const interaction = deriveSegmentBoardInteraction(seg, targetSegIdx);
        beats.push({
          kind: 'interactive_check',
          interaction,
          text:
            interaction.askVoice ||
            'ثانية واحدة يا بطل.. كمّل معايا الكلمة دي على السبورة عشان أتأكد إنك مركز معايا!',
        });
      }
    });

    const insightBody = formatSmartInsightBody(seg);
    if (insightBody) {
      const insightMeta = getSmartInsightVariant(targetSegIdx, lessonTitle);
      beats.push({
        kind: 'trap',
        text: `${insightMeta.spokenLead} ${insightBody}`,
      });
    }
    return beats;
  };

  const playBeatAt = (beats, idx, sessionId) => {
    if (sessionId !== beatSessionRef.current) return;
    if (idx >= beats.length) {
      setIsLessonPlaying(false);
      setIsPreparingVoice(false);
      setMascotState('idle');
      setActiveBeatKind('idle');
      setActiveStepIndex(-1);
      setActiveSpokenText('');
      setBeatProgress(1);
      setPausedBeatIdx(0);
      setSegmentCompleted(true);
      return;
    }
    const beat = beats[idx];
    setPausedBeatIdx(idx);

    // Pre-fetch the NEXT beat's human voice in the background for 0ms gapless transition!
    if (voiceEnabled && idx + 1 < beats.length) {
      prefetchTutorAudio(beats[idx + 1].text, { voice: voicePersona, rate: effectiveSpeechRate, tutorMode });
    }

    const activateVisualsNow = () => {
      if (sessionId !== beatSessionRef.current) return;
      setIsPreparingVoice(false);
      setActiveSpokenText(beat.text);
      setActiveBeatKind(beat.kind);
      setActiveStepIndex(beat.kind === 'step' ? beat.stepIndex : -1);
      setBeatWriteRatio(typeof beat.writeRatio === 'number' ? beat.writeRatio : 0.2);
      setBeatProgress(0.02);
      setMascotState(beat.kind === 'welcome' ? 'talking_fun' : resolveTalkingEmotion(beat.text));
      if (beat.kind === 'step') {
        setRevealedCount((c) => Math.max(c, beat.stepIndex + 1));
      }
    };

    // ==================== LIVE MID-EXPLANATION INTERACTION + 5s PERSONA FOCUS CHECK ====================
    if (beat.kind === 'interactive_check' && beat.interaction) {
      clearInteractionTimer();
      const inter = beat.interaction;
      interactionContRef.current = {
        beats,
        nextIdx: idx + 1,
        interaction: inter,
        handled: false,
      };

      setLiveInteraction({
        status: 'waiting',
        countdownSec: 5,
        sentencePrefix: inter.sentencePrefix,
        options: inter.options,
        correctIndex: Number(inter.correctIndex) || 0,
        filledWord: '',
        isCorrect: null,
        bannerTitle: '',
        bannerText: '',
        confirmedFocus: false,
      });

      const startFiveSecCountdown = () => {
        if (sessionId !== beatSessionRef.current) return;
        if (interactionContRef.current?.handled) return;
        clearInteractionTimer();
        let left = 5;
        interactionTimerRef.current = setInterval(() => {
          if (sessionId !== beatSessionRef.current || interactionContRef.current?.handled) {
            clearInteractionTimer();
            return;
          }
          left -= 1;
          if (left > 0) {
            setLiveInteraction((prev) =>
              prev && prev.status === 'waiting' ? { ...prev, countdownSec: left } : prev
            );
          } else {
            clearInteractionTimer();
            triggerInteractionFocusWakeUp();
          }
        }, 1000);
      };

      if (!voiceEnabled) {
        activateVisualsNow();
        startFiveSecCountdown();
        return;
      }

      setIsPreparingVoice(true);
      speakTutorText(beat.text, {
        voice: voicePersona,
        rate: effectiveSpeechRate,
        onProvider: () => {},
        onStart: activateVisualsNow,
        onProgress: (p) => {
          if (sessionId === beatSessionRef.current) setBeatProgress(p);
        },
        onEnd: () => {
          if (sessionId === beatSessionRef.current && !interactionContRef.current?.handled) {
            setMascotState('idle');
            startFiveSecCountdown();
          }
        },
      });
      return;
    }

    if (!voiceEnabled) {
      activateVisualsNow();
      setBeatProgress(1);
      setTimeout(() => {
        if (sessionId === beatSessionRef.current) {
          playBeatAt(beats, idx + 1, sessionId);
        }
      }, 2800);
      return;
    }

    // Do NOT move the pen, mascot, or writing until the exact millisecond audio actually begins!
    setIsPreparingVoice(true);
    speakTutorText(beat.text, {
      voice: voicePersona,
      rate: effectiveSpeechRate,
      onProvider: () => {},
      onStart: activateVisualsNow,
      onProgress: (p) => {
        if (sessionId === beatSessionRef.current) {
          setBeatProgress(p);
        }
      },
      onEnd: () => {
        if (sessionId === beatSessionRef.current) {
          setBeatProgress(1);
          playBeatAt(beats, idx + 1, sessionId);
        }
      },
    });
  };

  // Pre-fetch Beat 0 (Warm Student Greeting) the moment the lesson loads so "ابدأ الدرس" fires with 0ms delay!
  useEffect(() => {
    if (!visible || loadingIntro || !segments[0] || !voiceEnabled) return;
    const firstBeats = buildSegmentBeats(segments[0], true);
    if (firstBeats[0]) {
      prefetchTutorAudio(firstBeats[0].text, { voice: voicePersona, rate: effectiveSpeechRate });
    }
    if (firstBeats[1]) {
      prefetchTutorAudio(firstBeats[1].text, { voice: voicePersona, rate: effectiveSpeechRate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, loadingIntro, segments, voiceEnabled, tutorMode]);

  // Fired when 5 seconds pass on BoardLiveCheckCard without student clicking:
  // Alerts student in their chosen mode (calm / fun / strict) to make sure they are focused, fills word on board, then resumes!
  const triggerInteractionFocusWakeUp = () => {
    const cont = interactionContRef.current;
    if (!cont || cont.handled) return;
    cont.handled = true;
    clearInteractionTimer();
    stopTutorSpeech();

    const cIdx = Number(cont.interaction?.correctIndex) || 0;
    const rightAns = cont.interaction?.options?.[cIdx] || cont.interaction?.options?.[0] || '';
    const studentFirst = (user?.name || '').trim().split(' ')[0] || 'بطل';
    const wake = getFocusWakeUpFeedback(tutorMode, studentFirst, rightAns);

    setLiveInteraction((prev) =>
      prev
        ? {
            ...prev,
            status: 'timeout_alert',
            countdownSec: 0,
            filledWord: rightAns,
            bannerTitle: wake.bannerTitle,
            bannerText: wake.bannerText,
          }
        : null
    );
    setMascotState(wake.mascotEmotion);
    setActiveSpokenText(wake.spokenText);

    beatSessionRef.current += 1;
    const nextSessionId = beatSessionRef.current;
    setIsLessonPlaying(true);

    const proceedToNextBeat = () => {
      if (nextSessionId !== beatSessionRef.current) return;
      playBeatAt(cont.beats, cont.nextIdx, nextSessionId);
    };

    if (!voiceEnabled) {
      setTimeout(proceedToNextBeat, 3000);
      return;
    }

    speakTutorText(wake.spokenText, {
      voice: voicePersona,
      rate: speechRate,
      onProvider: () => {},
      onStart: () => setMascotState(wake.mascotEmotion),
      onEnd: proceedToNextBeat,
    });
  };

  // Fired when student clicks an option on BoardLiveCheckCard within the 5 seconds!
  const handleSelectLiveInteractionOption = (optIdx) => {
    const cont = interactionContRef.current;
    if (!cont || cont.handled) return;
    cont.handled = true;
    clearInteractionTimer();
    stopTutorSpeech();

    const cIdx = Number(cont.interaction?.correctIndex) || 0;
    const isRight = optIdx === cIdx;
    const rightAns = cont.interaction?.options?.[cIdx] || cont.interaction?.options?.[0] || '';
    const fb = getInteractiveClickFeedback(tutorMode, isRight, rightAns);

    setLiveInteraction((prev) =>
      prev
        ? {
            ...prev,
            status: 'answered',
            countdownSec: 0,
            filledWord: rightAns,
            isCorrect: isRight,
            bannerTitle: isRight ? '🎉 تركيز عالمي (+10 XP)!' : '💡 ثبتنا الصح سوا على السبورة',
            bannerText: fb.bannerText,
          }
        : null
    );
    setMascotState(fb.mascotEmotion);
    setActiveSpokenText(fb.spokenText);

    beatSessionRef.current += 1;
    const nextSessionId = beatSessionRef.current;
    setIsLessonPlaying(true);

    const proceedToNextBeat = () => {
      if (nextSessionId !== beatSessionRef.current) return;
      playBeatAt(cont.beats, cont.nextIdx, nextSessionId);
    };

    if (!voiceEnabled) {
      setTimeout(proceedToNextBeat, 1600);
      return;
    }

    speakTutorText(fb.spokenText, {
      voice: voicePersona,
      rate: speechRate,
      onProvider: () => {},
      onStart: () => setMascotState(fb.mascotEmotion),
      onEnd: proceedToNextBeat,
    });
  };

  const handleConfirmFocused = () => {
    setLiveInteraction((prev) => (prev ? { ...prev, confirmedFocus: true } : null));
    setMascotState('celebrating');
  };

  const resumeLessonFromCurrentSpot = () => {
    const seg = segments[segIdx] || segments[0];
    if (!seg) return;
    const beats = buildSegmentBeats(seg, segIdx === 0);
    if (beats.length === 0) return;
    const resumeIdx = pausedBeatIdx < beats.length ? pausedBeatIdx : 0;
    setShowInlineBoardInput(false);
    beatSessionRef.current += 1;
    const myId = beatSessionRef.current;
    setIsLessonPlaying(true);
    playBeatAt(beats, resumeIdx, myId);
  };

  // 100% Synchronous Chalkboard Wipe ("بشّورة السبورة") + Restart from Beat 0
  const handleRestartFromBeginning = () => {
    unlockTutorAudio();
    hasStartedInteractingRef.current = true;
    stopSyncedLesson();
    if (stepTab !== 'explain') setStepTab('explain');
    const seg = segments[segIdx] || segments[0];
    if (!seg) return;
    const beats = buildSegmentBeats(seg, segIdx === 0);
    if (beats.length === 0) return;

    // Wipe every single trace of previous chalk lines AT MILLISECOND 0 before TTS audio even loads!
    setSegmentCompleted(false);
    setRevealedCount(0);
    setPausedBeatIdx(0);
    setBoardQaNote(null);
    setLiveInteraction(null);
    setShowInlineBoardInput(false);
    setActiveStepIndex(-1);
    setBeatProgress(0);
    setActiveBeatKind(beats[0]?.kind || 'welcome');

    beatSessionRef.current += 1;
    const myId = beatSessionRef.current;
    setIsLessonPlaying(true);
    playBeatAt(beats, 0, myId);
  };

  const handleToggleStartPauseLesson = () => {
    unlockTutorAudio();
    hasStartedInteractingRef.current = true;
    if (isLessonPlaying) {
      stopSyncedLesson();
      return;
    }
    if (stepTab !== 'explain') setStepTab('explain');
    const seg = segments[segIdx] || segments[0];
    if (!seg) return;
    const beats = buildSegmentBeats(seg, segIdx === 0);
    if (beats.length === 0) return;
    const startIdx = !segmentCompleted && pausedBeatIdx < beats.length ? pausedBeatIdx : 0;
    if (startIdx === 0) {
      handleRestartFromBeginning();
      return;
    }
    setShowInlineBoardInput(false);
    beatSessionRef.current += 1;
    const myId = beatSessionRef.current;
    setIsLessonPlaying(true);
    playBeatAt(beats, startIdx, myId);
  };

  // Answer student voice/text interruption RIGHT on the smart whiteboard as structured text,
  // play a short pre-recorded Moataz voice reaction (0ms, $0 live TTS), and ask "هل فهمت الإجابة؟"
  const handleInlineBoardQuestion = async (rawQuestion, { isSimplification = false } = {}) => {
    const qText = String(rawQuestion || '').trim();
    if (!qText || sendingChat) return;
    const shouldResume = shouldAutoResumeAfterQaRef.current || pausedBeatIdx > 0;
    shouldAutoResumeAfterQaRef.current = false;

    unlockTutorAudio();
    stopSyncedLesson();
    setShowInlineBoardInput(false);
    setInlineBoardDraft('');
    setSendingChat(true);
    setMascotState('thinking');
    setBoardQaNote({
      status: 'thinking',
      question: qText,
      answer: '',
      badge: isSimplification ? 'جاري التبسيط بمثال حياتي سهل…' : 'جاري تجهيز الحل على السبورة…',
      reactionText: '',
      shouldResume,
      writeOnBoard: true,
    });

    const nextHistory = [...chatHistory, { role: 'user', text: qText, imageUri: null }];
    setChatHistory(nextHistory);

    try {
      const res = await fetch(`${PUBLIC_APP_URL}/api/tutor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          tutorMode: 'calm',
          userId: user?.id || user?.identifier || '',
          gradeId: gradeObj.id,
          subjectId: subjObj.id,
          gradeName: gradeObj.name,
          subjectName: subjObj.name,
          unitTitle,
          lessonTitle: `${lessonTitle} (${currentSegment?.title || ''})`,
          message: qText,
          history: nextHistory.slice(-4).map((m) => ({ role: m.role, text: m.text })),
          lessonFacts,
        }),
      });
      const data = await res.json();
      if (typeof data?.dailyQuota?.remaining === 'number') {
        setDailyRemaining(data.dailyQuota.remaining);
      }
      const reply =
        data?.reply || 'سؤال ممتاز يا بطل! الفكرة ببساطة مرتبطة بالعلاقة الأساسية للدرس، اقرا الخطوات دي وقولي لو واضحة.';
      const reaction = pickMoatazQaReaction({
        question: qText,
        reply,
        qaCached: Boolean(data?.qaCached),
        seed: nextHistory.length,
      });

      const needsBoardWriting =
        /(سبورة|اكتب|مثال|قانون|معادلة|رسم|وضح|خطوات|فرق|قارن|برهان|استنتاج)/.test(qText) ||
        /[=→←∝÷×]/.test(reply) ||
        true;

      setChatHistory((prev) => [...prev, { role: 'tutor', text: reply, qaCached: Boolean(data?.qaCached) }]);
      setBoardQaNote({
        status: 'answering',
        question: qText,
        answer: reply,
        badge: isSimplification ? 'شرح أبسط بمثال حياتي 💡' : reaction.badge,
        reactionText: isSimplification ? '' : reaction.text,
        reactionAudioPath: reaction.audioPath,
        shouldResume,
        writeOnBoard: needsBoardWriting,
      });
      setSendingChat(false);

      // Play ONLY the short pre-recorded Moataz voice reaction (zero live TTS cost, zero robot voice!)
      if (voiceEnabled && !isSimplification && reaction?.audioPath) {
        playStaticClipUrl(reaction.audioPath, {
          rate: speechRate,
          onStart: () => setMascotState('talking_fun'),
          onEnd: () => setMascotState('idle'),
        });
      } else {
        setMascotState('idle');
      }
    } catch {
      const fallback = 'تعذر الاتصال اللحظي — تقدر تكمّل الشرح دلوقتي أو تسألني تاني في أي لحظة.';
      setBoardQaNote({
        status: 'answering',
        question: qText,
        answer: fallback,
        badge: 'تنبيه اتصال',
        reactionText: '',
        shouldResume,
        writeOnBoard: false,
      });
      setSendingChat(false);
      setMascotState('idle');
    }
  };

  // Interactive Comprehension Loop ("هل فهمت الإجابة؟")
  const handleQaUnderstood = () => {
    const resumeFlag = Boolean(boardQaNote?.shouldResume || pausedBeatIdx > 0);
    const cheer = pickMoatazFeedbackReaction('understood_yes', chatHistory.length);
    setMascotState('celebrating');
    setBoardQaNote((prev) =>
      prev
        ? {
            ...prev,
            status: 'understood',
            badge: cheer.badge,
            reactionText: cheer.text,
          }
        : null
    );
    const finishResume = () => {
      setMascotState('idle');
      setBoardQaNote(null);
      if (resumeFlag) {
        setTimeout(() => resumeLessonFromCurrentSpot(), 350);
      }
    };
    if (voiceEnabled && cheer?.audioPath) {
      playStaticClipUrl(cheer.audioPath, {
        rate: speechRate,
        onStart: () => setMascotState('celebrating'),
        onEnd: (played) => {
          setTimeout(finishResume, played ? 350 : 1200);
        },
      });
    } else {
      setTimeout(finishResume, 1100);
    }
  };

  const handleQaNeedsSimpler = () => {
    const prevQuestion = boardQaNote?.question || lessonTitle;
    const support = pickMoatazFeedbackReaction('understood_no', chatHistory.length);
    if (voiceEnabled && support?.audioPath) {
      playStaticClipUrl(support.audioPath, {
        rate: speechRate,
        onStart: () => setMascotState('talking'),
        onEnd: () => setMascotState('idle'),
      });
    }
    handleInlineBoardQuestion(
      `أنا لسه مش فاهم النقطة دي كويس: «${prevQuestion}» — بسّطهالي جدًا بمثال سهل من حياتنا اليومية وفي 3 نقط قصيرة واضحة جدًا.`,
      { isSimplification: true }
    );
  };

  // Auto-open initialQuestion (from "اشرحلي غلطتي على السبورة")
  useEffect(() => {
    if (!visible || !initialQuestion) return undefined;
    const t = setTimeout(() => {
      setStepTab('chat');
      handleSendChat(initialQuestion);
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialQuestion]);

  // GoPrep-style Push-to-Talk (Hold Spacebar on Desktop OR Press-and-Hold Mic on Mobile)
  const startPushToTalk = () => {
    if (isHoldingTalk) return;
    wasPlayingAtPttStartRef.current = isLessonPlaying;
    shouldAutoResumeAfterQaRef.current = isLessonPlaying || pausedBeatIdx > 0;
    pttHoldStartRef.current = getClockMs();
    stopSyncedLesson();
    setIsHoldingTalk(true);
    setMascotState('listening');
    pttTranscriptRef.current = '';

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        try {
          const rec = new SR();
          rec.lang = 'ar-EG';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev) => {
            let txt = '';
            for (let i = 0; i < ev.results.length; i++) {
              txt += ev.results[i][0]?.transcript || '';
            }
            pttTranscriptRef.current = txt.trim();
          };
          rec.onerror = () => {};
          rec.start();
          pttRecRef.current = rec;
        } catch {}
      }
    }
  };

  const endPushToTalk = () => {
    if (!isHoldingTalk) return;
    setIsHoldingTalk(false);
    const nowTs = getClockMs();
    const holdDurationMs = nowTs - (pttHoldStartRef.current || nowTs);
    const rec = pttRecRef.current;
    pttRecRef.current = null;

    let finalized = false;
    const finishPtt = () => {
      if (finalized) return;
      finalized = true;
      const spoken = String(pttTranscriptRef.current || '').trim();
      pttTranscriptRef.current = '';

      if (spoken && spoken.length >= 2) {
        handleInlineBoardQuestion(spoken);
        return;
      }

      // Quick tap on Spacebar (< 450ms) when already paused -> immediately resume from pausedBeatIdx!
      if (holdDurationMs < 450 && !wasPlayingAtPttStartRef.current && pausedBeatIdx > 0) {
        setMascotState('idle');
        resumeLessonFromCurrentSpot();
        return;
      }

      // Otherwise stay paused on the chalkboard and show quick inline question input + 1-click resume!
      setMascotState('idle');
      setShowInlineBoardInput(true);
    };

    if (rec) {
      try {
        rec.onend = finishPtt;
        rec.stop();
      } catch {
        finishPtt();
      }
      setTimeout(finishPtt, 650);
    } else {
      setTimeout(finishPtt, 120);
    }
  };

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      e.preventDefault();
      startPushToTalk();
    };
    const onKeyUp = (e) => {
      if (e.code !== 'Space') return;
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      e.preventDefault();
      endPushToTalk();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, isHoldingTalk]);

  if (!masteryCamp && !FEATURE_FLAGS.ENABLE_REGULAR_LESSONS_TUTOR) {
    return null;
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
        {/* ULTRA-SLIM 1-ROW CALM STUDIO HEADER (Zero Clutter!) */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {/* Left: Icon-First Utility Controls */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={handleFriendlyClose}
                style={styles.closeBtn}
                accessibilityLabel="إغلاق"
              >
                <AppIcon name="close" size={16} color="#F5F3FF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  if (voiceEnabled) {
                    stopTutorSpeech();
                    setMascotState('idle');
                  }
                  setVoiceEnabled((v) => !v);
                }}
                accessibilityLabel="تبديل الصوت"
              >
                <AppIcon name={voiceEnabled ? 'pulse' : 'xCircle'} size={15} color={voiceEnabled ? '#C4B5FD' : '#94A3B8'} />
              </TouchableOpacity>
              <FocusTimerPill minutes={25} />
              <TouchableOpacity style={styles.speedPill} onPress={cycleRate}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#E9D5FF' }}>{speechRate}x</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.speedPill, contentMode === 'review' && { backgroundColor: '#7C3AED', borderColor: '#A78BFA' }]}
                onPress={() => {
                  if (masteryCamp) return;
                  stopSyncedLesson();
                  setSegIdx(0);
                  setRevealedCount(0);
                  setSegmentCompleted(false);
                  setPausedBeatIdx(0);
                  setBoardQaNote(null);
                  setStepTab('explain');
                  setContentMode((m) => (m === 'lesson' ? 'review' : 'lesson'));
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#F5F3FF' }}>
                  {masteryCamp
                    ? 'معسكر المراجعة 🏆'
                    : contentMode === 'review'
                      ? 'مراجعة'
                      : 'شرح'}
                </Text>
              </TouchableOpacity>
              {contentMode === 'lesson' && (
                <TouchableOpacity
                  style={[styles.speedPill, styleVariant === 'simple' && { backgroundColor: '#0891B2', borderColor: '#22D3EE' }]}
                  onPress={() => {
                    stopSyncedLesson();
                    setSegIdx(0);
                    setRevealedCount(0);
                    setSegmentCompleted(false);
                    setPausedBeatIdx(0);
                    setBoardQaNote(null);
                    setStepTab('explain');
                    setStyleVariant((v) => (v === 'simple' ? 'standard' : 'simple'));
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#F5F3FF' }}>
                    {styleVariant === 'simple' ? 'أسلوب أبسط ✓' : 'أسلوب تاني'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Right: Lesson Title + Clean Dropdown Trigger */}
            <TouchableOpacity
              style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}
              onPress={() => lessonsList.length > 1 && setShowLessonPicker((v) => !v)}
            >
              {lessonsList.length > 1 && <AppIcon name="chevronDown" size={15} color="#C4B5FD" />}
              <View style={{ alignItems: 'flex-end', flexShrink: 1, minWidth: 0 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {contentMode === 'review' ? `مراجعة: ${unitTitle || lessonTitle}` : lessonTitle}
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {subjObj.name} • ريان AI
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Quick Subject Switcher Bar inside TutorModal so student can switch subjects directly */}
          {subjectChips.length > 1 && onSelectSubject && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexDirection: 'row-reverse', gap: 6, paddingTop: 4 }}
            >
              {subjectChips.map((s) => {
                const isSubjActive = s.id === subjIdStr;
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      if (s.id === subjIdStr) return;
                      stopSyncedLesson();
                      setMascotState('idle');
                      setShowLessonPicker(false);
                      onSelectSubject(s.id);
                    }}
                    style={[
                      styles.speedPill,
                      {
                        height: 30,
                        paddingHorizontal: 12,
                        backgroundColor: isSubjActive ? '#7C3AED' : '#1D1836',
                        borderColor: isSubjActive ? '#C4B5FD' : '#2D274E',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: isSubjActive ? '900' : '700', color: '#F5F3FF' }}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Collapsible Lesson Picker Dropdown (Hidden until tapped!) */}
          {showLessonPicker && lessonsList.length > 1 && (
            <View style={styles.lessonDropdown}>
              <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled>
                {lessonsList.map((l) => {
                  const isCurr = (activeLesson?.id || activeLesson?.lessonTitle) === (l.id || l.lessonTitle);
                  return (
                    <TouchableOpacity
                      key={l.id || l.title}
                      style={[
                        styles.lessonDropItem,
                        isCurr && { backgroundColor: 'rgba(124, 58, 237, 0.28)' },
                      ]}
                      onPress={() => {
                        stopSyncedLesson();
                        setMascotState('idle');
                        setSegIdx(0);
                        setRevealedCount(0);
                        setSegmentCompleted(false);
                        setPausedBeatIdx(0);
                        setBoardQaNote(null);
                        setPickedLesson(l);
                        setShowLessonPicker(false);
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: isCurr ? '800' : '600', color: '#F5F3FF', textAlign: 'right' }}>
                        {l.lessonTitle || l.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {exitResumeToast && (
            <View
              style={{
                marginBottom: 10,
                paddingHorizontal: 14,
                paddingVertical: 11,
                borderRadius: 14,
                backgroundColor: 'rgba(16, 185, 129, 0.18)',
                borderWidth: 1.5,
                borderColor: '#34D399',
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#34D399', textAlign: 'right' }}>
                💾 حفظتلك مكانك بالظبط يا بطل — أول ما ترجع هنكمّل من نفس النقطة!
              </Text>
            </View>
          )}
          <View style={[styles.studioSplit, { flexDirection: isWide ? 'row' : 'column' }]}>
            {/* SIDE SPEAKER PANEL: Sticky on Wide Desktop, Sleek Responsive Grid on Tablet & Phone! */}
            <View
              style={[
                styles.tutorPanel,
                {
                  width: isWide ? 248 : '100%',
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  flexDirection: isTabletSplit ? 'row' : 'column',
                  alignItems: 'center',
                },
                Platform.OS === 'web'
                  ? {
                      ...(isWide ? { position: 'sticky', top: 12 } : null),
                      boxShadow:
                        theme.mode === 'light'
                          ? '0 10px 28px rgba(45, 27, 105, 0.055)'
                          : '0 18px 42px rgba(0, 0, 0, 0.42)',
                    }
                  : null,
              ]}
            >
              <View style={{ alignItems: 'center', flexShrink: 0 }}>
                <TutorMascot
                  state={isLessonPlaying && mascotState === 'idle' ? 'talking' : mascotState}
                  subjectId={subjObj.id}
                  tutorMode={tutorMode}
                  compact={!isWide}
                  theme={theme}
                  size={1.0}
                />
              </View>

              <View style={{ flex: isTabletSplit ? 1 : 0, width: isTabletSplit ? undefined : '100%', gap: 9 }}>
                {/* Unified Official Teacher Voice Badge ("ريان") — Zero 3-mode clutter! */}
                <View
                  style={{
                    flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    borderRadius: 12,
                    backgroundColor: 'rgba(124, 58, 237, 0.14)',
                    borderWidth: 1,
                    borderColor: 'rgba(167, 139, 250, 0.45)',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: theme.brand || '#A78BFA' }}>
                    🎙️ المعلّم الرسمي: بصوت «ريان»
                  </Text>
                </View>

                {/* Control 1: Unified Primary Button — ابدأ الدرس / إيقاف / كمّل الدرس */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleToggleStartPauseLesson}
                  style={[
                    styles.voiceMainBtn,
                    !isWide && { height: 42 },
                    {
                      backgroundColor: isLessonPlaying ? '#BE123C' : (theme.brand || '#7C3AED'),
                    },
                    Platform.OS === 'web' && !isLessonPlaying
                      ? {
                          backgroundImage: 'linear-gradient(90deg, #7C3AED 0%, #6D28D9 55%, #0891B2 100%)',
                          boxShadow: '0 6px 20px rgba(124, 58, 237, 0.34)',
                        }
                      : null,
                  ]}
                >
                  <AppIcon name={isLessonPlaying ? 'xCircle' : 'play'} size={16} color="#FFFFFF" />
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' }}>
                    {isPreparingVoice
                      ? 'جاري تجهيز الصوت...'
                      : isLessonPlaying
                        ? 'إيقاف مؤقت للشرح'
                        : segmentCompleted
                          ? 'إعادة الشرح'
                          : pausedBeatIdx > 0
                            ? 'استكمال الشرح'
                            : 'ابدأ الدرس فورًا'}
                  </Text>
                </TouchableOpacity>

                {/* Control 2: GoPrep-style Push-to-Talk (Hold Spacebar / Press-and-Hold Mic) */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPressIn={startPushToTalk}
                  onPressOut={endPushToTalk}
                  style={[
                    styles.studioGlassBtn,
                    {
                      width: '100%',
                      flex: 0,
                      paddingVertical: 9,
                      backgroundColor: isHoldingTalk ? '#0891B2' : theme.cardSoft,
                      borderColor: isHoldingTalk ? '#22D3EE' : theme.border,
                    },
                  ]}
                >
                  <AppIcon name="pulse" size={14} color={isHoldingTalk ? '#FFFFFF' : (theme.teal || theme.primary)} />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: isHoldingTalk ? '#FFFFFF' : theme.text }}>
                    {isHoldingTalk ? 'اتكلم الآن... اترك للإرسال' : 'اضغط المسطرة أو هنا لسؤال ريان'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    setStepTab('chat');
                    handleSendChat(
                      `أنا مش فاهم خالص درس «${lessonTitle}» في مادة ${subjObj.name} — اشرحهولي ببساطة جدًا كأني في خامسة ابتدائي بمثال من حياتنا اليومية وجمل سهلة ومرحة.`
                    );
                  }}
                  style={{
                    alignSelf: 'stretch',
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: theme.goldAccent || '#D97706',
                    backgroundColor: theme.goldSoft || '#FEF7E6',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.gold || '#9A5508' }}>
                    مش فاهم خالص — اشرحلي ببساطة جدًا
                  </Text>
                </TouchableOpacity>

                {/* Compact Secondary Row (Photo/Question + Practice) */}
                <View style={styles.controlsMiniRow}>
                  <TouchableOpacity
                    style={[styles.studioGlassBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                    onPress={() => setStepTab(stepTab === 'chat' ? 'explain' : 'chat')}
                  >
                    <AppIcon name="compass" size={14} color={theme.teal || theme.primary} />
                    <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                      {stepTab === 'chat' ? 'السبورة' : 'صورة وسؤال'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.studioGlassBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                    onPress={() => setStepTab(stepTab === 'practice' ? 'explain' : 'practice')}
                  >
                    <AppIcon name="zap" size={14} color={theme.teal || theme.primary} />
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                      {stepTab === 'practice' ? 'الشرح' : 'اختبر نفسك'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* RIGHT 65%: Live Synced SmartWhiteboard + Discussion / Practice */}
            <View style={{ flex: 1, width: isWide ? undefined : '100%', maxWidth: '100%', minWidth: 0, gap: 12 }}>

          {/* INTERACTIVE VOICE-TO-BOARD Q&A CARD + COMPREHENSION CHECK ("هل فهمت الإجابة؟") */}
          {boardQaNote && (
            <View
              style={{
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: boardQaNote.status === 'understood' ? '#34D399' : '#A78BFA',
                backgroundColor: boardTheme === 'white' ? '#F8FAFC' : '#131B33',
                padding: 15,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor:
                      boardQaNote.status === 'understood'
                        ? 'rgba(52, 211, 153, 0.18)'
                        : 'rgba(167, 139, 250, 0.2)',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '900',
                      color: boardQaNote.status === 'understood' ? '#10B981' : '#A78BFA',
                    }}
                  >
                    {boardQaNote.badge || 'رد ريان على السبورة 💡'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setBoardQaNote(null)} style={{ padding: 4 }}>
                  <AppIcon name="close" size={15} color={boardTheme === 'white' ? '#475569' : '#94A3B8'} />
                </TouchableOpacity>
              </View>

              {boardQaNote.question ? (
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '800',
                    color: boardTheme === 'white' ? '#475569' : '#CBD5E1',
                    textAlign: 'right',
                  }}
                >
                  سؤالك: «{boardQaNote.question}»
                </Text>
              ) : null}

              {boardQaNote.reactionText ? (
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '900',
                    color: boardQaNote.status === 'understood' ? '#10B981' : '#38BDF8',
                    textAlign: 'right',
                  }}
                >
                  🎙️ {boardQaNote.reactionText}
                </Text>
              ) : null}

              {boardQaNote.status === 'thinking' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#94A3B8' }}>
                    جاري كتابة الإجابة المنظمة على السبورة...
                  </Text>
                  <ActivityIndicator size="small" color="#A78BFA" />
                </View>
              ) : boardQaNote.answer ? (
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '700',
                    lineHeight: 24,
                    color: boardTheme === 'white' ? '#0F172A' : '#F8FAFC',
                    textAlign: 'right',
                  }}
                >
                  {formatFormulaText(boardQaNote.answer)}
                </Text>
              ) : null}

              {boardQaNote.status === 'answering' && (
                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: 'rgba(148, 163, 184, 0.22)',
                    paddingTop: 10,
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '900',
                      color: boardTheme === 'white' ? '#334155' : '#E2E8F0',
                      textAlign: 'right',
                    }}
                  >
                    هل فهمت الإجابة؟
                  </Text>
                  <View
                    style={{
                      flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleQaUnderstood}
                      style={{
                        flex: 1,
                        minWidth: 160,
                        backgroundColor: '#059669',
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#FFFFFF' }}>
                        ✔ أيوة فهمت — كمّل الشرح
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleQaNeedsSimpler}
                      style={{
                        flex: 1,
                        minWidth: 160,
                        backgroundColor: 'rgba(249, 115, 22, 0.16)',
                        borderWidth: 1.5,
                        borderColor: '#FB923C',
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#FB923C' }}>
                        🔄 لسه مش واضحة — بسّطهالي أكتر
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* TAB 1: EXPLAIN + CHALKBOARD (OR 4-PART MASTERY REVIEW CAMP WHEN ACTIVE) */}
          {stepTab === 'explain' && isCampModeActive && masteryCamp && (
            <MasteryReviewCampView
              camp={masteryCamp}
              userKey={user?.id || user?.identifier || 'guest'}
              studentName={user?.name || ''}
              boardTheme={boardTheme}
              apiUrl={PUBLIC_APP_URL}
              isBoardCompleted={segments.length > 0 && segIdx >= segments.length - 1 && segmentCompleted}
              onActiveLessonChange={(nextCampLes) => {
                if (!nextCampLes || nextCampLes.id === activeCampLesson?.id) return;
                stopSyncedLesson();
                setMascotState('idle');
                setSegIdx(0);
                setRevealedCount(0);
                setSegmentCompleted(false);
                setPausedBeatIdx(0);
                setRevealAllBoard(false);
                setActiveTerm(null);
                setActiveCampLesson(nextCampLes);
              }}
              onSpeakFeedback={(txt) => {
                if (voiceEnabled && txt) playVoice(txt);
              }}
              onRecordCampActivity={onRecordCampActivity}
              renderMasterBoard={(campLesson) => {
                const showPrimaryDiagram = Boolean(
                  campLesson?.diagramId && (isLessonPlaying || revealedCount > 0 || revealAllBoard || segmentCompleted)
                );
                const showSecondaryDiagram = Boolean(
                  campLesson?.secondaryDiagramId && (revealedCount >= 2 || revealAllBoard || segmentCompleted)
                );
                return (
                <View style={{ gap: 10 }}>
                  <ContinuousMasterBoard
                    segments={segments}
                    activeSegIdx={segIdx}
                    subjectId={subjObj.id}
                    subjectName={subjObj.name}
                    gradeName={gradeObj.name}
                    unitTitle={campLesson?.badge || masteryCamp.termLabel}
                    lessonTitle={campLesson?.title || masteryCamp.title}
                    openingText={campLesson?.openingText || segments[0]?.openingText || null}
                    tutorMode={tutorMode}
                    revealedCount={revealedCount}
                    activeBeatKind={activeBeatKind}
                    activeStepIndex={activeStepIndex}
                    beatProgress={beatProgress}
                    beatWriteRatio={beatWriteRatio}
                    activeSpokenText={activeSpokenText}
                    isTalking={isLessonPlaying || mascotState === 'talking'}
                    isLessonPlaying={isLessonPlaying}
                    isPaused={!isLessonPlaying && pausedBeatIdx > 0 && !segmentCompleted}
                    isLessonCompleted={segments.length > 0 && segIdx >= segments.length - 1 && segmentCompleted}
                    boardTheme={boardTheme}
                    onChangeBoardTheme={handleChangeBoardTheme}
                    revealAll={revealAllBoard}
                    onToggleRevealAll={() => setRevealAllBoard((v) => !v)}
                    onPlayOrResume={handleToggleStartPauseLesson}
                    onPauseLesson={stopSyncedLesson}
                    onSelectSegment={(idx) => {
                      setRevealAllBoard(false);
                      handleSelectSegment(idx);
                    }}
                    onRestartFromBeginning={() => {
                      setRevealAllBoard(false);
                      handleRestartFromBeginning();
                    }}
                    onExportPdf={() => {
                      const html = buildLessonPdfHtml({
                        gradeName: gradeObj.name,
                        subjectName: subjObj.name,
                        unitTitle: campLesson?.badge || masteryCamp.termLabel,
                        lessonTitle: campLesson?.title || masteryCamp.title,
                        tutorMode,
                        openingText: campLesson?.openingText || null,
                        segments,
                      });
                      exportBrandedPdf({ html, title: campLesson?.title || masteryCamp.title });
                    }}
                    onSpeakLine={(line, idx, sIdx, sanadNote) => {
                      unlockTutorAudio();
                      stopSyncedLesson();
                      const stepIdx = typeof idx === 'number' ? idx : -1;
                      const spokenFull = sanadNote ? `${line}. ${sanadNote}` : line;
                      if (typeof sIdx === 'number' && sIdx !== segIdx) setSegIdx(sIdx);
                      setActiveSpokenText(spokenFull);
                      if (!voiceEnabled) {
                        setActiveBeatKind('step');
                        setActiveStepIndex(stepIdx);
                        setBeatProgress(1);
                        return;
                      }
                      speakTutorText(spokenFull, {
                        voice: voicePersona,
                        rate: effectiveSpeechRate,
                        onProvider: () => {},
                        onStart: () => {
                          setMascotState(resolveTalkingEmotion(spokenFull));
                          setActiveBeatKind('step');
                          setActiveStepIndex(stepIdx);
                          setBeatWriteRatio(0.24);
                          setBeatProgress(0.02);
                        },
                        onProgress: (pr) => setBeatProgress(pr),
                        onEnd: () => {
                          setBeatProgress(1);
                          setMascotState('idle');
                        },
                      });
                    }}
                    onSelectTerm={setActiveTerm}
                    liveInteraction={liveInteraction}
                    onSelectInteractionOption={handleSelectLiveInteractionOption}
                    onConfirmFocused={handleConfirmFocused}
                    arrowMap={null}
                    theme={theme}
                  />
                  {showPrimaryDiagram ? (
                    <ScienceDiagramCard
                      diagramId={campLesson.diagramId}
                      boardTheme={boardTheme}
                      animateDraw
                      inlineInBoard
                    />
                  ) : null}
                  {showSecondaryDiagram ? (
                    <ScienceDiagramCard
                      diagramId={campLesson.secondaryDiagramId}
                      boardTheme={boardTheme}
                      animateDraw
                      inlineInBoard
                    />
                  ) : null}
                  {activeTerm && (
                    <View style={styles.glossaryPopover}>
                      <View style={styles.glossaryPopHeader}>
                        <TouchableOpacity onPress={() => setActiveTerm(null)} style={styles.glossaryCloseBtn}>
                          <AppIcon name="close" size={14} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text style={styles.glossaryPopTitle}>{activeTerm.title}</Text>
                          {activeTerm.unit ? <Text style={styles.glossaryPopUnit}>{activeTerm.unit}</Text> : null}
                        </View>
                      </View>
                      <Text style={styles.glossaryPopMeaning}>{formatFormulaText(activeTerm.meaning)}</Text>
                      <View style={styles.glossaryPopActions}>
                        <TouchableOpacity
                          onPress={() => playVoice(`${activeTerm.title}. ${activeTerm.meaning}`)}
                          style={styles.glossaryActionBtn}
                        >
                          <Text style={styles.glossaryActionText}>🔊 اسمع معناه</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
                );
              }}
            />
          )}

          {stepTab === 'explain' && !isCampModeActive && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {masteryCamp && (
                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={() => {
                    stopSyncedLesson();
                    setSegIdx(0);
                    setRevealedCount(0);
                    setSegmentCompleted(false);
                    setPausedBeatIdx(0);
                    setContentMode('review');
                  }}
                  style={{
                    flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    paddingVertical: 11,
                    paddingHorizontal: 14,
                    borderRadius: 14,
                    marginBottom: 10,
                    backgroundColor: 'rgba(124, 58, 237, 0.16)',
                    borderWidth: 1.5,
                    borderColor: '#A78BFA',
                  }}
                >
                  <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '900', color: theme.text }}>
                    🏆 معسكر مراجعة الترم الأول الشامل جاهز (4 أجزاء + تصحيح المقالي + محاكي آخر الترم)
                  </Text>
                  <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#7C3AED' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFFFFF' }}>ابدأ المعسكر ←</Text>
                  </View>
                </TouchableOpacity>
              )}
              {loadingIntro || !currentSegment ? (
                <View style={{ padding: 24, alignItems: 'center', gap: 10 }}>
                  <ActivityIndicator size="large" color={theme.primary} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.muted }}>
                    جاري تحضير سبورة الدرس الكاملة (يُحفظ مرة واحدة للأبد)...
                  </Text>
                </View>
              ) : (
                <>
                  {/* Inline Quick Question & Instant Resume Strip right on the Chalkboard */}
                  {showInlineBoardInput && (
                    <View
                      style={{
                        flexDirection: 'row-reverse',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 8,
                        padding: 10,
                        borderRadius: 14,
                        backgroundColor: '#13182E',
                        borderWidth: 1.5,
                        borderColor: '#8B5CF6',
                        marginBottom: 8,
                      }}
                    >
                      <TextInput
                        value={inlineBoardDraft}
                        onChangeText={setInlineBoardDraft}
                        onSubmitEditing={() => {
                          if (inlineBoardDraft.trim()) handleInlineBoardQuestion(inlineBoardDraft);
                        }}
                        placeholder="اسأل ريان هنا... هيرد عليك (شفهيًا أو على السبورة) ويكمّل الشرح من نفس النقطة"
                        placeholderTextColor="#94A3B8"
                        style={{
                          flex: 1,
                          minWidth: 200,
                          color: '#FFFFFF',
                          fontSize: 13.5,
                          fontWeight: '700',
                          textAlign: 'right',
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => {
                          if (inlineBoardDraft.trim()) handleInlineBoardQuestion(inlineBoardDraft);
                        }}
                        style={[styles.canonicalBadge, { backgroundColor: '#0891B2', borderColor: '#67E8F9' }]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFFFFF' }}>اسأل وكمّل ↵</Text>
                      </TouchableOpacity>
                      {pausedBeatIdx > 0 && (
                        <TouchableOpacity
                          onPress={resumeLessonFromCurrentSpot}
                          style={[styles.canonicalBadge, { backgroundColor: '#7C3AED', borderColor: '#C4B5FD' }]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFFFFF' }}>▶ كمّل الشرح فورًا</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => setShowInlineBoardInput(false)}
                        style={{ paddingHorizontal: 6 }}
                      >
                        <AppIcon name="close" size={14} color="#CBD5E1" />
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* CONTINUOUS FULL-LESSON MASTER WHITEBOARD (Dark Cinema <-> Crisp White + Stylus + Opening Text + Curved-Arrow Notes!) */}
                  <ContinuousMasterBoard
                    segments={segments}
                    activeSegIdx={segIdx}
                    subjectId={subjObj.id}
                    subjectName={subjObj.name}
                    gradeName={gradeObj.name}
                    unitTitle={unitTitle}
                    lessonTitle={lessonTitle}
                    openingText={segments[0]?.openingText || instantMaster?.openingText || null}
                    tutorMode={tutorMode}
                    revealedCount={revealedCount}
                    activeBeatKind={activeBeatKind}
                    activeStepIndex={activeStepIndex}
                    beatProgress={beatProgress}
                    beatWriteRatio={beatWriteRatio}
                    activeSpokenText={activeSpokenText}
                    isTalking={isLessonPlaying || mascotState === 'talking'}
                    isLessonPlaying={isLessonPlaying}
                    isPaused={!isLessonPlaying && pausedBeatIdx > 0 && !segmentCompleted}
                    isLessonCompleted={segments.length > 0 && segIdx >= segments.length - 1 && segmentCompleted}
                    boardTheme={boardTheme}
                    onChangeBoardTheme={handleChangeBoardTheme}
                    revealAll={revealAllBoard}
                    onToggleRevealAll={() => setRevealAllBoard((v) => !v)}
                    onPlayOrResume={handleToggleStartPauseLesson}
                    onPauseLesson={stopSyncedLesson}
                    onSelectSegment={(idx) => {
                      setRevealAllBoard(false);
                      handleSelectSegment(idx);
                    }}
                    onRestartFromBeginning={() => {
                      setRevealAllBoard(false);
                      handleRestartFromBeginning();
                    }}
                    onExportPdf={() => {
                      const html = buildLessonPdfHtml({
                        gradeName: gradeObj.name,
                        subjectName: subjObj.name,
                        unitTitle,
                        lessonTitle,
                        tutorMode,
                        openingText: instantMaster?.openingText || null,
                        segments,
                      });
                      exportBrandedPdf({ html, title: lessonTitle });
                    }}
                    onSpeakLine={(line, idx, sIdx, sanadNote) => {
                      unlockTutorAudio();
                      stopSyncedLesson();
                      const stepIdx = typeof idx === 'number' ? idx : -1;
                      const spokenFull = sanadNote ? `${line}. ${sanadNote}` : line;
                      if (typeof sIdx === 'number' && sIdx !== segIdx) {
                        setSegIdx(sIdx);
                      }
                      setActiveSpokenText(spokenFull);
                      if (!voiceEnabled) {
                        setActiveBeatKind('step');
                        setActiveStepIndex(stepIdx);
                        setBeatProgress(1);
                        return;
                      }
                      speakTutorText(spokenFull, {
                        voice: voicePersona,
                        rate: effectiveSpeechRate,
                        onProvider: () => {},
                        onStart: () => {
                          setMascotState(resolveTalkingEmotion(spokenFull));
                          setActiveBeatKind('step');
                          setActiveStepIndex(stepIdx);
                          setBeatWriteRatio(0.24);
                          setBeatProgress(0.02);
                        },
                        onProgress: (p) => setBeatProgress(p),
                        onEnd: () => {
                          setBeatProgress(1);
                          setMascotState('idle');
                        },
                      });
                    }}
                    onSelectTerm={setActiveTerm}
                    liveInteraction={liveInteraction}
                    onSelectInteractionOption={handleSelectLiveInteractionOption}
                    onConfirmFocused={handleConfirmFocused}
                    arrowMap={arrowMap}
                    theme={theme}
                  />

                  {/* Keep SmartWhiteboard fallback hook hidden when ContinuousMasterBoard is active */}
                  {false && (
                  <SmartWhiteboard
                    theme={theme}
                    subjectId={subjObj.id}
                    lessonTitle={lessonTitle}
                    segIdx={segIdx}
                    tutorMode={tutorMode}
                    segment={currentSegment}
                    revealedCount={revealedCount}
                    isTalking={isLessonPlaying || mascotState === 'talking'}
                    activeBeatKind={activeBeatKind}
                    activeStepIndex={activeStepIndex}
                    beatProgress={beatProgress}
                    beatWriteRatio={beatWriteRatio}
                    boardQaNote={boardQaNote}
                    liveInteraction={liveInteraction}
                    onSelectInteractionOption={handleSelectLiveInteractionOption}
                    onConfirmFocused={handleConfirmFocused}
                    intuitionQuestion={segIdx <= 1 ? instantMaster?.intuitionQuestion || null : null}
                    onRestartFromBeginning={handleRestartFromBeginning}
                    onResumeLesson={pausedBeatIdx > 0 ? resumeLessonFromCurrentSpot : null}
                    glossary={extractGlossaryForSegment(currentSegment)}
                    activeTerm={activeTerm}
                    onSelectTerm={setActiveTerm}
                    onStartLesson={handleToggleStartPauseLesson}
                    onRevealAll={() => setRevealedCount((currentSegment.boardPoints || []).length)}
                    onSpeakLine={(line, idx, sIdx, sanadNote) => {
                      unlockTutorAudio();
                      stopSyncedLesson();
                      const stepIdx = typeof idx === 'number' ? idx : -1;
                      const spokenFull = sanadNote ? `${line}. ${sanadNote}` : line;
                      if (typeof sIdx === 'number' && sIdx !== segIdx) {
                        setSegIdx(sIdx);
                      }
                      setActiveSpokenText(spokenFull);
                      if (!voiceEnabled) {
                        setActiveBeatKind('step');
                        setActiveStepIndex(stepIdx);
                        setBeatProgress(1);
                        return;
                      }
                      speakTutorText(spokenFull, {
                        voice: voicePersona,
                        rate: effectiveSpeechRate,
                        onProvider: () => {},
                        onStart: () => {
                          setMascotState(resolveTalkingEmotion(spokenFull));
                          setActiveBeatKind('step');
                          setActiveStepIndex(stepIdx);
                          setBeatWriteRatio(0.24);
                          setBeatProgress(0.02);
                        },
                        onProgress: (p) => setBeatProgress(p),
                        onEnd: () => {
                          setBeatProgress(1);
                          setMascotState('idle');
                        },
                      });
                    }}
                    renderInteractiveLine={renderInteractiveLine}
                  />
                  )}

                  {arrowMap ? <LessonArrowMapCard arrowMap={arrowMap} theme={theme} /> : null}

                  <StackedFlashcardsDeck
                    segments={segments}
                    lessonTitle={lessonTitle}
                    isLtr={isLtrSubject(subjObj.id, subjObj.name)}
                  />

                  <LessonCheckpointCard
                    theme={theme}
                    segment={currentSegment}
                    segIdx={segIdx}
                    tutorMode={tutorMode}
                    result={checkpointResults[segIdx] || null}
                    focusStats={focusStats}
                    hasNextSegment={segIdx + 1 < segments.length}
                    onAnswer={handleCheckpointAnswer}
                    onNextSegment={() => handleSelectSegment(segIdx + 1)}
                    onSimplify={() => {
                      setStepTab('chat');
                      handleSendChat(`بسّطلي «${currentSegment.title}» بمثال تاني سهل`);
                    }}
                    onSpeakFeedback={(text) => {
                      if (voiceEnabled && text) playVoice(text);
                    }}
                  />

                  {/* Floating Glossary Definition Box (when a keycap is tapped) */}
                  {activeTerm && (
                    <View style={styles.glossaryPopover}>
                      <View style={styles.glossaryPopHeader}>
                        <TouchableOpacity onPress={() => setActiveTerm(null)} style={styles.glossaryCloseBtn}>
                          <AppIcon name="close" size={14} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text style={styles.glossaryPopTitle}>{activeTerm.title}</Text>
                          {activeTerm.unit ? <Text style={styles.glossaryPopUnit}>{activeTerm.unit}</Text> : null}
                        </View>
                      </View>
                      <Text style={styles.glossaryPopMeaning}>{formatFormulaText(activeTerm.meaning)}</Text>
                      <View style={styles.glossaryPopActions}>
                        <TouchableOpacity
                          onPress={() => playVoice(`${activeTerm.title}. ${activeTerm.meaning}`)}
                          style={styles.glossaryActionBtn}
                        >
                          <Text style={styles.glossaryActionText}>اسمع معناه</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            const termTitle = activeTerm.title;
                            setActiveTerm(null);
                            setStepTab('chat');
                            handleSendChat(`اشرحلي معنى «${termTitle}» بمثال بسيط`);
                          }}
                          style={[styles.glossaryActionBtn, { backgroundColor: '#4C1D95', borderColor: '#A78BFA' }]}
                        >
                          <Text style={[styles.glossaryActionText, { color: '#F5F3FF' }]}>اسأل المعلّم عنه</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* Navigation Buttons (Zero wall-of-text transcript — teacher speaks while board sketches!) */}
                  <View style={styles.segActions}>
                    {segIdx > 0 && (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                        onPress={() => handleSelectSegment(segIdx - 1)}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>السابق</Text>
                      </TouchableOpacity>
                    )}

                    {segIdx + 1 < segments.length ? (
                      <TouchableOpacity
                        style={[styles.primaryBtn, { flex: 1, backgroundColor: theme.brand || '#7C3AED' }]}
                        onPress={() => handleSelectSegment(segIdx + 1)}
                      >
                        <Text style={styles.primaryBtnText}>الفقرة التالية ({segIdx + 2}/{segments.length})</Text>
                        <AppIcon name="arrowLeft" size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.primaryBtn, { flex: 1, backgroundColor: '#059669' }]}
                        onPress={() => {
                          stopSyncedLesson();
                          setStepTab('practice');
                        }}
                      >
                        <Text style={styles.primaryBtnText}>حل أسئلة الدرس</Text>
                        <AppIcon name="rocket" size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={[styles.secondaryBtn, { backgroundColor: theme.infoSoft, borderColor: theme.infoAccent }]}
                      onPress={() => {
                        setStepTab('chat');
                        handleSendChat(`لخّصلي «${currentSegment.title}» بأسلوب أبسط`);
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '900', color: theme.blue }}>وضّحلي أكتر</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}

          {/* TAB 2: LIVE DISCUSSION */}
          {stepTab === 'chat' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.segHeader}>
                <View
                  style={[
                    styles.canonicalBadge,
                    {
                      backgroundColor: dailyRemaining > 0 ? theme.primarySoft : theme.successSoft,
                      borderColor: dailyRemaining > 0 ? theme.primaryBright : theme.emerald,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '900',
                      color: dailyRemaining > 0 ? theme.primary : theme.emerald,
                    }}
                  >
                    {dailyRemaining > 0
                      ? `متبقّي اليوم: ${dailyRemaining}/12 سؤال`
                      : 'تتجدد الحصة غدًا 🌟'}
                  </Text>
                </View>
                <Text style={[styles.secTitle, { color: theme.text, flex: 1 }]}>
                  اسأل معلمك الذكي في «{lessonTitle}»
                </Text>
              </View>

              <View style={styles.quickChips}>
                {['لخّصلي الدرس ببساطة', 'إيه أهم نقطة في الامتحان؟', 'اديني مثال تطبيقي'].map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={[styles.qChip, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}
                    onPress={() => handleSendChat(prompt)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {lessonQaBank.length > 0 && (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: theme.emerald, textAlign: 'right' }}>
                    📚 أسئلة سألها زملاؤك في هذا الدرس (إجابات معتمدة ومجانية ✓):
                  </Text>
                  <View style={styles.quickChips}>
                    {lessonQaBank.slice(0, 6).map((qa) => (
                      <TouchableOpacity
                        key={qa.id || qa.question_text}
                        style={[styles.qChip, { backgroundColor: theme.successSoft, borderColor: theme.emerald }]}
                        onPress={() => {
                          setChatHistory((prev) => [
                            ...prev,
                            { role: 'user', text: qa.question_text },
                            { role: 'tutor', text: qa.answer_text, qaCached: true },
                          ]);
                          if (voiceEnabled) playVoice(qa.answer_text);
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.emerald }} numberOfLines={1}>
                          {qa.question_text}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={{ gap: 8, marginVertical: 10 }}>
                {chatHistory.map((m, idx) => {
                  const isTutor = m.role === 'tutor';
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.chatBubble,
                        isTutor
                          ? { backgroundColor: theme.cardSoft, borderColor: theme.border, alignSelf: 'flex-end' }
                          : { backgroundColor: theme.brandSoft, borderColor: theme.brandAccent, alignSelf: 'flex-start' },
                      ]}
                    >
                      {isTutor && m.qaCached && (
                        <Text style={{ fontSize: 12, fontWeight: '900', color: theme.emerald, textAlign: 'right', marginBottom: 4 }}>
                          ✓ إجابة معتمدة من بنك الأسئلة (لم تُخصم من حصتك اليومية)
                        </Text>
                      )}
                      {m.imageUri ? (
                        <Image
                          source={{ uri: m.imageUri }}
                          style={{ width: 210, height: 140, borderRadius: 10, marginBottom: 6, alignSelf: 'flex-end' }}
                          resizeMode="cover"
                        />
                      ) : null}
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, textAlign: 'right', lineHeight: 22 }}>
                        {formatFormulaText(m.text)}
                      </Text>
                      {isTutor && (
                        <TouchableOpacity onPress={() => playVoice(m.text)} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>اسمع الرد 🔊</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
                {sendingChat && <ActivityIndicator color={theme.primary} />}
              </View>

              {/* Voice Listening Indicator / Notices */}
              {isListeningVoice && (
                <View style={styles.listeningBanner}>
                  <TouchableOpacity onPress={handleToggleVoiceInput} style={styles.stopRecBtn}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFFFFF' }}>إيقاف</Text>
                  </TouchableOpacity>
                  <Text style={{ fontSize: 13, fontWeight: '900', color: '#FECDD3', textAlign: 'right', flex: 1 }}>
                    🎙️ جاري الاستماع لسؤالك... تكلّم الآن بوضوح
                  </Text>
                </View>
              )}

              {inputNotice ? (
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#F59E0B', textAlign: 'right' }}>
                  {inputNotice}
                </Text>
              ) : null}

              {/* Pending Question Photo Preview */}
              {pendingImage && (
                <View style={[styles.imagePreviewBar, { backgroundColor: theme.cardSoft, borderColor: theme.primaryBright }]}>
                  <TouchableOpacity onPress={() => setPendingImage(null)} style={styles.glossaryCloseBtn}>
                    <AppIcon name="close" size={14} color={theme.text} />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, flex: 1, textAlign: 'right' }}>
                    صورة السؤال جاهزة — اضغط «اسأل» لحلها فورًا!
                  </Text>
                  <Image
                    source={{ uri: pendingImage.dataUrl }}
                    style={{ width: 52, height: 52, borderRadius: 10 }}
                    resizeMode="cover"
                  />
                </View>
              )}

              {/* In-Lesson Quick Clarification Chips (Strictly scoped to the currently open lesson!) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ flexDirection: 'row-reverse', gap: 6, marginBottom: 8 }}
              >
                {[
                  { label: 'الفكرة ببساطة', prompt: `اشرحلي فكرة «${lessonTitle}» ببساطة ومن الصفر` },
                  { label: 'مثال إضافي', prompt: `أعطني مثالًا تطبيقيًا إضافيًا محلولًا خطوة بخطوة من درس «${lessonTitle}»` },
                  subjObj.id === 'arabic'
                    ? { label: 'القاعدة / البلاغة', prompt: `لخّصلي أهم القواعد أو الجماليات البلاغية في درس «${lessonTitle}»` }
                    : subjObj.id === 'english'
                      ? { label: 'قواعد Grammar', prompt: `لخّصلي أهم قواعد الـ Grammar والتعبيرات في درس «${lessonTitle}»` }
                      : { label: 'القانون والتريكات', prompt: `لخّصلي أهم القوانين والمفاهيم وتريكات الامتحان في درس «${lessonTitle}»` },
                  subjObj.id === 'arabic'
                    ? { label: 'الإعراب الدقيق', prompt: `وضّحلي الإعراب الدقيق والشواهد النموذجية في درس «${lessonTitle}»` }
                    : { label: 'خطوات الحل النموذجية', prompt: `وضّحلي خطوات الحل النموذجية المضمونة في الامتحان لدرس «${lessonTitle}»` },
                  { label: 'سؤال امتحان محلول', prompt: `حلّ معايا سؤال امتحان متوقع 2027 على درس «${lessonTitle}» مع سبب اختيار الإجابة` },
                ].map((chip) => (
                  <TouchableOpacity
                    key={chip.label}
                    activeOpacity={0.82}
                    disabled={sendingChat}
                    onPress={() => handleSendChat(chip.prompt)}
                    style={[
                      styles.canonicalBadge,
                      {
                        backgroundColor: 'rgba(139, 92, 246, 0.16)',
                        borderColor: 'rgba(167, 139, 250, 0.4)',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#EDE9FE' }}>{chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Floating Math Symbols Keyboard (Toggleable) */}
              <MathSymbolsBar
                visible={showMathSymbols}
                onInsert={(sym) => setChatInput((prev) => `${prev}${sym}`)}
              />

              {/* Multimodal Action Strip: Voice Question + Photo Question + Math Keyboard + Full Whiteboard */}
              <View style={styles.mediaActionsRow}>
                <TouchableOpacity
                  onPress={() => setShowMathSymbols((v) => !v)}
                  activeOpacity={0.82}
                  style={[
                    styles.mediaBtn,
                    {
                      backgroundColor: showMathSymbols ? '#4C1D95' : theme.cardSoft,
                      borderColor: showMathSymbols ? '#A78BFA' : theme.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: showMathSymbols ? '#FFFFFF' : theme.text }}>
                    √ رموز الرياضيات
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setShowCinemaBoard(true)}
                  activeOpacity={0.82}
                  style={[styles.mediaBtn, { backgroundColor: '#1E1B4B', borderColor: '#8B5CF6' }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#E9D5FF' }}>⛶ السبورة</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handlePickImage}
                  disabled={sendingChat}
                  style={[styles.mediaBtn, { backgroundColor: theme.infoSoft, borderColor: theme.infoAccent }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: theme.blue }}>📷 صوّر أو ارفع سؤال</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleToggleVoiceInput}
                  disabled={sendingChat}
                  style={[
                    styles.mediaBtn,
                    {
                      backgroundColor: isListeningVoice ? '#9F1239' : theme.successSoft,
                      borderColor: isListeningVoice ? '#FB7185' : theme.emerald,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: isListeningVoice ? '#FFFFFF' : theme.emerald }}>
                    {isListeningVoice ? '⏹️ إيقاف التسجيل' : '🎙️ اسأل بالصوت (فويس)'}
                  </Text>
                </TouchableOpacity>
              </View>

              {Platform.OS === 'web' && (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  style={{ display: 'none' }}
                />
              )}

              <View style={styles.chatInputRow}>
                <TouchableOpacity
                  style={[styles.sendBtn, { backgroundColor: theme.brand || '#C2410C' }]}
                  onPress={() => handleSendChat()}
                  disabled={sendingChat}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>اسأل</Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.chatInput, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                  placeholder={pendingImage ? 'أضف ملاحظة اختيارية أو اضغط «اسأل»...' : 'اكتب سؤالك أو استخدم الفويس أو الكاميرا...'}
                  placeholderTextColor={theme.muted}
                  value={chatInput}
                  onChangeText={setChatInput}
                  textAlign="right"
                />
              </View>
            </View>
          )}

          {/* TAB 3: GUIDED PRACTICE */}
          {stepTab === 'practice' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {currentPracticeQ ? (
                <>
                  <View style={styles.segHeader}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>
                      سؤال {practiceIdx + 1} من {practiceQuestions.length}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>تطبيق وحل مع المدرّس</Text>
                  </View>

                  <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, textAlign: 'right', lineHeight: 26, marginVertical: 8 }}>
                    {formatFormulaText(currentPracticeQ.question)}
                  </Text>

                  <View style={{ gap: 8 }}>
                    {currentPracticeQ.options.map((opt, idx) => {
                      const isPicked = practiceSelected === idx;
                      const isCorrect = idx === currentPracticeQ.correctIndex;
                      let bg = theme.cardSoft;
                      let border = theme.border;
                      if (practiceSelected !== null) {
                        if (isCorrect) {
                          bg = theme.successSoft;
                          border = theme.emerald;
                        } else if (isPicked) {
                          bg = theme.errorSoft;
                          border = theme.rose;
                        }
                      }
                      return (
                        <TouchableOpacity
                          key={idx}
                          disabled={practiceSelected !== null}
                          onPress={() => handlePracticeSelect(idx)}
                          style={[styles.optBtn, { backgroundColor: bg, borderColor: border }]}
                        >
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, textAlign: 'right', flex: 1 }}>
                            {formatFormulaText(opt)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {practiceSelected !== null && (
                    <View style={[styles.explainBox, { backgroundColor: theme.successSoft, borderColor: theme.emerald }]}>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: theme.emerald, textAlign: 'right' }}>
                        الإجابة الصحيحة: {formatFormulaText(currentPracticeQ.options[currentPracticeQ.correctIndex])}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, textAlign: 'right', lineHeight: 21 }}>
                        الشرح والتوضيح: {formatFormulaText(currentPracticeQ.hint || 'راجع القاعدة الأساسية للدرس.')}
                      </Text>
                      <TouchableOpacity
                        style={[styles.primaryBtn, { backgroundColor: theme.brand || '#C2410C', marginTop: 6 }]}
                        onPress={() => {
                          stopTutorSpeech();
                          setMascotState('idle');
                          setPracticeSelected(null);
                          if (practiceIdx + 1 < practiceQuestions.length) {
                            setPracticeIdx((i) => i + 1);
                          } else {
                            setPracticeIdx(0);
                            setStepTab('explain');
                          }
                        }}
                      >
                        <Text style={styles.primaryBtnText}>
                          {practiceIdx + 1 < practiceQuestions.length ? 'السؤال التالي' : 'إتمام الحصة والعودة للشرح'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              ) : (
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textAlign: 'center', padding: 20 }}>
                  جاري تجهيز أسئلة الدرس...
                </Text>
              )}
            </View>
          )}
            </View>
          </View>
        </ScrollView>
      </View>

      <CinemaWhiteboardModal
        visible={showCinemaBoard}
        theme={theme}
        subjectId={subjObj.id}
        tutorMode={tutorMode}
        lessonTitle={lessonTitle}
        segments={segments}
        openingText={instantMaster?.openingText || null}
        boardTheme={boardTheme}
        onChangeBoardTheme={handleChangeBoardTheme}
        revealAll={revealAllBoard}
        onToggleRevealAll={() => setRevealAllBoard((v) => !v)}
        segment={segments[segIdx] || segments[0] || null}
        segIdx={segIdx}
        totalSegments={segments.length}
        revealedCount={revealedCount}
        activeBeatKind={activeBeatKind}
        activeStepIndex={activeStepIndex}
        beatProgress={beatProgress}
        beatWriteRatio={beatWriteRatio}
        activeSpokenText={activeSpokenText}
        pausedBeatIdx={pausedBeatIdx}
        segmentCompleted={segmentCompleted}
        intuitionQuestion={instantMaster?.intuitionQuestion || null}
        liveInteraction={liveInteraction}
        onSelectInteractionOption={handleSelectLiveInteractionOption}
        onConfirmFocused={handleConfirmFocused}
        isPlaying={isLessonPlaying}
        isHoldingTalk={isHoldingTalk}
        boardQaNote={boardQaNote}
        mascotState={mascotState}
        arrowMap={arrowMap}
        onTogglePlay={handleToggleStartPauseLesson}
        onRestartFromBeginning={handleRestartFromBeginning}
        onExportPdf={() => {
          const html = buildLessonPdfHtml({
            gradeName: gradeObj.name,
            subjectName: subjObj.name,
            unitTitle,
            lessonTitle,
            tutorMode,
            openingText: instantMaster?.openingText || null,
            segments,
          });
          exportBrandedPdf({ html, title: lessonTitle });
        }}
        onRevealAll={() => setRevealedCount((currentSegment?.boardPoints || []).length)}
        onPrevSegment={() => {
          stopSyncedLesson();
          setSegmentCompleted(false);
          setPausedBeatIdx(0);
          setRevealedCount(0);
          setBoardQaNote(null);
          setLiveInteraction(null);
          setSegIdx((i) => Math.max(0, i - 1));
        }}
        onNextSegment={() => {
          stopSyncedLesson();
          setSegmentCompleted(false);
          setPausedBeatIdx(0);
          setRevealedCount(0);
          setBoardQaNote(null);
          setLiveInteraction(null);
          setSegIdx((i) => Math.min(Math.max(0, segments.length - 1), i + 1));
        }}
        onStartPushToTalk={startPushToTalk}
        onEndPushToTalk={endPushToTalk}
        onSubmitInlineQuestion={(q) => {
          shouldAutoResumeAfterQaRef.current = isLessonPlaying || pausedBeatIdx > 0;
          handleInlineBoardQuestion(q);
        }}
        onResumeLesson={resumeLessonFromCurrentSpot}
        onAskTutor={() => {
          stopSyncedLesson();
          setShowCinemaBoard(false);
          setStepTab('chat');
        }}
        onClose={() => setShowCinemaBoard(false)}
      />
    </Modal>
  );
}
