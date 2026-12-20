import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { fetchAdminDashboardStats } from '../../services/adminDashboardApi';
import AdminOverviewTab from './AdminOverviewTab';
import AdminStudentsTab from './AdminStudentsTab';
import AdminAiCostTab from './AdminAiCostTab';
import AdminGrowthTab from './AdminGrowthTab';
import AdminContentStudioTab from './AdminContentStudioTab';
import AdminSecurityTab from './AdminSecurityTab';

const ADMIN_TABS = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'students', label: 'الطلاب والاشتراكات' },
  { key: 'ai', label: 'استهلاك AI والصوت' },
  { key: 'growth', label: 'الكوبونات والإحالات' },
  { key: 'studio', label: 'استوديو الدروس' },
  { key: 'security', label: 'الأمان والنظام' },
];

/**
 * Enterprise-grade responsive Admin Dashboard Pro modal:
 * - Wide screens (>= 840px): right RTL sidebar + scrollable workspace canvas.
 * - Mobile/tablet: clean horizontal scrollable tabs.
 */
function AdminDashboardModal({ theme, visible, currentUser, onSwitchPreviewGrade, onClose }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 840;
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    fetchAdminDashboardStats().then((res) => {
      if (!active) return;
      if (res?.ok && res.stats) {
        setStats(res.stats);
        setErrorMsg('');
      } else {
        setErrorMsg(res?.error || 'تعذر تحميل بيانات لوحة الإدارة.');
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [visible, refreshTick]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  if (!visible) return null;

  const renderContent = () => {
    if (activeTab === 'students') {
      return <AdminStudentsTab theme={theme} onChanged={handleRefresh} />;
    }
    if (activeTab === 'ai') {
      return <AdminAiCostTab theme={theme} stats={stats} />;
    }
    if (activeTab === 'growth') {
      return <AdminGrowthTab theme={theme} stats={stats} onChanged={handleRefresh} />;
    }
    if (activeTab === 'studio') {
      return <AdminContentStudioTab theme={theme} />;
    }
    if (activeTab === 'security') {
      return <AdminSecurityTab theme={theme} stats={stats} />;
    }
    return (
      <AdminOverviewTab
        theme={theme}
        stats={stats}
        onSwitchPreviewGrade={onSwitchPreviewGrade}
      />
    );
  };

  return (
    <Modal visible={visible} transparent={false} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.bg || '#F7F5FF' }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={styles.headerActions}>
            <TouchableOpacity style={[styles.hBtn, { borderColor: theme.border }]} onPress={onClose}>
              <Text style={[styles.hBtnTxt, { color: theme.text }]}>إغلاق</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.hBtn, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}
              onPress={handleRefresh}
            >
              <Text style={[styles.hBtnTxt, { color: theme.primary }]}>تحديث</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>لوحة تحكم الإدارة — شنطة التفوق</Text>
            <Text style={[styles.headerSub, { color: theme.muted }]}>
              {currentUser?.identifier || 'Admin Portal'} • النظام يعمل بكفاءة
            </Text>
          </View>
        </View>

        <View style={[styles.shell, isWide ? styles.shellWide : styles.shellNarrow]}>
          {isWide ? (
            <View style={[styles.sidebar, { backgroundColor: theme.card, borderLeftColor: theme.border }]}>
              {ADMIN_TABS.map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[
                      styles.sideTab,
                      selected && { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                    ]}
                    onPress={() => setActiveTab(tab.key)}
                  >
                    <Text
                      style={[
                        styles.sideTabTxt,
                        { color: selected ? theme.primary : theme.text, fontWeight: selected ? '800' : '600' },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={[styles.topTabsWrap, { backgroundColor: theme.card, borderBottomColor: theme.border }]}
              contentContainerStyle={styles.topTabsInner}
            >
              {ADMIN_TABS.map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[
                      styles.topTab,
                      {
                        backgroundColor: selected ? theme.brand || '#6D28D9' : theme.cardSoft,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => setActiveTab(tab.key)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: selected ? '#FFF' : theme.text }}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <ScrollView style={styles.mainScroll} contentContainerStyle={styles.mainContent}>
            {loading ? <ActivityIndicator color={theme.brand || '#6D28D9'} style={{ marginBottom: 10 }} /> : null}
            {errorMsg ? (
              <View style={[styles.errBox, { borderColor: '#E11D48' }]}>
                <Text style={styles.errTxt}>{errorMsg}</Text>
              </View>
            ) : null}
            {renderContent()}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerActions: { flexDirection: 'row', gap: 8 },
  hBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  hBtnTxt: { fontSize: 12, fontWeight: '800' },
  headerTitleWrap: { flex: 1, alignItems: 'flex-end' },
  headerTitle: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  headerSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  shell: { flex: 1 },
  shellWide: { flexDirection: 'row-reverse' },
  shellNarrow: { flexDirection: 'column' },
  sidebar: { width: 220, borderLeftWidth: 1, padding: 12, gap: 6 },
  sideTab: { borderWidth: 1, borderColor: 'transparent', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  sideTabTxt: { fontSize: 13, textAlign: 'right' },
  topTabsWrap: { maxHeight: 54, borderBottomWidth: 1 },
  topTabsInner: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  topTab: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  mainScroll: { flex: 1 },
  mainContent: { padding: 16, paddingBottom: 40 },
  errBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
  errTxt: { color: '#E11D48', fontSize: 13, fontWeight: '700', textAlign: 'right' },
});

export default React.memo(AdminDashboardModal);
