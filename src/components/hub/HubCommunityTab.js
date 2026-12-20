import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { styles } from '../../styles/hubScreenStyles';

const { FEATURE_FLAGS } = require('../../config/featureFlags');

/**
 * Community tab content: private challenge rooms entry and upcoming moderated forum banner.
 */
function HubCommunityTab({
  theme,
  friendsCount,
  joinCode,
  setJoinCode,
  handleJoinCode,
  onCreateRoom,
  onOpenFriends,
}) {
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>غرف التحدّي والأصدقاء</Text>
        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textAlign: 'right' }}>
          ادخل غرفة خاصة بكود من 4 أرقام مع زمايلك في نفس الصف أو تابع أصدقاءك الحقيقيين!
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.brand, marginTop: 0 }]}
            onPress={onCreateRoom}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>إنشاء غرفة خاصة</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.primaryCtaRow,
              {
                flex: 1,
                backgroundColor: theme.tealSoft || theme.cardSoft,
                borderWidth: 1,
                borderColor: theme.tealBorder || theme.border,
                marginTop: 0,
              },
            ]}
            onPress={onOpenFriends}
          >
            <Text style={{ color: theme.teal || theme.primary, fontSize: 13.5, fontWeight: '700' }}>
              أصدقائي ({friendsCount})
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={{
              backgroundColor: theme.brand,
              borderRadius: 12,
              paddingHorizontal: 18,
              justifyContent: 'center',
            }}
            onPress={handleJoinCode}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>دخول</Text>
          </TouchableOpacity>
          <TextInput
            style={{
              flex: 1,
              backgroundColor: theme.cardSoft,
              borderColor: theme.border,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 14,
              color: theme.text,
            }}
            placeholder="أدخل كود الغرفة مثل 4821"
            placeholderTextColor={theme.muted}
            value={joinCode}
            onChangeText={setJoinCode}
            keyboardType="number-pad"
            maxLength={6}
            textAlign="right"
          />
        </View>
      </View>

      {!FEATURE_FLAGS.COMMUNITY_FORUM ? (
        <View style={[styles.card, { backgroundColor: theme.purpleSoft, borderColor: theme.purpleAccent, gap: 6 }]}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: theme.violet, textAlign: 'right' }}>
            منتدى الأسئلة والمناقشات (قريبًا)
          </Text>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text, textAlign: 'right', lineHeight: 20 }}>
            سيُفتح قريبًا منتدى آمن لأسئلة الطلاب وإجابات المعلمين المعتمدين بإشراف كامل بدون رسائل خاصة.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default React.memo(HubCommunityTab);
