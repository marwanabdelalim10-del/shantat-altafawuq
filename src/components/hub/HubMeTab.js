import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import AppIcon from '../AppIcon';
import ReferralCard from './ReferralCard';
import SubscriptionPlansModal from './SubscriptionPlansModal';
import ChangePasswordModal from '../auth/ChangePasswordModal';
import PasswordResetModal from '../auth/PasswordResetModal';
import { isOwnerUser } from '../../services/appBackend';
import { styles } from '../../styles/hubScreenStyles';

const { FEATURE_FLAGS } = require('../../config/featureFlags');

/**
 * Account & Settings tab content for HubScreen.
 */
function HubMeTab({
  theme,
  user,
  mistakesCount,
  spinsLeft,
  onOpenAdmin,
  onOpenTeacher,
  onOpenMistakes,
  onOpenPlans,
  onShareApp,
  onOpenWheel,
  onOpenProfile,
  onLogout,
}) {
  const [showPlans, setShowPlans] = useState(false);
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [showVerifyEmail, setShowVerifyEmail] = useState(false);
  const [localVerified, setLocalVerified] = useState(Boolean(user?.emailVerified));

  const isEmailVerified = Boolean(user?.emailVerified || localVerified);
  const defaultEmail = user?.identifier && String(user.identifier).includes('@') ? user.identifier : '';

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>حسابي وإعداداتي</Text>
      <View style={{ gap: 10 }}>
        {isOwnerUser(user) && (
          <TouchableOpacity
            style={[
              styles.actionRow,
              { backgroundColor: '#14122B', borderWidth: 1, borderColor: theme.primaryBright },
            ]}
            onPress={onOpenAdmin}
          >
            <AppIcon name="barChart" size={18} color="#7C3AED" />
            <Text style={{ fontWeight: '900', color: '#ffffff' }}>
              لوحة إحصائيات الإدارة (عدد المستخدمين والزوار)
            </Text>
          </TouchableOpacity>
        )}
        {((FEATURE_FLAGS.ENABLE_TEACHER_FLOW && user.role === 'teacher') || isOwnerUser(user)) && (
          <TouchableOpacity
            style={[styles.actionRow, { backgroundColor: theme.amberSoft, borderWidth: 1, borderColor: theme.amber }]}
            onPress={onOpenTeacher}
          >
            <AppIcon name="teacher" size={18} color={theme.amber} />
            <Text style={{ fontWeight: '900', color: theme.amber }}>
              لوحة المعلم (الواجبات والغرف وتقارير الطلاب)
            </Text>
          </TouchableOpacity>
        )}
        {FEATURE_FLAGS.ENABLE_SUBSCRIPTION_PLANS && !user.isGuest && (
          <TouchableOpacity
            style={[styles.actionRow, { backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.border }]}
            onPress={() => (onOpenPlans ? onOpenPlans() : setShowPlans(true))}
          >
            <AppIcon name="crown" size={18} color={theme.brand || theme.primary} />
            <Text style={{ fontWeight: '900', color: theme.brand || theme.primary }}>
              باقات الاشتراك والترقية
            </Text>
          </TouchableOpacity>
        )}
        {!user.isGuest && (
          <TouchableOpacity
            style={[
              styles.actionRow,
              {
                backgroundColor: isEmailVerified ? 'rgba(5,150,105,0.12)' : theme.amberSoft,
                borderWidth: 1,
                borderColor: isEmailVerified ? '#059669' : theme.amber,
              },
            ]}
            onPress={() => !isEmailVerified && setShowVerifyEmail(true)}
            disabled={isEmailVerified}
          >
            <AppIcon name={isEmailVerified ? 'checkCircle' : 'mail'} size={18} color={isEmailVerified ? '#059669' : theme.amber} />
            <Text style={{ fontWeight: '800', color: isEmailVerified ? '#059669' : theme.amber }}>
              {isEmailVerified ? 'البريد الإلكتروني مؤكّد ✓' : 'تأكيد البريد الإلكتروني (OTP)'}
            </Text>
          </TouchableOpacity>
        )}
        {!user.isGuest && (
          <TouchableOpacity
            style={[styles.actionRow, { backgroundColor: theme.cardSoft }]}
            onPress={() => setShowChangePwd(true)}
          >
            <AppIcon name="lock" size={18} color={theme.text} />
            <Text style={{ fontWeight: '800', color: theme.text }}>تغيير كلمة المرور</Text>
          </TouchableOpacity>
        )}
        {!user.isGuest && (
          <ReferralCard theme={theme} user={user} />
        )}
        <TouchableOpacity
          style={[styles.actionRow, { backgroundColor: theme.infoSoft }]}
          onPress={onOpenMistakes}
        >
          <AppIcon name="bookmark" size={18} color={theme.blue} />
          <Text style={{ fontWeight: '900', color: theme.blue }}>دفتر أخطائي للمراجعة ({mistakesCount})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionRow, { backgroundColor: theme.primarySoft }]}
          onPress={onShareApp}
        >
          <AppIcon name="share" size={18} color={theme.primary} />
          <Text style={{ fontWeight: '900', color: theme.primary }}>مشاركة رابط التطبيق مع أصدقائك</Text>
        </TouchableOpacity>
        {FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS && !user.isGuest && (
          <TouchableOpacity
            style={[styles.actionRow, { backgroundColor: theme.amberSoft }]}
            onPress={onOpenWheel}
          >
            <AppIcon name="target" size={18} color={theme.amber} />
            <Text style={{ fontWeight: '900', color: theme.amber }}>عجلة التفوق اليومية ({spinsLeft} لفة متاحة)</Text>
          </TouchableOpacity>
        )}
        {!user.isGuest && (
          <TouchableOpacity
            style={[styles.actionRow, { backgroundColor: theme.cardSoft }]}
            onPress={onOpenProfile}
          >
            <AppIcon name="settings" size={18} color={theme.text} />
            <Text style={{ fontWeight: '800', color: theme.text }}>تعديل البيانات وحذف الحساب</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.actionRow, { backgroundColor: user.isGuest ? theme.brand || theme.primaryBright : theme.roseSoft }]}
          onPress={onLogout}
        >
          <AppIcon name={user.isGuest ? 'arrowLeft' : 'logout'} size={18} color={user.isGuest ? '#ffffff' : theme.rose} />
          <Text style={{ fontWeight: '800', color: user.isGuest ? '#ffffff' : theme.rose }}>
            {user.isGuest ? 'تسجيل الدخول أو إنشاء حساب' : 'تسجيل الخروج'}
          </Text>
        </TouchableOpacity>
      </View>

      <SubscriptionPlansModal
        visible={showPlans}
        theme={theme}
        user={user}
        onClose={() => setShowPlans(false)}
      />
      <ChangePasswordModal
        visible={showChangePwd}
        theme={theme}
        onClose={() => setShowChangePwd(false)}
      />
      <PasswordResetModal
        visible={showVerifyEmail}
        theme={theme}
        mode="verify"
        defaultEmail={defaultEmail}
        onClose={() => setShowVerifyEmail(false)}
        onVerified={() => setLocalVerified(true)}
      />
    </View>
  );
}

export default React.memo(HubMeTab);
