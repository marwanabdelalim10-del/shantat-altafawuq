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
import AppIcon from '../AppIcon';
import { fetchAdminDashboardStats } from '../../services/adminDashboardApi';
import AdminOverviewTab from './AdminOverviewTab';
import AdminStudentsTab from './AdminStudentsTab';
import AdminAiCostTab from './AdminAiCostTab';
import AdminGrowthTab from './AdminGrowthTab';
import AdminContentStudioTab from './AdminContentStudioTab';
import AdminSecurityTab from './AdminSecurityTab';

const ADMIN_TABS = [
  { key: 'overview', label: 'نظرة عامة', icon: 'barChart' },
  { key: 'students', label: 'الطلاب والاشتراكات', icon: 'student' },
  { key: 'ai', label: 'استهلاك AI والصوت', icon: 'zap' },
  { key: 'growth', label: 'الكوبونات والإحالات', icon: 'gift' },
  { key: 'studio', label: 'استوديو الدروس', icon: 'book' },
  { key: 'security', label: 'الأمان والنظام', icon: 'shield' },
];

/**
 * Enterprise-grade responsive Admin Dashboard Pro modal:
 * - Persistent Right RTL Sidebar on viewports >= 520px (side-pane, tablet, desktop).
 * - Smooth Right Drawer toggle on compact phones (< 520px).
 */
function AdminDashboardModal({ theme, visible, currentUser, onSwitchPreviewGrade, onClose }) {
  const { width } = useWindowDimensions();
  const hasPersistentSidebar = width >= 520;
  const sidebarWidth = width >= 840 ? 228 : 176;
  const [activeTab, setActiveTab] = useState('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  const handleSelectTab = (key) => {
    setActiveTab(key);
    if (!hasPersistentSidebar) setDrawerOpen(false);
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

  const renderSidebar = () => (
    <View
      style={[
        styles.sidebar,
        {
          width: hasPersistentSidebar ? sidebarWidth : 220,
          backgroundColor: theme.card,
          borderLeftColor: theme.border,
        },
        !hasPersistentSidebar && styles.drawerOverlaySidebar,
      ]}
    >
      <View style={[styles.brandBlock, { borderBottomColor: theme.border }]}>
        <View style={[styles.brandIconWrap, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="vault" size={18} color={theme.brand || '#6D28D9'} />
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text style={[styles.brandName, { color: theme.text }]}>شنطة التفوق</Text>
          <Text style={[styles.brandRole, { color: theme.muted }]}>إدارة المنصة</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.sidebarList}>
        {ADMIN_TABS.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.sideTab,
                selected && {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primary || '#6D28D9',
                },
              ]}
              onPress={() => handleSelectTab(tab.key)}
            >
              <AppIcon
                name={tab.icon}
                size={16}
                color={selected ? theme.brand || '#6D28D9' : theme.muted}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.sideTabTxt,
                  {
                    color: selected ? theme.brand || '#6D28D9' : theme.text,
                    fontWeight: selected ? '800' : '600',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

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
            {!hasPersistentSidebar && (
              <TouchableOpacity
                style={[styles.hBtn, { backgroundColor: theme.brand || '#6D28D9', borderColor: theme.brand || '#6D28D9' }]}
                onPress={() => setDrawerOpen((o) => !o)}
              >
                <Text style={[styles.hBtnTxt, { color: '#FFFFFF' }]}>القائمة</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.headerRight}>
            <View style={styles.healthPill}>
              <View style={styles.healthDot} />
              <Text style={styles.healthTxt}>النظام يعمل بكفاءة</Text>
            </View>
            <View style={styles.headerTitleWrap}>
              <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
                لوحة تحكم الإدارة
              </Text>
              <Text style={[styles.headerSub, { color: theme.muted }]} numberOfLines={1}>
                {currentUser?.identifier || 'Admin Portal'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.shell}>
          {hasPersistentSidebar && renderSidebar()}

          <ScrollView style={styles.mainScroll} contentContainerStyle={styles.mainContent}>
            {loading ? <ActivityIndicator color={theme.brand || '#6D28D9'} style={{ marginBottom: 10 }} /> : null}
            {errorMsg ? (
              <View style={[styles.errBox, { borderColor: '#E11D48' }]}>
                <Text style={styles.errTxt}>{errorMsg}</Text>
              </View>
            ) : null}
            {renderContent()}
          </ScrollView>

          {!hasPersistentSidebar && drawerOpen && (
            <View style={styles.drawerBackdrop}>
              <TouchableOpacity style={styles.drawerDismiss} onPress={() => setDrawerOpen(false)} />
              {renderSidebar()}
            </View>
          )}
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  hBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 },
  hBtnTxt: { fontSize: 12, fontWeight: '800' },
  headerRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
  healthPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(5,150,105,0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  healthDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: '#059669' },
  healthTxt: { fontSize: 12, fontWeight: '700', color: '#059669' },
  headerTitleWrap: { alignItems: 'flex-end', flexShrink: 1 },
  headerTitle: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  headerSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  shell: { flex: 1, flexDirection: 'row-reverse', position: 'relative' },
  sidebar: { borderLeftWidth: 1, paddingHorizontal: 10, paddingVertical: 12, gap: 10 },
  brandBlock: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  brandIconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 14, fontWeight: '800' },
  brandRole: { fontSize: 12, fontWeight: '600' },
  sidebarList: { gap: 6, paddingBottom: 24 },
  sideTab: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  sideTabTxt: { fontSize: 12.5, textAlign: 'right', flex: 1 },
  mainScroll: { flex: 1 },
  mainContent: { padding: 14, paddingBottom: 40 },
  errBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
  errTxt: { color: '#E11D48', fontSize: 13, fontWeight: '700', textAlign: 'right' },
  drawerBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    backgroundColor: 'rgba(15,23,42,0.4)',
    zIndex: 30,
  },
  drawerDismiss: { flex: 1 },
  drawerOverlaySidebar: { height: '100%', elevation: 8 },
});

export default React.memo(AdminDashboardModal);
