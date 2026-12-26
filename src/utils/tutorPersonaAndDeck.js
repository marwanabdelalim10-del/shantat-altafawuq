const VOCAB_PAIR_RE = /«([^»]{2,36})»\s+أي\s+([^•،.؛\n()]{2,48})/g;

export function getPersonaSpeechRateMultiplier(mode = 'calm') {
  if (mode === 'strict') return 1.05;
  if (mode === 'fun') return 1.03;
  return 0.96;
}

const CALM_LEADS = [
  'بهدوء تام وخطوة بخطوة: ',
  'خُد بالك بهدوء من التفصيلة الجميلة دي: ',
  'وتعال نربط الفكرة ببساطة ومن غير أي توتر: ',
  'ونثبّت النقطة دي براحة واطمئنان: ',
];

const FUN_LEADS = [
  'ركز معايا يا فنان عشان الحتة دي حكاية: ',
  'شايف الحلاوة؟ النقطة دي هدية مضمونة في جيبك: ',
  'بسيطة خالص ومش محتاجة تعقيد يا بطل: ',
  'واحفظ الزيتونة الرايقة دي بابتسامة: ',
];

const STRICT_LEADS = [
  'انتبه معايا كويس وسجّل القاعدة دي فورًا: ',
  'ركّز هنا بشدة — ده موضع سؤال مباشر في اللجنة: ',
  'احسم التفرقة دي تمامًا وإياك تفوّتها يوم الامتحان: ',
  'ثبّت المعلومة دي بدقة عشان تضمن الدرجة كاملة: ',
];

/**
 * Adapts the actual spoken explanation script to the student's chosen speaker persona
 * (calm / fun / strict) while preserving 100% of the scientific & linguistic content.
 */
export function adaptSpokenBeatToPersona(baseText = '', mode = 'calm', stepIndex = 0) {
  const clean = String(baseText || '').trim();
  if (!clean) return '';
  const idx = Math.abs(Number(stepIndex) || 0);

  if (mode === 'fun') {
    if (/(يا فنان|حكاية|هدية مضمونة|زيتونة)/.test(clean.slice(0, 40))) return clean;
    return `${FUN_LEADS[idx % FUN_LEADS.length]}${clean}`;
  }

  if (mode === 'strict') {
    if (/(انتبه|سجّل|إياك|احسم)/.test(clean.slice(0, 40))) return clean;
    return `${STRICT_LEADS[idx % STRICT_LEADS.length]}${clean}`;
  }

  if (/(بهدوء|أهلاً بك)/.test(clean.slice(0, 32))) return clean;
  return `${CALM_LEADS[idx % CALM_LEADS.length]}${clean}`;
}

/**
 * Extracts genuinely rich, high-value, exam-accurate flashcards from the lesson's
 * vocabulary pairs, bespoke rhetoric/grammar/exam diagrams, checkpoints, and Sanad's explanations.
 */
