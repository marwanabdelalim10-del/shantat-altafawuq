import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import AppIcon from '../AppIcon';
import { styles } from '../../styles/hubScreenStyles';

/**
 * Ranks & Live Challenge Rooms tab content for HubScreen.
 */
function HubRanksTab({
  theme,
  cardWebShadow,
  user,
  xp,
  friendsCount,
  joinCode,
  setJoinCode,
  handleJoinCode,
  leaderTab,
  setLeaderTab,
  realLeaders,
  govList,
  onCreateRoom,
  onOpenFriends,
  currentSubjName = '',
  onOpenStudyGame,
}) {
  const rows =
    leaderTab === 'leaders'
      ? realLeaders.length > 0
        ? realLeaders.map((u, idx) => {
            const isMeRow = Boolean(u.isMe || (u.identifier && u.identifier === user.identifier));
            return {
              id: idx + 1,
              name: isMeRow ? `${u.name} (أنت)` : u.name,
              pts: isMeRow ? Math.max(xp, u.xp || 0) : u.xp || 0,
              me: isMeRow,
            };
          })
        : [{ id: 1, name: `${user.name} (أنت)`, pts: xp, me: true }]
      : govList.map((g, i) => ({
          id: i + 1,
          name: `${g.name}${g.name === user.gov ? ' (محافظتك)' : ''}`,
          pts: g.xp,
          me: g.name === user.gov,
        }));

  return (
    <View style={{ gap: 14 }}>
      {onOpenStudyGame && (
        <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, gap: 10 }]}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              استراحة المراجعة السريعة {currentSubjName ? `• ${currentSubjName}` : ''}
            </Text>
            <AppIcon name="zap" size={18} color={theme.primary} />
          </View>
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
            ألعاب خفيفة 60 ثانية من نفس أسئلة المنهج — صفر تحميل زائد وتركيز 100%!
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onOpenStudyGame('turbolanes')}
              style={{
                flex: 1,
                minWidth: 145,
                backgroundColor: theme.mode === 'dark' ? '#1E1344' : '#F3EEFF',
                borderColor: '#6D28D9',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                سباق الطريق السريع 🏎️
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 18 }}>
                حرّك العربية يمين وشمال واختر بوابة الإجابة الصح (← →)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onOpenStudyGame('glassbridge')}
              style={{
                flex: 1,
                minWidth: 145,
                backgroundColor: theme.mode === 'dark' ? '#112536' : '#ECFDF5',
                borderColor: '#10B981',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                جسر الزجاج 🧱
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 18 }}>
                اقفز على اللوح الزجاجي الصح قبل ما يتكسر تحتك!
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onOpenStudyGame('flipshift')}
              style={{
                flex: 1,
                minWidth: 145,
                backgroundColor: theme.mode === 'dark' ? '#1E163B' : '#F5F3FF',
                borderColor: '#7C3AED',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                صح ولا تريكة؟ ↕️
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 18 }}>
                اقلب المسار واكشف تريكات الامتحان في 60 ثانية
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onOpenStudyGame('fourgates')}
              style={{
                flex: 1,
                minWidth: 145,
                backgroundColor: theme.mode === 'dark' ? '#102A3A' : '#ECFEFF',
                borderColor: '#0891B2',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                سباق الـ 4 بوابات 🚀
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 18 }}>
                4 حارات (أ–د) + شريط تيربو لسرعة الاسترجاع
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>غرف التحدّي المباشر مع أصدقائك</Text>
          <AppIcon name="rocket" size={18} color={theme.brand} />
        </View>
        <Text style={{ fontSize: 13, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
          أنشئ غرفة خاصة بكود من 4 أرقام وتنافس مع زمايلك في نفس الصف، أو ادخل بكود غرفة جاهزة.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.brand, marginTop: 0 }]}
            onPress={onCreateRoom}
          >
            <AppIcon name="share" size={15} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>إنشاء غرفة خاصة</Text>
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
            <AppIcon name="student" size={15} color={theme.teal || theme.primary} />
            <Text style={{ color: theme.teal || theme.primary, fontSize: 13, fontWeight: '700' }}>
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
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>دخول</Text>
          </TouchableOpacity>
          <TextInput
            style={{
              flex: 1,
              minWidth: 0,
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

      <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>لوحة الترتيب والمتصدرين</Text>
        <View style={[styles.segTabs, { backgroundColor: theme.cardSoft }]}>
          <TouchableOpacity
            style={[styles.segBtn, leaderTab === 'leaders' && { backgroundColor: theme.brand || theme.primaryBright }]}
            onPress={() => setLeaderTab('leaders')}
          >
            <Text style={[styles.segTxt, { color: leaderTab === 'leaders' ? '#fff' : theme.muted }]}>
              أوائل الصف
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, leaderTab === 'govs' && { backgroundColor: theme.brand || theme.primaryBright }]}
            onPress={() => setLeaderTab('govs')}
          >
            <Text style={[styles.segTxt, { color: leaderTab === 'govs' ? '#fff' : theme.muted }]}>
              دوري المحافظات
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 8 }}>
          {rows.map((row) => (
            <View
              key={row.id}
              style={[
                styles.leaderRow,
                { backgroundColor: theme.cardSoft },
                row.me && { borderColor: theme.primaryBright, borderWidth: 1.5, backgroundColor: theme.primarySoft },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Text style={{ fontWeight: '900', color: theme.amber, minWidth: 28, textAlign: 'center' }}>#{row.id}</Text>
                <Text style={{ fontWeight: '800', color: theme.text, textAlign: 'right', flex: 1 }}>
                  {row.name}
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '900', color: theme.primary }}>
                {row.pts.toLocaleString('en-US')} XP
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default React.memo(HubRanksTab);
