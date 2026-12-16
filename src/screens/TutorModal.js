import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import TutorMascot from '../components/TutorMascot';
import SmartWhiteboard from '../components/SmartWhiteboard';
import { PUBLIC_APP_URL } from '../services/appBackend';
import {
  speakTutorText,
  stopTutorSpeech,
  unlockTutorAudio,
  prefetchTutorAudio,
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

const BLOCK_META = {
  hook: { label: 'خريطة الدرس', border: '#F59E0B', badgeBg: 'rgba(245,158,11,0.2)', badgeText: '#FDE68A' },
  concept: { label: 'الفكرة + مثال فوري', border: '#10B981', badgeBg: 'rgba(16,185,129,0.22)', badgeText: '#A7F3D0' },
  formula: { label: 'قوانين وقواعد دقيقة', border: '#38BDF8', badgeBg: 'rgba(56,189,248,0.22)', badgeText: '#BAE6FD' },
  example: { label: 'حل خطوة بخطوة', border: '#A78BFA', badgeBg: 'rgba(167,139,250,0.22)', badgeText: '#DDD6FE' },
  trap: { label: 'أفخاخ الامتحان والزيتونة', border: '#FB7185', badgeBg: 'rgba(251,113,133,0.22)', badgeText: '#FECDD3' },
  summary: { label: 'الزيتونة الذهبية', border: '#FBBF24', badgeBg: 'rgba(251,191,36,0.22)', badgeText: '#FEF3C7' },
};

const TIER_META = {
  basic: { label: '🟢 مستوى أساسي (تأسيس)', bg: 'rgba(16,185,129,0.2)', color: '#6EE7B7', border: '#10B981' },
  medium: { label: '🟡 مستوى متوسط (امتحان)', bg: 'rgba(245,158,11,0.2)', color: '#FDE68A', border: '#F59E0B' },
  advanced: { label: '🔴 مستويات عليا (تقفيل)', bg: 'rgba(244,63,94,0.22)', color: '#FDA4AF', border: '#FB7185' },
};

export default function TutorModal({ theme, visible, user, selectedSubject, initialLesson = null, initialQuestion = null, onClose }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 840;
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const [activeBeat, setActiveBeat] = useState(0);
  const [isHoldingTalk, setIsHoldingTalk] = useState(false);
  const pttTranscriptRef = useRef('');
  const pttRecRef = useRef(null);
  const sys = SYSTEM_CONFIG[user?.system] || SYSTEM_CONFIG.thanawiya;
  const gradeObj = sys.grades.find((g) => g.id === user?.grade) || sys.grades[0];
  const tracksList = getTracksForGrade(user?.system, gradeObj.id);
  const trackObj = tracksList.find((t) => t.id === user?.track) || tracksList[0];
  const subjObj = trackObj.subjects.find((s) => s.id === selectedSubject) || trackObj.subjects[0];

  const [bankReady, setBankReady] = useState(false);
  const [contentMode, setContentMode] = useState('lesson'); // 'lesson' | 'review'
  const [styleVariant, setStyleVariant] = useState('standard'); // 'standard' | 'simple'
  const [stepTab, setStepTab] = useState('explain'); // 'explain' | 'chat' | 'practice'
  const [mascotState, setMascotState] = useState('idle'); // 'idle' | 'talking' | 'thinking' | 'celebrating'
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voicePersona, setVoicePersona] = useState('shakir'); // 'shakir' | 'salma'
  const [speechRate, setSpeechRate] = useState(1);
  const [voiceProvider, setVoiceProvider] = useState('');

  const [segments, setSegments] = useState([]);
  const [segIdx, setSegIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [lessonStarted, setLessonStarted] = useState(false);
  const [activeTerm, setActiveTerm] = useState(null);
  const [loadingIntro, setLoadingIntro] = useState(true);
  const [lessonCanonical, setLessonCanonical] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [sendingChat, setSendingChat] = useState(false);
  const [dailyRemaining, setDailyRemaining] = useState(12);
  const [lessonQaBank, setLessonQaBank] = useState([]);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [inputNotice, setInputNotice] = useState('');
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

  const worldMap = useMemo(
    () => (bankReady ? getWorldMapFor(user?.system, gradeObj.id, subjObj.id, []) : { regions: [] }),
    [bankReady, user?.system, gradeObj.id, subjObj.id]
  );

  const lessonsList = useMemo(() => {
    const out = [];
    (worldMap.regions || []).forEach((reg) => {
      (reg.lessons || []).forEach((l) => {
        if (!l.isUnitExam) out.push(l);
      });
    });
    return out;
  }, [worldMap]);

  const [pickedLesson, setPickedLesson] = useState(null);
  const activeLesson = pickedLesson || initialLesson || lessonsList[0] || null;

  const lessonTitle = activeLesson?.lessonTitle || activeLesson?.title || `أساسيات ${subjObj.name}`;
  const unitTitle = activeLesson?.unitTitle || '';

  const practiceQuestions = useMemo(() => {
    if (!bankReady) return [];
    return getQuestionsFor(user?.system, gradeObj.id, subjObj.id, {
      unitFilter: unitTitle || null,
      lessonFilter: activeLesson?.lessonTitle || null,
      count: 5,
    }).filter((q) => q.type === 'choice' && Array.isArray(q.options) && q.options.length >= 2);
  }, [bankReady, user?.system, gradeObj.id, subjObj.id, unitTitle, activeLesson?.lessonTitle]);

  const lessonFacts = useMemo(
    () =>
      practiceQuestions.slice(0, 5).map((q) => ({
        question: q.question,
        answer: q.options?.[q.correctIndex] || '',
        hint: q.hint || '',
      })),
    [practiceQuestions]
  );

  const playVoice = (text) => {
    if (!voiceEnabled || !text) {
      setMascotState('idle');
      return;
    }
    speakTutorText(text, {
      voice: voicePersona,
      rate: speechRate,
      onProvider: (p) => setVoiceProvider(p),
      onStart: () => setMascotState('talking'),
      onEnd: () => setMascotState('idle'),
    });
  };

  // Fetch lesson intro segments when lesson opens
  useEffect(() => {
    if (!visible || !bankReady) return undefined;
    let active = true;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), 12000) : null;

    const fallbackSegs = [
      {
        title: `1. خريطة الدرس: ${lessonTitle}`,
        blockType: 'hook',
        difficultyTier: 'basic',
        boardTitle: lessonTitle,
        boardPoints: lessonFacts.length
          ? lessonFacts.slice(0, 3).map((f) => f.hint || f.question)
          : [`المادة: ${subjObj.name}`, 'افهم الفكرة الأساسية ثم طبّق فورًا في تبويب «حل مع المدرّس».'],
        speechText: `أهلاً بك يا بطل في درس ${lessonTitle} لمادة ${subjObj.name}. ركّز في النقاط الأساسية على السبورة، وتقدر تسألني أي سؤال أو تبدأ الحل مع المدرّس فورًا.`,
      },
    ];

    fetch(`${PUBLIC_APP_URL}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        mode: contentMode === 'review' ? 'unit_review' : 'lesson_intro',
        styleVariant,
        gradeId: gradeObj.id,
        subjectId: subjObj.id,
        gradeName: gradeObj.name,
        subjectName: subjObj.name,
        unitTitle,
        lessonTitle,
        lessonFacts,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (abortTimer) clearTimeout(abortTimer);
        if (!active) return;
        const segs = Array.isArray(data?.segments) && data.segments.length ? data.segments : fallbackSegs;
        setSegments(segs);
        setLessonCanonical(Boolean(data?.canonical));
        setSegIdx(0);
        setRevealedCount(0);
        setActiveBeatKind('idle');
        setActiveStepIndex(-1);
        setPausedBeatIdx(0);
        setLessonStarted(false);
        setPracticeIdx(0);
        setPracticeSelected(null);
        setChatHistory([
          {
            role: 'tutor',
            text: `أهلاً بك في حصة «${lessonTitle}»! اضغط «ابدأ الشرح الآن» لتشغيل الصوت والسبورة، ولو في أي جزئية مش واضحة اسألني هنا فورًا.`,
          },
        ]);
        setLoadingIntro(false);
      })
      .catch(() => {
        if (abortTimer) clearTimeout(abortTimer);
        if (!active) return;
        setSegments(fallbackSegs);
        setLessonCanonical(false);
        setSegIdx(0);
        setRevealedCount(0);
        setActiveBeatKind('idle');
        setActiveStepIndex(-1);
        setPausedBeatIdx(0);
        setLoadingIntro(false);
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
  }, [visible, bankReady, contentMode, styleVariant, lessonTitle, unitTitle, subjObj.name, gradeObj.name]);

  const currentSegment = segments[segIdx] || null;
  const totalBoardPoints = currentSegment?.boardPoints?.length || 0;

  // Step reveal is now 100% synchronized with real spoken beats in playBeatAt()
  const handleSelectSegment = (idx) => {
    unlockTutorAudio();
    stopSyncedLesson();
    setSegIdx(idx);
    setRevealedCount(0);
    setPausedBeatIdx(0);
    setActiveBeatKind('idle');
    setActiveStepIndex(-1);
    setActiveTerm(null);
    const seg = segments[idx];
    if (seg) {
      const beats = buildSegmentBeats(seg, false);
      if (beats.length > 0) {
        beatSessionRef.current += 1;
        const myId = beatSessionRef.current;
        setLessonStarted(true);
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
          userId: user?.id || user?.identifier || '',
          gradeId: gradeObj.id,
          subjectId: subjObj.id,
          gradeName: gradeObj.name,
          subjectName: subjObj.name,
          unitTitle,
          lessonTitle,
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
            onProvider: (p) => setVoiceProvider(p),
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

  const stopSyncedLesson = () => {
    beatSessionRef.current += 1;
    stopTutorSpeech();
    setIsLessonPlaying(false);
    setIsPreparingVoice(false);
    setMascotState('idle');
  };

  const buildSegmentBeats = (seg, isFirstSeg) => {
    if (!seg) return [];
    const beats = [];
    const studentFirst = (user?.name || '').trim().split(' ')[0] || 'صديقي';
    if (isFirstSeg) {
      beats.push({
        kind: 'welcome',
        text: `أهلاً بك يا ${studentFirst}! عامل إيه النهاردة؟ يا رب تكون بخير وجاهز للمذاكرة براحة وتركيز. النهاردة هنتكلم مع بعض عن درس «${lessonTitle}» في مادة ${subjObj.name}، وهنخطّطه ونفهمه خطوة بخطوة على السبورة عشان تضمن كل درجاته في الامتحان. يلا نبدأ!`,
      });
    }

    const pts = Array.isArray(seg.boardPoints) ? seg.boardPoints : [];
    const customExpl = Array.isArray(seg.beatExplanations) ? seg.beatExplanations : [];
    // Split full speechText into sentences and distribute across steps so EVERY written step gets a detailed teacher explanation!
    const rawSpeech = String(seg.speechText || '').trim();
    const sentences = rawSpeech
      ? rawSpeech.split(/(?<=[.؟!،\n])\s+/).map((s) => s.trim()).filter((s) => s.length > 6)
      : [];

    const introSentence = sentences[0] || `بص معايا دلوقتي على التخطيط والرسمة قدامك في «${seg.boardTitle || seg.title}».`;
    beats.push({
      kind: 'diagram',
      text: `${introSentence} ركّز كويس في التخطيط والقانون اللي قدامك على السبورة عشان هنبني عليه كل الخطوات الجاية.`,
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
        elaboration = chunk || 'ركّز في العلاقة دي كويس لأنها مفتاح أساسي في أسئلة الامتحان.';
      }
      // Speak the exact board note FIRST (so word 1 spoken = word 1 written on the board!), then elaborate deeply!
      const avoidDuplicate = elaboration.startsWith(written.slice(0, Math.min(18, written.length)));
      const fullSpoken = avoidDuplicate ? elaboration : `${written}. ${elaboration}`;
      const spokenWrittenLen = Math.max(8, normalizeArabicMathSpeech(written).length);
      const spokenTotalLen = Math.max(spokenWrittenLen + 4, normalizeArabicMathSpeech(fullSpoken).length);
      const writeRatio = avoidDuplicate
        ? 0.52
        : Math.max(0.28, Math.min(0.86, spokenWrittenLen / spokenTotalLen));

      beats.push({
        kind: 'step',
        stepIndex: idx,
        writeRatio,
        text: fullSpoken,
      });
    });

    if (seg.trapWrong && seg.trapRight) {
      beats.push({
        kind: 'trap',
        text: `وقبل ما ننقل، خلي بالك جدًا من فخ الامتحان المشهور ده: ناس كتير بتغلط وتقول ${seg.trapWrong}. لكن الإجابة العلمية الصح 100% هي: ${seg.trapRight}.`,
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
      setBeatProgress(1);
      setPausedBeatIdx(0);
      return;
    }
    const beat = beats[idx];
    setPausedBeatIdx(idx);

    // Pre-fetch the NEXT beat's human voice in the background for 0ms gapless transition!
    if (voiceEnabled && idx + 1 < beats.length) {
      prefetchTutorAudio(beats[idx + 1].text, { voice: voicePersona, rate: speechRate });
    }

    const activateVisualsNow = () => {
      if (sessionId !== beatSessionRef.current) return;
      setIsPreparingVoice(false);
      setActiveBeat(idx);
      setActiveBeatKind(beat.kind);
      setActiveStepIndex(beat.kind === 'step' ? beat.stepIndex : -1);
      setBeatWriteRatio(typeof beat.writeRatio === 'number' ? beat.writeRatio : 0.55);
      setBeatProgress(0.02);
      setMascotState(beat.kind === 'welcome' ? 'waving' : 'talking');
      if (beat.kind === 'step') {
        setRevealedCount((c) => Math.max(c, beat.stepIndex + 1));
      }
    };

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
      rate: speechRate,
      onProvider: (p) => setVoiceProvider(p),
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
      prefetchTutorAudio(firstBeats[0].text, { voice: voicePersona, rate: speechRate });
    }
    if (firstBeats[1]) {
      prefetchTutorAudio(firstBeats[1].text, { voice: voicePersona, rate: speechRate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, loadingIntro, segments, voiceEnabled]);

  const handleToggleStartPauseLesson = () => {
    unlockTutorAudio();
    if (isLessonPlaying) {
      stopSyncedLesson();
      return;
    }
    if (stepTab !== 'explain') setStepTab('explain');
    const seg = segments[segIdx] || segments[0];
    if (!seg) return;
    const beats = buildSegmentBeats(seg, segIdx === 0);
    if (beats.length === 0) return;
    const startIdx = pausedBeatIdx < beats.length ? pausedBeatIdx : 0;
    beatSessionRef.current += 1;
    const myId = beatSessionRef.current;
    setLessonStarted(true);
    setIsLessonPlaying(true);
    playBeatAt(beats, startIdx, myId);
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
    try {
      if (pttRecRef.current) {
        pttRecRef.current.stop();
        pttRecRef.current = null;
      }
    } catch {}
    setTimeout(() => {
      const spoken = pttTranscriptRef.current;
      pttTranscriptRef.current = '';
      if (spoken && spoken.length >= 2) {
        setStepTab('chat');
        handleSendChat(spoken);
      } else {
        setMascotState('idle');
      }
    }, 260);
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
        {/* ULTRA-SLIM 1-ROW CALM STUDIO HEADER (Zero Clutter!) */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {/* Left: Icon-First Utility Controls */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  stopTutorSpeech();
                  onClose();
                }}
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
              <TouchableOpacity style={styles.speedPill} onPress={cycleRate}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#E9D5FF' }}>{speechRate}x</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.speedPill, contentMode === 'review' && { backgroundColor: '#7C3AED', borderColor: '#A78BFA' }]}
                onPress={() => {
                  stopSyncedLesson();
                  setLoadingIntro(true);
                  setStepTab('explain');
                  setContentMode((m) => (m === 'lesson' ? 'review' : 'lesson'));
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#F5F3FF' }}>
                  {contentMode === 'review' ? 'مراجعة' : 'شرح'}
                </Text>
              </TouchableOpacity>
              {contentMode === 'lesson' && (
                <TouchableOpacity
                  style={[styles.speedPill, styleVariant === 'simple' && { backgroundColor: '#0891B2', borderColor: '#22D3EE' }]}
                  onPress={() => {
                    stopSyncedLesson();
                    setLoadingIntro(true);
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
                  {subjObj.name} • سَند AI
                </Text>
              </View>
            </TouchableOpacity>
          </View>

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
                        stopTutorSpeech();
                        setMascotState('idle');
                        setLoadingIntro(true);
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
          <View style={[styles.studioSplit, { flexDirection: isWide ? 'row' : 'column' }]}>
            {/* LEFT 35%: Calm 3D Tutor Panel (Original Animated 3D Mascot + ONLY 3 Clean Controls!) */}
            <View
              style={[
                styles.tutorPanel,
                {
                  width: isWide ? 310 : '100%',
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
                Platform.OS === 'web'
                  ? {
                      boxShadow:
                        theme.mode === 'light'
                          ? '0 10px 28px rgba(45, 27, 105, 0.055)'
                          : '0 18px 42px rgba(0, 0, 0, 0.42)',
                    }
                  : null,
              ]}
            >
              <TutorMascot state={mascotState} subjectId={subjObj.id} theme={theme} size={1.0} />

              {/* Control 1: Unified Primary Button — ابدأ الدرس / إيقاف / كمّل الدرس */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleToggleStartPauseLesson}
                style={[
                  styles.voiceMainBtn,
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
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>
                  {isPreparingVoice
                    ? 'جاري تجهيز الصوت...'
                    : isLessonPlaying
                      ? 'إيقاف الشرح'
                      : pausedBeatIdx > 0
                        ? 'كمّل الدرس'
                        : 'ابدأ الدرس'}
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
                    paddingVertical: 10,
                    backgroundColor: isHoldingTalk ? '#0891B2' : theme.cardSoft,
                    borderColor: isHoldingTalk ? '#22D3EE' : theme.border,
                  },
                ]}
              >
                <AppIcon name="pulse" size={14} color={isHoldingTalk ? '#FFFFFF' : (theme.teal || theme.primary)} />
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: isHoldingTalk ? '#FFFFFF' : theme.text }}>
                  {isHoldingTalk ? 'اتكلم الآن... شيل إيدك للإرسال' : 'اضغط المسطرة أو هنا لسؤال سَند AI'}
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

            {/* RIGHT 65%: Live Synced SmartWhiteboard + Discussion / Practice */}
            <View style={{ flex: 1, minWidth: 0, gap: 12 }}>

          {/* TAB 1: EXPLAIN + CHALKBOARD */}
          {stepTab === 'explain' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {loadingIntro || !currentSegment ? (
                <View style={{ padding: 24, alignItems: 'center', gap: 10 }}>
                  <ActivityIndicator size="large" color={theme.primary} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.muted }}>
                    جاري تحضير سبورة الدرس الكاملة (يُحفظ مرة واحدة للأبد)...
                  </Text>
                </View>
              ) : (
                <>
                  {/* Compact 1-Row Connected 5-Step Bar (Zero Clutter Above Chalkboard!) */}
                  <View style={styles.compactTopBar}>
                    {segments.length > 1 && (
                      <View style={styles.connectedStepper}>
                        {segments.map((s, idx) => {
                          const isCurr = idx === segIdx;
                          const isDone = idx < segIdx;
                          return (
                            <React.Fragment key={idx}>
                              <TouchableOpacity
                                onPress={() => handleSelectSegment(idx)}
                                style={[
                                  styles.stepCircleNode,
                                  {
                                    backgroundColor: isCurr
                                      ? theme.brand
                                      : isDone
                                        ? '#10B981'
                                        : theme.cardSoft,
                                    borderColor: isCurr
                                      ? '#A78BFA'
                                      : isDone
                                        ? '#10B981'
                                        : theme.border,
                                  },
                                ]}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '800', color: isCurr || isDone ? '#FFFFFF' : theme.muted }}>
                                  {idx + 1}
                                </Text>
                              </TouchableOpacity>
                              {idx < segments.length - 1 && (
                                <View
                                  style={[
                                    styles.stepConnector,
                                    { backgroundColor: idx < segIdx ? '#10B981' : theme.border },
                                  ]}
                                />
                              )}
                            </React.Fragment>
                          );
                        })}
                      </View>
                    )}

                    <View style={[styles.canonicalBadge, { backgroundColor: theme.tealSoft || theme.primarySoft, borderColor: theme.tealBorder || theme.border }]}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.teal || theme.primary }}>
                        {lessonCanonical ? 'شرح موحّد معتمد ✓' : `فقرة ${segIdx + 1} من ${segments.length}`}
                      </Text>
                    </View>
                  </View>

                  {/* LIVE SYNCED KNOWUNITY-STYLE SMART WHITEBOARD */}
                  <SmartWhiteboard
                    theme={theme}
                    subjectId={subjObj.id}
                    segment={currentSegment}
                    revealedCount={revealedCount}
                    isTalking={isLessonPlaying || mascotState === 'talking'}
                    activeBeatKind={activeBeatKind}
                    activeStepIndex={activeStepIndex}
                    beatProgress={beatProgress}
                    beatWriteRatio={beatWriteRatio}
                    glossary={extractGlossaryForSegment(currentSegment)}
                    activeTerm={activeTerm}
                    onSelectTerm={setActiveTerm}
                    onStartLesson={handleToggleStartPauseLesson}
                    onRevealAll={() => setRevealedCount((currentSegment.boardPoints || []).length)}
                    onSpeakLine={(line, idx) => {
                      unlockTutorAudio();
                      stopSyncedLesson();
                      const stepIdx = typeof idx === 'number' ? idx : -1;
                      if (!voiceEnabled) {
                        setActiveBeatKind('step');
                        setActiveStepIndex(stepIdx);
                        setBeatProgress(1);
                        return;
                      }
                      speakTutorText(line, {
                        voice: voicePersona,
                        rate: speechRate,
                        onProvider: (p) => setVoiceProvider(p),
                        onStart: () => {
                          setMascotState('talking');
                          setActiveBeatKind('step');
                          setActiveStepIndex(stepIdx);
                          setBeatWriteRatio(0.92);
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

              {/* Multimodal Action Strip: Voice Question + Photo Question */}
              <View style={styles.mediaActionsRow}>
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
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  header: {
    backgroundColor: '#120F24',
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#2D274E',
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedPill: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2D274E',
    backgroundColor: '#1D1836',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonDropdown: {
    backgroundColor: '#1B1633',
    borderWidth: 1,
    borderColor: '#3B3366',
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
  },
  lessonDropItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTitle: { fontSize: 16.5, fontWeight: '800', color: '#F5F3FF' },
  headerSub: { fontSize: 12, fontWeight: '700', color: '#C4B5FD' },
  modeSwitchRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#2D274E',
    backgroundColor: '#1D1836',
    alignItems: 'center',
  },
  modeBtnActiveLesson: { backgroundColor: '#7C3AED', borderColor: '#A78BFA' },
  modeBtnActiveReview: { backgroundColor: '#4F46E5', borderColor: '#818CF8' },
  modeBtnText: { fontSize: 12.5, fontWeight: '700', color: '#CBD5E1' },
  lessonStrip: { gap: 8, paddingVertical: 2 },
  lessonPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2D274E',
    backgroundColor: '#1D1836',
  },
  lessonPillText: { fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  tabsRow: { flexDirection: 'row', gap: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#CBD5E1' },
  scroll: { width: '100%', maxWidth: 1180, alignSelf: 'center', padding: 18, gap: 16, paddingBottom: 36 },
  studioSplit: { width: '100%', gap: 18, alignItems: 'flex-start' },
  tutorPanel: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  tutorPanelTitle: { fontSize: 14.5, fontWeight: '800', textAlign: 'center' },
  voiceMainBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  studioGlassBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  keycapCardsGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    marginTop: 4,
  },
  keycapCard: {
    minWidth: 118,
    flexGrow: 1,
    maxWidth: 165,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 7,
  },
  keycapCardGold: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  keycapCardLav: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(167, 139, 250, 0.48)',
  },
  keycapCardActive: {
    borderWidth: 2,
    borderColor: '#FEF08A',
  },
  keycapSquare: {
    minWidth: 38,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keycapSquareGold: { backgroundColor: '#FDE68A' },
  keycapSquareLav: { backgroundColor: '#DDD6FE' },
  keycapSquareTxt: { fontSize: 16, fontWeight: '800' },
  keycapCardTitle: { fontSize: 12, fontWeight: '700', color: '#F5F3FF', textAlign: 'center' },
  compactTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  connectedStepper: { flexDirection: 'row-reverse', alignItems: 'center' },
  stepCircleNode: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepConnector: { width: 20, height: 2 },
  chalkTitlePill: {
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.35)',
    marginBottom: 12,
  },
  chalkTitlePillTxt: { fontSize: 15, fontWeight: '800', color: '#F5F3FF', textAlign: 'center' },
  centerFormulaWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  centerFormulaTxt: {
    fontSize: 34,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 1,
  },
  keycapRow4: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  keycapCardGoldLight: {
    backgroundColor: '#FEF7E6',
    borderColor: 'rgba(217, 119, 6, 0.35)',
  },
  keycapCardLavLight: {
    backgroundColor: '#F3EEFF',
    borderColor: 'rgba(109, 40, 217, 0.28)',
  },
  slimTrapBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  slimTrapTxt: { flex: 1, fontSize: 13, fontWeight: '600', textAlign: 'right', lineHeight: 20 },
  stageCard: { borderRadius: 22, borderWidth: 1, padding: 16 },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  voiceCol: { flex: 1, gap: 10, alignItems: 'flex-end' },
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    width: '100%',
  },
  controlsMiniRow: { flexDirection: 'row', gap: 8, width: '100%' },
  miniBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 13 },
  secTitle: { fontSize: 15.5, fontWeight: '800', textAlign: 'right' },
  segHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  startBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  startBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
  },
  stepperWrap: { gap: 8 },
  canonicalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  chapterBar: {
    flexDirection: 'row-reverse',
    gap: 8,
    justifyContent: 'center',
  },
  chapterDot: {
    flex: 1,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chalkboard: {
    backgroundColor: '#131630',
    borderColor: 'rgba(167, 139, 250, 0.45)',
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 22,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(6, 182, 212, 0.16), transparent 55%), radial-gradient(circle at 82% 75%, rgba(139, 92, 246, 0.22), transparent 58%), linear-gradient(rgba(196, 181, 253, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(196, 181, 253, 0.055) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 24px 24px, 24px 24px',
          boxShadow: 'inset 0 0 44px rgba(8, 6, 18, 0.45), 0 14px 36px rgba(13, 11, 26, 0.30)',
        }
      : null),
  },
  chalkHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chalkTypeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  chalkTitle: { fontSize: 16, fontWeight: '900', color: '#FEF3C7', textAlign: 'right' },
  chalkPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  chalkPointActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  stepNumBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  revealAllBtn: {
    alignSelf: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  trapBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(15,23,42,0.55)',
    borderWidth: 1,
    borderColor: '#FB7185',
    gap: 6,
  },
  trapWrongText: { fontSize: 13, fontWeight: '800', color: '#FDA4AF', textAlign: 'right', lineHeight: 20 },
  trapRightText: { fontSize: 13, fontWeight: '800', color: '#6EE7B7', textAlign: 'right', lineHeight: 20 },
  keywordsBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(14,116,144,0.3)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    gap: 5,
  },
  keywordsTitle: { fontSize: 13, fontWeight: '900', color: '#BAE6FD', textAlign: 'right' },
  keywordItem: { fontSize: 13, fontWeight: '700', color: '#F0F9FF', textAlign: 'right', lineHeight: 21 },
  glossaryInlineToken: {
    color: '#FDE047',
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  glossaryStrip: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
    gap: 6,
  },
  glossaryStripTitle: { fontSize: 12, fontWeight: '800', color: '#A7F3D0', textAlign: 'right' },
  glossaryChipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  glossaryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: 'rgba(245, 158, 11, 0.13)',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.62)',
  },
  glossaryChipActive: {
    backgroundColor: 'rgba(251, 191, 36, 0.28)',
    borderColor: '#FEF08A',
  },
  glossaryChipText: { fontSize: 13, fontWeight: '800', color: '#FDE68A' },
  glossaryPopover: {
    marginTop: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(2, 6, 23, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    gap: 8,
  },
  glossaryPopHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  glossaryCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glossaryPopTitle: { fontSize: 14, fontWeight: '900', color: '#FDE047', textAlign: 'right' },
  glossaryPopUnit: { fontSize: 12, fontWeight: '800', color: '#38BDF8', textAlign: 'right' },
  glossaryPopMeaning: { fontSize: 13, fontWeight: '700', color: '#F1F5F9', textAlign: 'right', lineHeight: 22 },
  glossaryPopActions: { flexDirection: 'row-reverse', gap: 8, marginTop: 2 },
  glossaryActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#065F46',
    borderWidth: 1,
    borderColor: '#34D399',
  },
  glossaryActionText: { fontSize: 12, fontWeight: '900', color: '#D1FAE5' },
  chalkPointText: { flex: 1, fontSize: 14, fontWeight: '700', color: '#ECFDF5', textAlign: 'right', lineHeight: 22 },
  chalkDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FBBF24', marginTop: 8 },
  speechBox: { borderRadius: 14, borderWidth: 1, padding: 12 },
  speechText: { fontSize: 14, fontWeight: '700', textAlign: 'right', lineHeight: 23 },
  segActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 13,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
  },
  quickChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  qChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  chatBubble: {
    maxWidth: '90%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  mediaActionsRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  mediaBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listeningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#881337',
    borderWidth: 1,
    borderColor: '#FB7185',
  },
  stopRecBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#E11D48',
  },
  imagePreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  chatInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    writingDirection: 'rtl',
  },
  sendBtn: { paddingHorizontal: 18, minHeight: 44, borderRadius: 12, justifyContent: 'center' },
  optBtn: { borderRadius: 13, borderWidth: 1.5, padding: 13 },
  explainBox: { borderRadius: 14, borderWidth: 1.5, padding: 13, gap: 6, marginTop: 6 },
});