export function extractDeckCards(segments = [], lessonTitle = '') {
  const cards = [];
  const seenFronts = new Set();

  const pushCard = (card) => {
    const key = String(card.front || '').trim();
    const back = String(card.back || '').trim();
    if (!key || !back || seenFronts.has(key)) return;
    seenFronts.add(key);
    cards.push(card);
  };

  // Pass 1: Collect high-value structured exam cards across ALL sections first
  // (Vocabulary, Rhetoric, Grammar Parsing, Checkpoints, Exam Clues & Distinctions)
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (!seg) continue;

    const pts = Array.isArray(seg.boardPoints) ? seg.boardPoints : [];

    // 1. Vocabulary definitions extracted from «word» أي meaning
    for (let p = 0; p < pts.length; p += 1) {
      const line = String(pts[p] || '').trim();
      VOCAB_PAIR_RE.lastIndex = 0;
      let vm = VOCAB_PAIR_RE.exec(line);
      while (vm !== null) {
        const term = vm[1].trim();
        const meaning = vm[2].trim();
        pushCard({
          id: `voc-${i}-${p}-${term}`,
          tag: 'قاموس المفردات الدقيقة',
          front: `ما المراد الدقيق بـ «${term}» في سياق الدرس؟`,
          back: meaning,
          accent: '#34D399',
        });
        vm = VOCAB_PAIR_RE.exec(line);
      }
    }

    // 2. Rhetoric Map cards (الصور البيانية وسر جمالها)
    if (seg.sceneVisual?.type === 'rhetoric_map' && Array.isArray(seg.sceneVisual.rows)) {
      seg.sceneVisual.rows.forEach((row, rIdx) => {
        if (row?.quote && row?.kind) {
          pushCard({
            id: `rh-${i}-${rIdx}`,
            tag: 'تحليل بلاغي وصورة بيانية',
            front: `ما نوع الصورة البيانية وأثرها البلاغي في: ${row.quote}؟`,
            back: `${row.kind}${row.effect ? ` — ${row.effect}` : ''}`,
            accent: '#A78BFA',
          });
        }
      });
    }

    // 3. Grammar Tree cards (الإعراب والمحل الإعرابي للجمل)
    if (seg.sceneVisual?.type === 'grammar_tree' && Array.isArray(seg.sceneVisual.nodes)) {
      seg.sceneVisual.nodes.forEach((nd, nIdx) => {
        if (nd?.word && nd?.parse) {
          pushCard({
            id: `gr-${i}-${nIdx}`,
            tag: 'إعراب ومحل إعرابي',
            front: `ما الإعراب الدقيق أو المحل الإعرابي لـ: «${nd.word}»؟`,
            back: `${nd.parse}${nd.note ? ` — (${nd.note})` : ''}`,
            accent: '#38BDF8',
          });
        }
      });
    }

    // 4. Verified Checkpoint Question + Full Reasoning
    if (seg.checkpoint?.prompt && Array.isArray(seg.checkpoint.options)) {
      const answer = seg.checkpoint.options[seg.checkpoint.correctIndex] || '';
      if (answer) {
        pushCard({
          id: `cp-${i}`,
          tag: 'سؤال امتحاني مجاب',
          front: seg.checkpoint.prompt,
          back: `الإجابة الصحيحة: ${answer}${seg.checkpoint.feedbackRight ? `\n\nالتعليل: ${seg.checkpoint.feedbackRight}` : ''}`,
          accent: '#FB923C',
        });
      }
    }

    // 5. Smart Exam Clues & Fast Distinctions
    if (Array.isArray(seg.examKeywords)) {
      seg.examKeywords.forEach((kw, kIdx) => {
        if (kw?.clue && kw?.action) {
          pushCard({
            id: `kw-${i}-${kIdx}`,
            tag: 'مفتاح الحل الذكي',
            front: `كيف تتعامل في الامتحان مع: «${kw.clue}»؟`,
            back: kw.action,
            accent: '#C084FC',
          });
        }
      });
    }

    if (seg.trapWrong && seg.trapRight) {
      pushCard({
        id: `trap-${i}`,
        tag: 'تفرقة حاسمة في الامتحان',
        front: `صوّب الخطأ الشائع قبل الامتحان:\n«${seg.trapWrong}»`,
        back: `الصواب المضمون:\n${seg.trapRight}`,
        accent: '#FBBF24',
      });
    }
  }

  // Pass 2: Fill remaining deck capacity with Core Concept + Sanad Explanation cards
  for (let i = 0; i < segments.length; i += 1) {
    if (cards.length >= 16) break;
    const seg = segments[i];
    if (!seg) continue;
    const pts = Array.isArray(seg.boardPoints) ? seg.boardPoints : [];
    const beats = Array.isArray(seg.beatExplanations) ? seg.beatExplanations : [];

    for (let p = 0; p < pts.length; p += 1) {
      if (cards.length >= 16) break;
      const line = String(pts[p] || '').trim();
      if (line.includes('أي ') && line.includes('•')) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx > 3 && colonIdx <= 48 && colonIdx < line.length - 10) {
        const heading = line.slice(0, colonIdx).trim();
        const ruleText = line.slice(colonIdx + 1).trim();
        const sanadExplain = String(beats[p] || '').trim();
        pushCard({
          id: `bp-${i}-${p}`,
          tag: seg.boardTitle || lessonTitle || 'خلاصة الفكرة',
          front: `وضّح المقصود بـ: ${heading}`,
          back:
            sanadExplain && sanadExplain.length <= 220
              ? `${ruleText}\n\n💡 توضيح سَند: ${sanadExplain}`
              : ruleText,
          accent: '#34D399',
        });
      }
    }
  }

  return cards.slice(0, 16);
}
