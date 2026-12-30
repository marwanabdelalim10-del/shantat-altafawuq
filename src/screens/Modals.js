import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
  Easing,
  Share,
  Linking,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { AR_STRINGS } from '../i18n/strings.ar';
import { STREAK_FREEZE_COST, STREAK_FREEZE_MAX, STREAK_MILESTONES } from '../services/streak';
import {
  SYSTEM_CONFIG,
  CATEGORY_AVATARS,
  GOVERNORATES,
  SHOP_ITEMS,
  getTracksForGrade,
} from '../data/curriculum';

export function StreakModal({ theme, visible, streak, coins, onBuyFreeze, onClose }) {
  const current = streak?.currentStreak ?? 0;
  const longest = streak?.longestStreak ?? 0;
  const freezes = streak?.freezes ?? 0;
  const claimed = Array.isArray(streak?.milestonesClaimed) ? streak.milestonesClaimed : [];
  const canBuy = freezes < STREAK_FREEZE_MAX && coins >= STREAK_FREEZE_COST;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>{AR_STRINGS.streak.title}</Text>
              <AppIcon name="flame" size={18} color={theme.primary} />
            </View>
          </View>

          <View style={[styles.winStats, { marginBottom: 12 }]}>
            <View style={[styles.winStatBox, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}>
              <Text style={[styles.winStatLabel, { color: theme.primary }]}>السلسلة الحالية</Text>
              <Text style={[styles.winStatVal, { color: theme.primary }]}>
                {AR_STRINGS.streak.daysUnit(current)}
              </Text>
            </View>
            <View style={[styles.winStatBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.winStatLabel, { color: theme.muted }]}>{AR_STRINGS.streak.longestLabel}</Text>
              <Text style={[styles.winStatVal, { color: theme.text }]}>{longest}</Text>
            </View>
            <View style={[styles.winStatBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.winStatLabel, { color: theme.muted }]}>حماية الالتزام</Text>
              <Text style={[styles.winStatVal, { color: theme.text }]}>
                {freezes}/{STREAK_FREEZE_MAX}
              </Text>
            </View>
          </View>

          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right', marginBottom: 10, lineHeight: 19 }}>
            {AR_STRINGS.streak.freezeHint}
          </Text>

          <View style={{ gap: 8, marginBottom: 14 }}>
            <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
              {AR_STRINGS.streak.milestonesTitle}
            </Text>
            {STREAK_MILESTONES.map((m) => {
              const done = claimed.includes(m.days) || current >= m.days;
              const pct = Math.min(100, Math.round((current / m.days) * 100));
              return (
                <View
                  key={m.days}
                  style={{
                    backgroundColor: done ? '#ecfdf5' : theme.cardSoft,
                    borderColor: done ? '#10b981' : theme.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    padding: 10,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: done ? '#059669' : theme.primary }}>
                      {done ? 'مكتمل ✓' : `+${m.rewardXp} XP • +${m.rewardCoins} رصيد`}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                      {m.days === 7 ? AR_STRINGS.streak.milestone7Title : AR_STRINGS.streak.milestone30Title}
                    </Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 999, backgroundColor: theme.border, overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${pct}%`, backgroundColor: done ? '#10b981' : theme.primaryBright }} />
                  </View>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              { backgroundColor: canBuy ? theme.primaryBright : theme.muted },
            ]}
            onPress={onBuyFreeze}
          >
            <AppIcon name="shield" size={16} color="#fff" />
            <Text style={styles.primaryBtnText}>
              {freezes >= STREAK_FREEZE_MAX
                ? AR_STRINGS.streak.freezeMaxReached
                : AR_STRINGS.streak.buyFreezeBtn(STREAK_FREEZE_COST)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function VictoryModal({ theme, visible, winTime, earnedXp, standings = [], onBack }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.centerBadge, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}>
            <AppIcon name="trophy" size={34} color={theme.primary} />
          </View>
          <Text style={[styles.modalTitleCenter, { color: theme.text }]}>نتيجة التحدّي</Text>
          <Text style={[styles.mutedCenter, { color: theme.muted }]}>
            {AR_STRINGS.victory.subtitle}
          </Text>

          <View style={styles.winStats}>
            <View style={[styles.winStatBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.winStatLabel, { color: theme.muted }]}>الوقت المتبقي</Text>
              <Text style={[styles.winStatVal, { color: theme.text }]}>{winTime}</Text>
            </View>
            <View style={[styles.winStatBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.winStatLabel, { color: theme.muted }]}>مكافأة النهاية</Text>
              <Text style={[styles.winStatVal, { color: theme.primary }]}>+{earnedXp} XP</Text>
            </View>
            <View style={[styles.winStatBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.winStatLabel, { color: theme.muted }]}>تقدم الرحلة</Text>
              <Text style={[styles.winStatVal, { color: theme.blue }]}>+8%</Text>
            </View>
          </View>

          {standings.length > 0 && (
            <View style={{ gap: 6, marginBottom: 12 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                {standings.length > 1
                  ? `ترتيب السباق بين اللاعبين (${standings.length}):`
                  : 'نتيجتك في التحدّي:'}
              </Text>
              {standings.map((p, idx) => (
                <View
                  key={p.id}
                  style={[
                    styles.shopItem,
                    { backgroundColor: theme.cardSoft, borderColor: theme.border, justifyContent: 'space-between', paddingVertical: 8 },
                    p.me && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: theme.primary }}>
                    {p.score} نقطة
                  </Text>
                  <View style={styles.inlineRow}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>{p.name}</Text>
                    <AppIcon name={idx === 0 ? 'crown' : p.iconName || 'star'} size={15} color={idx === 0 ? theme.amber : theme.primary} />
                    <Text style={{ fontSize: 12, fontWeight: '900', color: theme.muted }}>0{idx + 1}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]} onPress={onBack}>
            <Text style={styles.primaryBtnText}>العودة إلى الرئيسية</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const WHEEL_REWARDS = [
  { key: 'xp150', label: '+150 XP إضافية', short: '+150 XP', color: '#7C3AED' },
  { key: 'hint', label: 'تلميح مجاني للتحدي القادم', short: 'تلميح', color: '#0284c7' },
  { key: 'freeze', label: 'بطاقة تجميد وقت إضافية', short: 'تجميد وقت', color: '#7c3aed' },
  { key: 'goldFrame', label: 'إطار ذهبي مميز لحسابك', short: 'إطار ذهبي', color: '#d97706' },
  { key: 'xp300', label: '+300 XP جائزة كبرى', short: '+300 XP', color: '#059669' },
  { key: 'coins100', label: '+100 رصيد إضافي', short: '+100 رصيد', color: '#e11d48' },
];

function pickRandomRewardIndex(length) {
  return Math.floor(Math.random() * length);
}

function buildShareFilename() {
  return `shantat-altafawuq-${Date.now()}.png`;
}

export function WheelModal({ theme, visible, spinsLeft, onSpinReward, onClose }) {
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [spinning, setSpinning] = useState(false);
  const [wonReward, setWonReward] = useState(null);
  const [infoMsg, setInfoMsg] = useState('');

  const spin = () => {
    if (spinning) return;
    if (spinsLeft <= 0) {
      setInfoMsg('أكمل درساً أو تحدياً لفتح لفة جديدة مجاناً!');
      return;
    }
    setInfoMsg('');
    setWonReward(null);
    setSpinning(true);

    const winIndex = pickRandomRewardIndex(WHEEL_REWARDS.length);
    const picked = WHEEL_REWARDS[winIndex];
    const targetTurns = 4 + (winIndex / WHEEL_REWARDS.length);

    spinAnim.setValue(0);
    Animated.timing(spinAnim, {
      toValue: targetTurns,
      duration: 2400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setSpinning(false);
      setWonReward(picked);
      onSpinReward(picked);
    });
  };

  const rotate = spinAnim.interpolate({
    inputRange: [0, 5],
    outputRange: ['0deg', '1800deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>عجلة التفوق اليومية</Text>
              <AppIcon name="target" size={18} color={theme.primary} />
            </View>
          </View>
          <Text style={[styles.mutedCenter, { color: theme.muted }]}>
            لف العجلة واكسب نقاطاً أو بطاقات مساعدة أو إطاراً ذهبياً
          </Text>

          <View style={styles.wheelWrap}>
            <AppIcon name="chevronDown" size={24} color={theme.rose} />
            <Animated.View
              style={[
                styles.wheelCircle,
                {
                  width: 156,
                  height: 156,
                  borderRadius: 78,
                  backgroundColor: '#14122B',
                  borderColor: theme.primaryBright,
                  borderWidth: 5,
                  transform: [{ rotate }],
                },
              ]}
            >
              <View style={{ alignItems: 'center', gap: 4 }}>
                <AppIcon name="gift" size={38} color="#C4B5FD" />
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>
                  {spinning ? 'حظ سعيد!' : wonReward ? wonReward.short : 'شنطة التفوق'}
                </Text>
              </View>
            </Animated.View>
          </View>

          {/* Prize Grid Preview */}
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 }}>
            {WHEEL_REWARDS.map((r) => {
              const isWinner = wonReward?.key === r.key;
              return (
                <View
                  key={r.key}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    backgroundColor: isWinner ? '#ecfdf5' : theme.cardSoft,
                    borderWidth: 1,
                    borderColor: isWinner ? '#10b981' : theme.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: isWinner ? '#059669' : theme.muted }}>
                    {r.short}
                  </Text>
                </View>
              );
            })}
          </View>

          {wonReward ? (
            <View
              style={{
                backgroundColor: '#ecfdf5',
                borderColor: '#10b981',
                borderWidth: 1.5,
                borderRadius: 14,
                padding: 12,
                marginBottom: 10,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: '#065f46', textAlign: 'center' }}>
                عااااش يا بطل! كسبت: {wonReward.label}
              </Text>
            </View>
          ) : null}

          {infoMsg ? (
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.rose, textAlign: 'center', marginBottom: 8 }}>
              {infoMsg}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              { backgroundColor: spinsLeft > 0 ? theme.primaryBright : theme.muted },
            ]}
            onPress={spin}
            disabled={spinning}
          >
            <AppIcon name="rotate" size={16} color="#fff" />
            <Text style={styles.primaryBtnText}>
              {spinning ? 'جاري دوران العجلة...' : `لف العجلة الآن (${spinsLeft} لفة متاحة)`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function StoryModal({ theme, visible, user, xp, covered, totalSubjects, totalQuestions, streakDays = 0, onClose }) {
  const [downloadStatus, setDownloadStatus] = useState('');
  const sys = SYSTEM_CONFIG[user.system] || SYSTEM_CONFIG.thanawiya;
  const gradeName = sys.grades.find((g) => g.id === user.grade)?.name || '';
  const tracksList = getTracksForGrade(user.system, user.grade);
  const trackName = tracksList.find((t) => t.id === user.track)?.name || tracksList[0]?.name || '';
  const iconName = CATEGORY_AVATARS[user.avatarType || 'science']?.iconName || 'atom';

  const handleDownloadImage = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext('2d');

        // Background gradient (#14122B -> #1E293B)
        const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
        grad.addColorStop(0, '#14122B');
        grad.addColorStop(1, '#1E293B');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1920);

        // Outer orange frame
        ctx.strokeStyle = '#7C3AED';
        ctx.lineWidth = 14;
        ctx.strokeRect(48, 48, 984, 1824);

        // Top Brand Pill
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.fillRect(250, 150, 580, 84);
        ctx.fillStyle = '#C4B5FD';
        ctx.font = 'bold 42px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('شنطة التفوق • حصاد 2026', 540, 206);

        // Avatar Circle
        ctx.beginPath();
        ctx.arc(540, 460, 130, 0, Math.PI * 2);
        ctx.fillStyle = '#7C3AED';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 96px Cairo, sans-serif';
        ctx.fillText((user.name || 'ب').trim().charAt(0), 540, 492);

        // Student Name & Meta
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 74px Cairo, sans-serif';
        ctx.fillText(user.name || 'بطل التفوق', 540, 710);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 38px Cairo, sans-serif';
        ctx.fillText(`${gradeName} • ${user.gov || 'مصر'}`, 540, 785);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 32px Cairo, sans-serif';
        ctx.fillText(trackName, 540, 845);

        // 3 Stat Cards
        const statItems = [
          { val: `${xp.toLocaleString('en-US')}`, lbl: 'نقطة XP', x: 220 },
          { val: `${totalQuestions}`, lbl: 'سؤال مكتمل', x: 540 },
          { val: `${covered}/${totalSubjects}`, lbl: 'مواد مغطّاة', x: 860 },
        ];
        statItems.forEach((st) => {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(st.x - 135, 960, 270, 220);
          ctx.strokeStyle = 'rgba(249,115,22,0.5)';
          ctx.lineWidth = 3;
          ctx.strokeRect(st.x - 135, 960, 270, 220);
          ctx.fillStyle = '#C4B5FD';
          ctx.font = 'bold 62px Cairo, sans-serif';
          ctx.fillText(st.val, st.x, 1065);
          ctx.fillStyle = '#E2E8F0';
          ctx.font = 'bold 30px Cairo, sans-serif';
          ctx.fillText(st.lbl, st.x, 1135);
        });

        // Achievement Badge (real student stats only — zero hardcoded percentages)
        ctx.fillStyle = '#7C3AED';
        ctx.fillRect(140, 1320, 800, 110);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 38px Cairo, sans-serif';
        ctx.fillText(AR_STRINGS.story.badgeWithStreak(streakDays, totalQuestions), 540, 1390);

        // Footer Link
        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 32px Cairo, sans-serif';
        ctx.fillText('shantat-altafawuq.vercel.app', 540, 1740);

        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = buildShareFilename();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setDownloadStatus('تم تنزيل صورة الإنجاز (PNG) على جهازك بنجاح!');
      } catch {
        setDownloadStatus('تعذر تنزيل الصورة، يمكنك استخدام زر المشاركة.');
      }
    } else {
      handleShare();
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `حصادي في شنطة التفوق:\nغطّيت ${covered}/${totalSubjects} مواد\nحلّيت ${totalQuestions} سؤال\nرصيدي: ${xp} XP\n(${gradeName} - ${trackName})\nhttps://shantat-altafawuq.vercel.app`,
      });
    } catch {
      Alert.alert('تم', 'جاهز للمشاركة!');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>كارت التفوق للمشاركة</Text>
              <AppIcon name="share" size={18} color={theme.primary} />
            </View>
          </View>

          <View style={[styles.storyCard, { backgroundColor: '#14122B', borderColor: theme.primaryBright }]}>
            <Text style={styles.storyDeco}>أ ب ج • ∑ π √ • 1 2 3</Text>
            <View style={styles.storyTag}>
              <Text style={[styles.storyTagText, { color: theme.primaryBright }]}>شنطة التفوق • حصاد 2026</Text>
            </View>
            <View style={[styles.storyAvatar, { borderColor: theme.primaryBright }]}>
              <AppIcon name={iconName} size={34} color={theme.primary} />
            </View>
            <Text style={styles.storyName}>{user.name}</Text>
            <Text style={styles.storyMeta}>{gradeName} • {trackName} • {user.gov}</Text>

            <View style={styles.storyStats}>
              <View style={styles.storyStat}>
                <Text style={[styles.storyStatVal, { color: theme.primaryBright }]}>{covered}/{totalSubjects}</Text>
                <Text style={styles.storyStatLbl}>مواد</Text>
              </View>
              <View style={styles.storyStat}>
                <Text style={[styles.storyStatVal, { color: theme.primaryBright }]}>{totalQuestions}</Text>
                <Text style={styles.storyStatLbl}>سؤال</Text>
              </View>
              <View style={styles.storyStat}>
                <Text style={[styles.storyStatVal, { color: theme.primaryBright }]}>{xp}</Text>
                <Text style={styles.storyStatLbl}>نقطة XP</Text>
              </View>
            </View>

            <View style={[styles.storyBadge, { backgroundColor: theme.primaryBright }]}>
              <Text style={styles.storyBadgeText}>
                {AR_STRINGS.story.badgeWithStreak(streakDays, totalQuestions)}
              </Text>
            </View>
          </View>

          {downloadStatus ? (
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669', textAlign: 'center', marginBottom: 8 }}>
              {downloadStatus}
            </Text>
          ) : null}

          <View style={{ gap: 8 }}>
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]} onPress={handleDownloadImage}>
              <AppIcon name="award" size={16} color="#fff" />
              <Text style={styles.primaryBtnText}>تنزيل كارت الإنجاز كصورة (PNG)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.cardSoft, borderWidth: 1, borderColor: theme.border }]}
              onPress={handleShare}
            >
              <AppIcon name="share" size={16} color={theme.primary} />
              <Text style={[styles.primaryBtnText, { color: theme.primary }]}>مشاركة نص الإنجاز مع أصدقائك</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ShopModal({ theme, visible, coins, onBuy, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>أدوات المساعدة ({coins})</Text>
              <AppIcon name="cart" size={18} color={theme.primary} />
            </View>
          </View>

          <View style={{ gap: 10 }}>
            {SHOP_ITEMS.map((item) => (
              <View
                key={item.id}
                style={[styles.shopItem, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              >
                <TouchableOpacity
                  style={[styles.buyBtn, { backgroundColor: theme.primaryBright }]}
                  onPress={() => onBuy(item)}
                >
                  <Text style={styles.buyBtnText}>{item.price}</Text>
                  <AppIcon name="coin" size={13} color="#fff" />
                </TouchableOpacity>
                <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                  <Text style={[styles.shopName, { color: theme.text }]}>{item.name}</Text>
                  <Text style={[styles.shopDesc, { color: theme.muted }]}>{item.desc}</Text>
                </View>
                <View style={[styles.shopIconBox, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name={item.iconName} size={18} color={theme.primary} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function MistakesModal({ theme, visible, mistakes, onRemove, onExplainMistake, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>دفتر أخطائي للمراجعة</Text>
              <AppIcon name="bookmark" size={18} color={theme.amber} />
            </View>
          </View>

          <ScrollView style={{ maxHeight: 360 }}>
            {mistakes.length === 0 ? (
              <Text style={[styles.mutedCenter, { color: theme.muted }]}>
                ممتاز! لا توجد أخطاء مسجلة حالياً
              </Text>
            ) : (
              mistakes.map((m, idx) => (
                <View
                  key={idx}
                  style={[styles.mistakeItem, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                >
                  <View style={styles.mistakeTop}>
                    <TouchableOpacity onPress={() => onRemove(idx)}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>تمت المراجعة ✓</Text>
                    </TouchableOpacity>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.blue }}>{m.subject}</Text>
                  </View>
                  <Text style={[styles.mistakeQ, { color: theme.text }]}>{m.question}</Text>
                  <Text style={[styles.mistakeExp, { color: theme.muted }]}>{m.explain}</Text>
                  {onExplainMistake ? (
                    <TouchableOpacity
                      style={{
                        marginTop: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        borderRadius: 10,
                        backgroundColor: theme.brand || theme.primaryBright,
                      }}
                      onPress={() => onExplainMistake(m)}
                    >
                      <AppIcon name="teacher" size={14} color="#FFFFFF" />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                        اشرحلي غلطتي على السبورة
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ProfileModal({ theme, visible, user, onSave, onLogoutAll, onDeleteAccount, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(user.name);
  const [system, setSystem] = useState(user.system);
  const [grade, setGrade] = useState(user.grade);
  const [track, setTrack] = useState(user.track);
  const [gov, setGov] = useState(user.gov);
  const [avatarType, setAvatarType] = useState(user.avatarType || 'science');

  const activeSys = SYSTEM_CONFIG[system] || SYSTEM_CONFIG.thanawiya;
  const availableTracks = getTracksForGrade(system, grade);
  const isNoSplit = availableTracks.length === 1 && availableTracks[0].noSplit;

  const changeSystem = (key) => {
    setSystem(key);
    const s = SYSTEM_CONFIG[key];
    const gId = s.grades[0].id;
    setGrade(gId);
    const trs = getTracksForGrade(key, gId);
    setTrack(trs[0].id);
    setAvatarType(trs[0].defaultAvatar);
  };

  const changeGrade = (gId) => {
    setGrade(gId);
    const trs = getTracksForGrade(system, gId);
    setTrack(trs[0].id);
    setAvatarType(trs[0].defaultAvatar);
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>صفحة البيانات</Text>
              <AppIcon name="settings" size={18} color={theme.primary} />
            </View>
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            {/* Account Summary Banner: Name, Email, Grade, Subscription & Expiry */}
            <View
              style={{
                backgroundColor: theme.cardSoft,
                borderColor: theme.border,
                borderWidth: 1,
                borderRadius: 14,
                padding: 12,
                marginBottom: 12,
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.primary, textAlign: 'right' }}>
                ملخص حسابي
              </Text>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text, textAlign: 'right' }}>
                الاسم: {user?.name || 'طالب'}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
                البريد / الحساب: {user?.email || (user?.identifier && !String(user.identifier).startsWith('dev_') ? user.identifier : (user?.isGuest ? 'حساب ضيف (بدون بريد مسجّل)' : '—'))}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
                الصف: {activeSys.label} • {(activeSys.grades.find((g) => g.id === grade) || activeSys.grades[0])?.name || '—'}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text, textAlign: 'right' }}>
                الباقة: {({ free: 'المجانية', monthly: 'الشهرية', term: 'الترم الكامل', yearly: 'السنة الكاملة' })[String(user?.planTier || 'free')] || 'المجانية'}
                {' • '}
                {user?.planExpiresAt
                  ? `تنتهي في ${new Date(user.planExpiresAt).toLocaleDateString('ar-EG')}`
                  : 'بدون تاريخ انتهاء حاليًا'}
              </Text>
            </View>

            <Text style={[styles.fieldLbl, { color: theme.text }]}>الاسم الكامل</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              value={name}
              onChangeText={setName}
              textAlign="right"
            />

            <Text style={[styles.fieldLbl, { color: theme.text }]}>النظام الدراسي</Text>
            <View style={styles.chipRow}>
              {Object.keys(SYSTEM_CONFIG).map((k) => {
                const active = system === k;
                return (
                  <TouchableOpacity
                    key={k}
                    style={[
                      styles.chip,
                      { backgroundColor: theme.cardSoft, borderColor: theme.border },
                      active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                    ]}
                    onPress={() => changeSystem(k)}
                  >
                    <Text style={[styles.chipTxt, { color: active ? theme.primary : theme.muted }]}>
                      {SYSTEM_CONFIG[k].label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.fieldLbl, { color: theme.text }]}>الصف</Text>
            <View style={styles.chipRow}>
              {activeSys.grades.map((g) => {
                const active = grade === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[
                      styles.chip,
                      { backgroundColor: theme.cardSoft, borderColor: theme.border },
                      active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                    ]}
                    onPress={() => changeGrade(g.id)}
                  >
                    <Text style={[styles.chipTxt, { color: active ? theme.primary : theme.muted }]}>{g.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.fieldLbl, { color: theme.text }]}>المسار / الشعبة</Text>
            {isNoSplit ? (
              <View style={{ backgroundColor: theme.primarySoft, borderRadius: 10, padding: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary, textAlign: 'right' }}>
                  {availableTracks[0].name} (بدون تشعيب)
                </Text>
              </View>
            ) : (
              <View style={styles.chipRow}>
                {availableTracks.map((tr) => {
                  const active = track === tr.id;
                  return (
                    <TouchableOpacity
                      key={tr.id}
                      style={[
                        styles.chip,
                        { backgroundColor: theme.cardSoft, borderColor: theme.border },
                        active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                      ]}
                      onPress={() => {
                        setTrack(tr.id);
                        setAvatarType(tr.defaultAvatar);
                      }}
                    >
                      <Text style={[styles.chipTxt, { color: active ? theme.primary : theme.muted }]}>{tr.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={[styles.fieldLbl, { color: theme.text }]}>المحافظة</Text>
            <View style={styles.chipRow}>
              {GOVERNORATES.map((gName) => {
                const active = gov === gName;
                return (
                  <TouchableOpacity
                    key={gName}
                    style={[
                      styles.chip,
                      { backgroundColor: theme.cardSoft, borderColor: theme.border },
                      active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                    ]}
                    onPress={() => setGov(gName)}
                  >
                    <Text style={[styles.chipTxt, { color: active ? theme.primary : theme.muted }]}>{gName}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.primaryBright, marginTop: 14 }]}
              onPress={() => onSave({ ...user, name, nickname: name, system, grade, track, gov, avatarType })}
            >
              <AppIcon name="check" size={16} color="#fff" />
              <Text style={styles.primaryBtnText}>حفظ وتحديث البيانات</Text>
            </TouchableOpacity>

            {!user.isGuest ? (
              <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.border, gap: 8 }}>
                {onLogoutAll ? (
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: theme.cardSoft, borderWidth: 1, borderColor: theme.border }]}
                    onPress={onLogoutAll}
                  >
                    <AppIcon name="logout" size={16} color={theme.text} />
                    <Text style={[styles.primaryBtnText, { color: theme.text }]}>تسجيل الخروج من كل الأجهزة</Text>
                  </TouchableOpacity>
                ) : null}

                {onDeleteAccount ? (
                  !confirmDelete ? (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: theme.errorSoft, borderWidth: 1, borderColor: theme.errorAccent }]}
                      onPress={() => setConfirmDelete(true)}
                    >
                      <AppIcon name="xCircle" size={16} color={theme.rose} />
                      <Text style={[styles.primaryBtnText, { color: theme.rose }]}>حذف الحساب نهائيًا</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={{ backgroundColor: theme.errorSoft, borderColor: theme.errorAccent, borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.rose, textAlign: 'right' }}>
                        هل أنت متأكد؟ سيتم حذف حسابك وكل نقاطك وبياناتك نهائيًا بدون رجعة.
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          style={[styles.primaryBtn, { flex: 1, backgroundColor: theme.cardSoft }]}
                          onPress={() => setConfirmDelete(false)}
                        >
                          <Text style={[styles.primaryBtnText, { color: theme.text }]}>إلغاء</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.primaryBtn, { flex: 1, backgroundColor: theme.error }]}
                          onPress={() => {
                            setConfirmDelete(false);
                            onDeleteAccount();
                          }}
                        >
                          <Text style={styles.primaryBtnText}>تأكيد الحذف</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ShareInviteModal({ theme, visible, shareUrl, onNativeShare, onClose }) {
  const [copied, setCopied] = useState(false);
  const url = shareUrl || 'https://shantat-altafawuq.vercel.app';
  const shareText =
    `جرّب منصة «شنطة التفوق» لطلاب الثانوية العامة والبكالوريا — شرح تفاعلي بالذكاء الاصطناعي مع ريان AI وسبورة ذكية وأسئلة المنهج المصري المعتمد:\n${url}`;

  const openLink = (targetUrl) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(targetUrl).catch(() => {});
    }
  };

  const handleCopy = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        await Share.share({ message: shareText, url });
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      if (onNativeShare) onNativeShare();
    }
  };

  const channels = [
    {
      id: 'whatsapp',
      label: 'واتساب',
      bg: '#16A34A',
      icon: 'messageCircle',
      onPress: () => openLink(`https://wa.me/?text=${encodeURIComponent(shareText)}`),
    },
    {
      id: 'telegram',
      label: 'تيليجرام',
      bg: '#0284C7',
      icon: 'send',
      onPress: () =>
        openLink(
          `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
            'جرّب منصة «شنطة التفوق» — شرح تفاعلي مع ريان AI للمنهج المصري!'
          )}`
        ),
    },
    {
      id: 'facebook',
      label: 'فيسبوك',
      bg: '#1D4ED8',
      icon: 'share',
      onPress: () =>
        openLink(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(
            'جرّب منصة شنطة التفوق — شرح تفاعلي بالذكاء الاصطناعي لطلاب الثانوي والبكالوريا'
          )}`
        ),
    },
    {
      id: 'x',
      label: 'إكس (X)',
      bg: '#18181B',
      icon: 'globe',
      onPress: () =>
        openLink(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(
            'جرّب منصة «شنطة التفوق» لطلاب الثانوي والبكالوريا مع ريان AI:'
          )}&url=${encodeURIComponent(url)}`
        ),
    },
    {
      id: 'email',
      label: 'الإيميل',
      bg: '#7C3AED',
      icon: 'mail',
      onPress: () =>
        openLink(
          `mailto:?subject=${encodeURIComponent('دعوة لمنصة شنطة التفوق — ريان AI')}&body=${encodeURIComponent(shareText)}`
        ),
    },
    {
      id: 'native',
      label: 'مشاركة أخرى',
      bg: '#0D9488',
      icon: 'share',
      onPress: () => {
        if (onNativeShare) onNativeShare();
      },
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border, gap: 14 }]}>
          <View style={[styles.modalHead, { borderBottomColor: theme.border, marginBottom: 0 }]}>
            <TouchableOpacity onPress={onClose} accessibilityLabel="إغلاق">
              <AppIcon name="x" size={20} color={theme.muted} />
            </TouchableOpacity>
            <View style={styles.inlineRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>دعوة صديق لشنطة التفوق</Text>
              <AppIcon name="share" size={18} color={theme.brand || theme.primary} />
            </View>
          </View>

          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 20 }}>
            شارك رابط المنصة مع زمايلك على واتساب أو السوشيال ميديا أو الإيميل، وتنافسوا معًا في غرف التحدّي.
          </Text>

          {/* 2x3 Channel Grid */}
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
            {channels.map((ch) => (
              <TouchableOpacity
                key={ch.id}
                style={{
                  width: '48%',
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  borderRadius: 14,
                  backgroundColor: ch.bg,
                }}
                onPress={ch.onPress}
              >
                <AppIcon name={ch.icon} size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>{ch.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Copy Link Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: theme.cardSoft,
              borderColor: theme.border,
              borderWidth: 1,
              borderRadius: 14,
              padding: 8,
            }}
          >
            <TouchableOpacity
              style={{
                backgroundColor: copied ? '#059669' : (theme.brand || theme.primaryBright),
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 10,
              }}
              onPress={handleCopy}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                {copied ? 'تم النسخ ✓' : 'نسخ الرابط'}
              </Text>
            </TouchableOpacity>
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.muted, textAlign: 'left' }}
            >
              {url}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.72)', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: 22, padding: 20, borderWidth: 1 },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 10,
    marginBottom: 14,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modalTitle: { fontSize: 16, fontWeight: '900' },
  modalTitleCenter: { fontSize: 20, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  mutedCenter: { fontSize: 13, textAlign: 'center', marginVertical: 8 },
  centerBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  winStats: { flexDirection: 'row', gap: 8, marginVertical: 14 },
  winStatBox: { flex: 1, borderRadius: 14, padding: 10, alignItems: 'center', borderWidth: 1 },
  winStatLabel: { fontSize: 12, fontWeight: '700' },
  winStatVal: { fontSize: 15, fontWeight: '900', marginTop: 2 },
  primaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '900', color: '#fff' },
  wheelWrap: { alignItems: 'center', marginVertical: 16, gap: 6 },
  wheelCircle: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyCard: {
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 8,
  },
  storyDeco: { color: 'rgba(16, 185, 129, 0.5)', fontSize: 12, fontWeight: '800', marginBottom: 8 },
  storyTag: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, marginBottom: 10 },
  storyTagText: { fontSize: 12, fontWeight: '800' },
  storyAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  storyName: { color: '#fff', fontSize: 18, fontWeight: '900' },
  storyMeta: { color: '#cbd5e1', fontSize: 12, marginBottom: 14, textAlign: 'center' },
  storyStats: { flexDirection: 'row', gap: 8, width: '100%', marginBottom: 12 },
  storyStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 8, alignItems: 'center' },
  storyStatVal: { fontSize: 16, fontWeight: '900' },
  storyStatLbl: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  storyBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  storyBadgeText: { color: '#052e16', fontSize: 12, fontWeight: '900' },
  shopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  shopIconBox: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  shopName: { fontSize: 14, fontWeight: '900' },
  shopDesc: { fontSize: 12, textAlign: 'right' },
  buyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  buyBtnText: { fontSize: 12, fontWeight: '900', color: '#fff' },
  mistakeItem: { borderRadius: 14, padding: 12, borderWidth: 1, marginBottom: 8 },
  mistakeTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  mistakeQ: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  mistakeExp: { fontSize: 12, textAlign: 'right', marginTop: 4 },
  fieldLbl: { fontSize: 12, fontWeight: '800', textAlign: 'right', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipTxt: { fontSize: 12, fontWeight: '700' },
});
