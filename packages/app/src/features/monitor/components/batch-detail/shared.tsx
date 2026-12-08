import { type SymbolViewProps, SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, Dimensions, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';

// ── Types ─────────────────────────────────────────────────────────────────────

export type ActiveTab = 'resumen' | 'pesos' | 'alimento';

// ── Helpers ───────────────────────────────────────────────────────────────────

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-BO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

export function fmt(kg: number | null | undefined): string {
  return kg != null ? `${kg.toFixed(1)} kg` : '—';
}

export function todayISO(): string {
  return new Date().toISOString();
}

// ── Sub-components ────────────────────────────────────────────────────────────

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function Divider({ title }: { title: string }) {
  return (
    <View style={s.dividerRow}>
      <View style={s.dividerLine} />
      <Text style={s.dividerText}>{title}</Text>
      <View style={s.dividerLine} />
    </View>
  );
}

export function SuccessBanner({ msg }: { msg: string }) {
  return (
    <View style={s.successBanner}>
      <Text style={s.successText}>{msg}</Text>
    </View>
  );
}

export function ErrorBanner({ msg }: { msg: string }) {
  return (
    <View style={s.errorBanner}>
      <Text style={s.errorText}>{msg}</Text>
    </View>
  );
}

export function FormActions({
  onCancel, onSave, submitting, saveLabel = 'Guardar', disabled,
}: {
  onCancel: () => void;
  onSave: () => void;
  submitting: boolean;
  saveLabel?: string;
  disabled?: boolean;
}) {
  return (
    <View style={s.formActions}>
      <Pressable style={s.cancelBtn} onPress={onCancel} disabled={submitting}>
        <Text style={s.cancelBtnText}>Cancelar</Text>
      </Pressable>
      <Pressable
        style={[s.saveBtn, (submitting || disabled) && s.saveBtnDisabled]}
        onPress={onSave}
        disabled={submitting || disabled}>
        {submitting
          ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={s.saveBtnText}>{saveLabel}</Text>}
      </Pressable>
    </View>
  );
}

// ── Tab bar ───────────────────────────────────────────────────────────────────

export function TabBar({ active, onChange }: { active: ActiveTab; onChange: (t: ActiveTab) => void }) {
  const tabs: { key: ActiveTab; label: string }[] = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'pesos', label: 'Pesos' },
    { key: 'alimento', label: 'Alimento' },
  ];
  return (
    <View style={s.tabBar}>
      {tabs.map((t) => (
        <Pressable
          key={t.key}
          style={[s.tabItem, active === t.key && s.tabItemActive]}
          onPress={() => onChange(t.key)}>
          <Text style={[s.tabLabel, active === t.key && s.tabLabelActive]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── Action button ─────────────────────────────────────────────────────────────

export function ActionButton({
  label, symbol, accent, tint, onPress, primary, danger, disabled,
}: {
  label: string;
  symbol?: SymbolViewProps['name'];
  accent?: string;
  tint?: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const isGrid = symbol != null;
  return (
    <Pressable
      style={({ pressed }) => [
        isGrid ? s.actionBtnGrid : s.actionBtnFull,
        primary && s.actionBtnPrimary,
        danger && s.actionBtnDanger,
        disabled && s.actionBtnDisabled,
        pressed && s.actionBtnPressed,
      ]}
      onPress={() => {
        if (disabled) {
          Alert.alert('Sin permiso', 'Tu rol no tiene autorización para esta acción.');
          return;
        }
        onPress();
      }}>
      {isGrid ? (
        <View style={s.actionBtnInner}>
          <View style={[s.actionBtnIconWrap, accent ? { backgroundColor: accent } : null]}>
            <SymbolView name={symbol} size={22} tintColor={tint ?? '#475569'} />
          </View>
          <Text style={[s.actionBtnLabelGrid, danger && s.actionBtnLabelDanger]} numberOfLines={2}>
            {label}
          </Text>
        </View>
      ) : (
        <Text style={[s.actionBtnLabel, primary && s.actionBtnLabelPrimary, danger && s.actionBtnLabelDanger]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const SCREEN_W = Dimensions.get('window').width;
const BTN_W = Math.floor((SCREEN_W - 32 - 20) / 3);

export const s = StyleSheet.create({
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },

  // Header
  header: { gap: 6, paddingBottom: Spacing.three },
  title: { fontSize: 26, fontFamily: 'GeistMono_700Bold', color: '#0f172a', letterSpacing: 1 },
  subtitle: { fontSize: 13, fontFamily: 'GeistMono_400Regular', color: '#64748b' },

  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  badgeText: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', letterSpacing: 0.5, color: '#2563eb' },

  // Banners
  successBanner: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#86efac', borderRadius: 8, padding: Spacing.two, marginBottom: Spacing.two },
  successText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#16a34a' },
  errorBanner: { backgroundColor: '#fff1f2', borderWidth: 1, borderColor: '#fda4af', borderRadius: 8, padding: Spacing.two, marginBottom: Spacing.two },
  errorText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#e11d48' },

  // Stats cards
  statsCards: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.three },
  statCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: Spacing.three,
    gap: 2,
  },
  statCardLabel: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },
  statCardValue: { fontSize: 20, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },
  statCardSub: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#64748b' },

  // Tabs
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 3,
    marginBottom: Spacing.three,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabItem: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  tabItemActive: { backgroundColor: '#0f172a' },
  tabLabel: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#64748b', letterSpacing: 0.3 },
  tabLabelActive: { color: '#ffffff' },

  // Divider
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginVertical: Spacing.two },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { fontSize: 10, fontFamily: 'GeistMono_600SemiBold', color: '#94a3b8', letterSpacing: 1.2 },

  // Info block
  block: { backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden', marginBottom: Spacing.two },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  infoLabel: { fontSize: 13, fontFamily: 'GeistMono_400Regular', color: '#64748b', flex: 1 },
  infoValue: { fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a', flex: 2, textAlign: 'right' },

  // Pesos tab
  weightStatRow: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.two },
  weightStatCard: { backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', padding: Spacing.three, gap: 2 },
  weightStatLabel: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },
  weightStatValue: { fontSize: 18, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },
  weightStatDate: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  weightDetailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  weightDetailRight: { alignItems: 'flex-end', gap: 2 },
  weightDate: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  weightNotes: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#94a3b8', marginTop: 2 },
  weightVal: { fontSize: 13, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },
  weightDelta: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold' },
  weightDeltaPos: { color: '#16a34a' },
  weightDeltaNeg: { color: '#dc2626' },

  // Alimento tab
  foodWeekTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  foodWeekLabel: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#64748b' },
  foodWeekValue: { fontSize: 14, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },

  // Loading / empty
  emptyText: { fontSize: 13, color: '#94a3b8', fontFamily: 'GeistMono_400Regular', paddingVertical: Spacing.one },

  // Action buttons
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: Spacing.two },
  actionBtnGrid: {
    width: BTN_W,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e8edf2',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
    elevation: 4,
    shadowColor: '#94a3b8',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  actionBtnInner: { alignItems: 'center', justifyContent: 'center', width: '100%' },
  actionBtnFull: {
    alignSelf: 'stretch',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e8edf2',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#94a3b8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    marginBottom: Spacing.two,
  },
  actionBtnPrimary: { backgroundColor: '#0f172a', borderColor: '#0f172a', elevation: 4, shadowColor: '#0f172a', shadowOpacity: 0.25 },
  actionBtnDanger: { borderColor: '#fca5a5', backgroundColor: '#fff5f5', elevation: 3, shadowColor: '#dc2626', shadowOpacity: 0.1 },
  actionBtnDisabled: { opacity: 0.4 },
  actionBtnPressed: { opacity: 0.6 },
  actionBtnIconWrap: { width: 52, height: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9', marginBottom: 10 },
  actionBtnLabel: { fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  actionBtnLabelGrid: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', color: '#334155', textAlign: 'center', lineHeight: 16 },
  actionBtnLabelPrimary: { color: '#ffffff' },
  actionBtnLabelDanger: { color: '#b91c1c' },

  // Forms
  formSection: { gap: Spacing.two, paddingBottom: Spacing.two },
  formTitle: { fontSize: 18, fontFamily: 'GeistMono_700Bold', color: '#0f172a', marginBottom: Spacing.one },
  fieldLabel: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#64748b', letterSpacing: 0.5 },
  fieldHint: { fontSize: 13, fontFamily: 'GeistMono_400Regular', color: '#94a3b8', lineHeight: 20 },

  // Mortality preview
  mortalityPreview: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fda4af',
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  mortalityPreviewText: { fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#e11d48' },

  // Chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one + 2, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  chipSelected: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#475569' },
  chipTextSelected: { color: '#ffffff' },

  // Pen / env list
  penList: { maxHeight: 160, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: Spacing.one },
  penItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#ffffff' },
  penItemSelected: { backgroundColor: '#0f172a' },
  penCode: { fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  penCodeSelected: { color: '#ffffff' },
  penPos: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },
  penPosSelected: { color: '#94a3b8' },

  // Form nav
  formBackBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc', marginBottom: Spacing.two },
  formBackText: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },

  // Form actions
  formActions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc', alignItems: 'center' },
  cancelBtnText: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#475569' },
  saveBtn: { flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: '#0f172a', alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#ffffff' },
});
