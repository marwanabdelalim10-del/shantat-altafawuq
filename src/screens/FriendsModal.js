import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { ListSkeleton } from '../components/Skeleton';
import { addRealFriend, fetchFriendsAndLeaders } from '../services/appBackend';

const GRADE_LABELS = {
  '1prep': 'أولى إعدادي',
  '2prep': 'تانية إعدادي',
  '3prep': 'تالتة إعدادي',
  '1sec': 'أولى ثانوي',
  '2sec': 'تانية ثانوي',
  '3sec': 'تالتة ثانوي',
  '1bac': 'أولى بكالوريا',
  '2bac': 'تانية بكالوريا',
  '3bac': 'تالتة بكالوريا',
};

export default function FriendsModal({
  theme,
  visible,
  user,
  onChallengeFriend,
  onShareApp,
  onClose,
}) {
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(false);
  const [friendInput, setFriendInput] = useState('');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const loadFriends = async () => {
    setLoading(true);
    const res = await fetchFriendsAndLeaders({ myUser: user });
    setFriends(res.friends || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    fetchFriendsAndLeaders({ myUser: user }).then((res) => {
      if (!active) return;
      setStatusMsg({ type: '', text: '' });
      setFriends(res.friends || []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [visible, user]);

  const handleAdd = async () => {
    setStatusMsg({ type: '', text: '' });
    if (!friendInput.trim()) {
      setStatusMsg({ type: 'err', text: 'اكتب رقم موبايل أو بريد صديقك المسجّل في التطبيق.' });
      return;
    }
    const res = await addRealFriend({ myUser: user, friendIdentifier: friendInput });
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error });
      return;
    }
    setFriendInput('');
    setStatusMsg({ type: 'ok', text: `تمت إضافة ${res.friend.name} لقائمة أصدقائك! يمكنكم الآن متابعة إنجاز بعضكم والتسابق.` });
    loadFriends();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft }]}>
            <AppIcon name="close" size={18} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>أصدقائي والمتابعة الحية</Text>
            <Text style={[styles.headerSub, { color: theme.muted }]}>
              أضف أصدقاءك الحقيقيين لمتابعة تقدمهم والتسابق معهم أونلاين
            </Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: theme.primaryBright }]}>
            <AppIcon name="student" size={20} color="#fff" />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Add Friend Box */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>إضافة صديق جديد بالبريد أو رقم الموبايل</Text>
            <View style={styles.addRow}>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: theme.primaryBright }]}
                onPress={handleAdd}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>إضافة</Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                placeholder="010xxxxxxxx أو friend@mail.com"
                placeholderTextColor={theme.muted}
                value={friendInput}
                onChangeText={setFriendInput}
                autoCapitalize="none"
                textAlign="right"
              />
            </View>

            {statusMsg.text ? (
              <View
                style={{
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor: statusMsg.type === 'ok' ? '#ecfdf5' : theme.roseSoft,
                  borderWidth: 1,
                  borderColor: statusMsg.type === 'ok' ? '#10b981' : theme.rose,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '800',
                    textAlign: 'right',
                    color: statusMsg.type === 'ok' ? '#065f46' : theme.rose,
                  }}
                >
                  {statusMsg.text}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.inviteBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}
              onPress={onShareApp}
            >
              <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>
                ادعُ أصدقاءك لتحميل الموقع وإنشاء حساباتهم
              </Text>
              <AppIcon name="share" size={15} color={theme.primary} />
            </TouchableOpacity>
          </View>

          {/* Real Friends List */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <TouchableOpacity onPress={loadFriends}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>تحديث الحالة</Text>
              </TouchableOpacity>
              <Text style={[styles.secTitle, { color: theme.text, marginBottom: 0 }]}>
                قائمة أصدقائي ({friends.length})
              </Text>
            </View>

            {loading ? (
              <ListSkeleton theme={theme} rows={3} />
            ) : friends.length === 0 ? (
              <View style={{ paddingVertical: 20, alignItems: 'center', gap: 6 }}>
                <AppIcon name="compass" size={28} color={theme.muted} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  لم تُضف أصدقاء بعد
                </Text>
                <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'center' }}>
                  أدخل بريد أو رقم موبايل صديقك المسجّل بالأعلى لتتابع نقاطه وتتسابق معه في غرفة حية!
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {friends.map((f, idx) => (
                  <View
                    key={f.id || f.identifier || idx}
                    style={[styles.friendRow, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                  >
                    <TouchableOpacity
                      style={[styles.raceBtn, { backgroundColor: theme.primaryBright }]}
                      onPress={() => {
                        onClose();
                        if (onChallengeFriend) onChallengeFriend(f);
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>تحدَّ الآن</Text>
                    </TouchableOpacity>

                    <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: f.online ? '#059669' : theme.muted }}>
                          {f.online ? '● متصل الآن' : 'غير متصل'}
                        </Text>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>{f.name}</Text>
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>
                        {GRADE_LABELS[f.grade] || f.grade} • {f.xp.toLocaleString('en-US')} XP • {f.gov}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  headerSub: { fontSize: 12, fontWeight: '700' },
  scroll: { width: '100%', maxWidth: 780, alignSelf: 'center', padding: 14, gap: 12, paddingBottom: 28 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14 },
  secTitle: { fontSize: 14, fontWeight: '900', textAlign: 'right', marginBottom: 10 },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 },
  addBtn: { borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  inviteBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  raceBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
});
