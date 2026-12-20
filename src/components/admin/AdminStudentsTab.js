import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { fetchAdminStudents } from '../../services/adminDashboardApi';
import AdminStudentDetailModal from './AdminStudentDetailModal';

const PLAN_FILTERS = [
  { id: '', label: 'الكل' },
  { id: 'free', label: 'مجاني' },
  { id: 'monthly', label: 'شهري' },
  { id: 'term', label: 'ترم' },
  { id: 'yearly', label: 'سنوي' },
];

/**
 * Searchable & filterable Students & Subscriptions CRM tab.
 */
function AdminStudentsTab({ theme, onChanged }) {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAdminStudents({ search: search.trim(), planTier: planFilter }).then((res) => {
      if (!active) return;
      if (res?.ok && Array.isArray(res.students)) setStudents(res.students);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [search, planFilter, reloadTick]);

  const handleUpdated = () => {
    setReloadTick((t) => t + 1);
    onChanged?.();
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>إدارة الطلاب والاشتراكات ({students.length})</Text>
        <TextInput
          style={[styles.searchInput, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
          placeholder="ابحث بالاسم أو البريد أو المحافظة..."
          placeholderTextColor={theme.muted}
          value={search}
          onChangeText={setSearch}
          textAlign="right"
        />
        <View style={styles.filterRow}>
          {PLAN_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.id || 'all'}
              style={[
                styles.filterPill,
                {
                  backgroundColor: planFilter === f.id ? theme.brand || '#6D28D9' : theme.cardSoft,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => setPlanFilter(f.id)}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: planFilter === f.id ? '#FFF' : theme.text }}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.brand || '#6D28D9'} style={{ marginVertical: 20 }} />
      ) : students.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.emptyTxt, { color: theme.muted }]}>لا يوجد طلاب مطابقون للبحث.</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {students.map((st) => (
            <TouchableOpacity
              key={st.id || st.identifier}
              style={[styles.rowCard, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => setSelectedStudent(st)}
            >
              <View style={styles.rowTop}>
                <Text style={[styles.rowName, { color: theme.text }]}>{st.fullName || st.nickname}</Text>
                <View style={[styles.planBadge, { backgroundColor: st.planTier !== 'free' ? 'rgba(5,150,105,0.14)' : theme.cardSoft }]}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: st.planTier !== 'free' ? '#059669' : theme.muted }}>
                    {st.planTier || 'free'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.rowSub, { color: theme.muted }]}>
                {st.identifier} • {st.grade} • {st.gov}
              </Text>
              <View style={styles.rowMeta}>
                <Text style={[styles.metaTxt, { color: '#6D28D9' }]}>{Number(st.xp || 0).toLocaleString('en-US')} XP</Text>
                <Text style={[styles.metaTxt, { color: '#0891B2' }]}>AI+: {Number(st.aiBonusCredits || 0)}</Text>
                <Text style={[styles.metaTxt, { color: st.emailVerified ? '#059669' : '#E11D48' }]}>
                  {st.emailVerified ? 'بريد مؤكّد' : 'غير مؤكّد'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <AdminStudentDetailModal
        visible={Boolean(selectedStudent)}
        theme={theme}
        studentSummary={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        onUpdated={handleUpdated}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  searchInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, textAlign: 'right' },
  filterRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  filterPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  emptyTxt: { fontSize: 13, textAlign: 'right' },
  rowCard: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 5 },
  rowTop: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowName: { fontSize: 14, fontWeight: '800', textAlign: 'right', flex: 1 },
  planBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  rowSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  rowMeta: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 2 },
  metaTxt: { fontSize: 12, fontWeight: '800' },
});

export default React.memo(AdminStudentsTab);
