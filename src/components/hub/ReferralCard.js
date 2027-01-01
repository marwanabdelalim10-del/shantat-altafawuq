import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Share, Platform, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';
import { fetchReferralInfo, claimReferralCode } from '../../services/authRecoveryApi';

/**
 * Copyable + shareable student referral card displaying AI bonus question credits balance.
 */
function ReferralCard({ theme, user }) {
  const [info, setInfo] = useState(null);
  const [claimCode, setClaimCode] = useState('');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const isGuest = Boolean(!user || user.isGuest);

  useEffect(() => {
    if (isGuest) return undefined;
    let active = true;
    fetchReferralInfo().then((res) => {
      if (active && res?.ok) setInfo(res);
    });
    return () => {
      active = false;
    };
  }, [isGuest]);

  if (isGuest) return null;

  const code = info?.referralCode || user?.referralCode || 'جارٍ تجهيز الكود...';
  const credits = Math.max(Number(info?.aiBonusCredits || 0), Number(user?.aiBonusCredits || 0));
  const solved = Math.max(Number(info?.questionsSolvedCount || 0), Number(user?.questionsSolvedCount || 0));
  const minQ = Number(info?.minQuestionsRequired || 10);

  const handleCopy = async () => {
    if (!info?.referralCode) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(info.referralCode);
        setStatusMsg({ type: 'ok', text: 'تم نسخ كود الدعوة بنجاح!' });
        return;
      } catch {}
    }
    setStatusMsg({ type: 'ok', text: `كود الدعوة الخاص بك: ${info.referralCode}` });
  };

  const handleShare = async () => {
    if (!info?.referralCode) return;
    try {
      await Share.share({
        message: `انضم ليا على شنطة التفوق واستخدم كود الدعوة ${info.referralCode} لتحصل على أسئلة إضافية مجانية مع المعلّم الذكي (AI)!`,
      });
    } catch {}
  };

  const handleClaim = async () => {
    setStatusMsg({ type: '', text: '' });
    if (!claimCode.trim()) {
      setStatusMsg({ type: 'err', text: 'أدخل كود دعوة صديقك أولاً.' });
      return;
    }
    setSubmitting(true);
    const res = await claimReferralCode({ referralCode: claimCode.trim() });
    setSubmitting(false);
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error || 'تعذر تفعيل الكود.' });
      return;
    }
    setClaimCode('');
    setStatusMsg({ type: 'ok', text: res.message || 'تم إضافة رصيد الأسئلة بنجاح!' });
    const refreshed = await fetchReferralInfo();
    if (refreshed?.ok) setInfo(refreshed);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.text }]}>كود الدعوة ورصيد أسئلة AI</Text>
        <AppIcon name="share" size={16} color={theme.brand || theme.primary} />
      </View>

      <Text style={[styles.desc, { color: theme.muted }]}>
        شارك كودك مع زمايلك — بعد تأكيد الإيميل وحل {minQ} أسئلة، تحصل أنت على +5 أسئلة AI ويحصل صديقك على +3 أسئلة!
      </Text>

      <View style={[styles.codeBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.codeText, { color: theme.brand || theme.primary }]}>{code}</Text>
        <View style={styles.codeBtns}>
          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: theme.primarySoft }]} onPress={handleCopy}>
            <Text style={[styles.smallBtnTxt, { color: theme.primary }]}>نسخ</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: theme.brand || theme.primary }]} onPress={handleShare}>
            <Text style={styles.smallBtnTxtWhite}>مشاركة</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsRow}>
        <Text style={[styles.statTxt, { color: theme.text }]}>رصيد أسئلة AI الإضافية: {credits}</Text>
        <Text style={[styles.statTxt, { color: theme.muted }]}>أسئلتك المحلولة: {solved}/{minQ}</Text>
      </View>

      {!info?.referredBy && (
        <View style={styles.claimRow}>
          <TouchableOpacity
            style={[styles.claimBtn, { backgroundColor: theme.tealSolid || theme.brand || theme.primary }]}
            onPress={handleClaim}
            disabled={submitting}
          >
            <Text style={styles.smallBtnTxtWhite}>{submitting ? '...' : 'تفعيل'}</Text>
          </TouchableOpacity>
          <TextInput
            style={[styles.claimInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
            placeholder="معاك كود دعوة؟ أدخله هنا"
            placeholderTextColor={theme.muted}
            value={claimCode}
            onChangeText={setClaimCode}
            autoCapitalize="characters"
            textAlign="right"
          />
        </View>
      )}

      {statusMsg.text ? (
        <Text style={[styles.status, { color: statusMsg.type === 'err' ? theme.rose || '#E11D48' : theme.teal || '#059669' }]}>
          {statusMsg.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  desc: { fontSize: 12, fontWeight: '600', textAlign: 'right', lineHeight: 19 },
  codeBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeText: { fontSize: 16, fontWeight: '800', letterSpacing: 1.5 },
  codeBtns: { flexDirection: 'row', gap: 6 },
  smallBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  smallBtnTxt: { fontSize: 12, fontWeight: '800' },
  smallBtnTxtWhite: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  statsRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  statTxt: { fontSize: 12, fontWeight: '700' },
  claimRow: { flexDirection: 'row', gap: 8 },
  claimBtn: { borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  claimInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, textAlign: 'right' },
  status: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
});

export default React.memo(ReferralCard);
