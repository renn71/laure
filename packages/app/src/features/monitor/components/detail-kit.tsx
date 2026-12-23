import type { ReactNode } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/common/components/icon';
import { C, Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/chip';
import { Banner } from '@/components/ui/feedback';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

/** Piezas comunes de las fichas de madre y de lote: cabecera, cifras, datos, acciones y formularios. */

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function fmt(kg: number | null | undefined): string {
  return kg != null ? `${kg.toFixed(1)} kg` : '—';
}

export function todayISO(): string {
  return new Date().toISOString();
}

export function DetailHeader({ title, subtitle, badge }: { title: string; subtitle: string; badge: ReactNode }) {
  return (
    <View style={s.header}>
      <View style={s.headerRow}>
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {badge}
      </View>
      <Text style={s.subtitle}>{subtitle}</Text>
    </View>
  );
}

export function Badge({ label, bg, text }: { label: string; bg: string; text: string }) {
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: text }]}>{label}</Text>
    </View>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function SectionTitle({ title }: { title: string }) {
  return <Text style={s.sectionTitle} accessibilityRole="header">{title}</Text>;
}

export function SuccessBanner({ msg }: { msg: string }) {
  return <Banner tone="success" message={msg} style={{ marginBottom: Spacing.two }} />;
}

export function ErrorBanner({ msg }: { msg: string }) {
  return <Banner tone="danger" message={msg} style={{ marginBottom: Spacing.two }} />;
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
      <Button variant="secondary" label="Cancelar" onPress={onCancel} disabled={submitting} style={{ flex: 1 }} />
      <Button label={saveLabel} onPress={onSave} loading={submitting} disabled={disabled} haptic style={{ flex: 2 }} />
    </View>
  );
}

export function BackToDetail({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable style={s.formBackBtn} onPress={onPress} disabled={disabled} hitSlop={10} accessibilityRole="button">
      <Icon name="chevron-left" size={16} color={C.primary} />
      <Text style={s.formBackText}>Volver a la ficha</Text>
    </Pressable>
  );
}

export function DetailTabs<T extends string>({ tabs, active, onChange }: { tabs: { value: T; label: string }[]; active: T; onChange: (t: T) => void }) {
  return <SegmentedControl<T> options={tabs} value={active} onChange={onChange} />;
}

/** Con `icon` es una casilla de la grilla de acciones; sin él, un botón a todo el ancho. */
export function ActionButton({
  label, icon, onPress, primary, danger, disabled,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const press = () => {
    if (disabled) {
      Alert.alert('Sin permiso', 'Tu rol no tiene autorización para esta acción.');
      return;
    }
    onPress();
  };
  if (!icon) {
    return (
      <Button block variant={primary ? 'default' : 'soft'} onPress={press} haptic={primary} style={[danger && { backgroundColor: C.dangerSoft }, disabled && { opacity: 0.4 }]}>
        <Text style={{ fontSize: 13.5, lineHeight: 18, fontFamily: Fonts.bold, color: primary ? C.onPrimary : danger ? C.danger : C.primary }}>{label}</Text>
      </Button>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={press}
      style={({ pressed }) => [s.action, danger && s.actionDanger, pressed && s.actionPressed, disabled && { opacity: 0.4 }]}>
      <Icon name={icon} size={16} color={danger ? C.danger : C.primary} strokeWidth={2.4} />
      <Text style={[s.actionLabel, danger && { color: C.danger }]} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  scroll: { paddingHorizontal: Spacing.four, paddingTop: 2 },

  header: { paddingBottom: Spacing.three, gap: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { ...Type.title, fontSize: 22, lineHeight: 27, color: C.text, flexShrink: 1 },
  subtitle: { fontSize: 12.5, lineHeight: 17, fontFamily: Fonts.sans, color: C.textMuted },
  badge: { borderRadius: Radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.bold },

  sectionTitle: { ...Type.heading, color: C.text, marginTop: Spacing.three, marginBottom: Spacing.two },

  // Cifras: una sola tarjeta partida en columnas, no una caja por número
  statsCards: { flexDirection: 'row', backgroundColor: C.background, borderRadius: Radius.lg, paddingVertical: 12, marginTop: Spacing.three },
  statCard: { flex: 1, paddingHorizontal: 14, gap: 0 },
  statCardLabel: { fontSize: 11, lineHeight: 15, fontFamily: Fonts.medium, color: C.textMuted },
  statCardValue: { ...Type.metric, fontSize: 21, lineHeight: 26, color: C.text },
  statCardSub: { fontSize: 11, lineHeight: 15, fontFamily: Fonts.sans, color: C.textMuted },
  weightStatCard: { backgroundColor: C.background, borderRadius: Radius.lg, padding: 12, gap: 0 },
  weightStatLabel: { fontSize: 11, lineHeight: 15, fontFamily: Fonts.medium, color: C.textMuted },
  weightStatValue: { ...Type.metric, fontSize: 18, lineHeight: 23, color: C.text },
  weightStatDate: { fontSize: 11, lineHeight: 15, fontFamily: Fonts.sans, color: C.textMuted },

  block: { backgroundColor: C.background, borderRadius: Radius.lg, overflow: 'hidden', marginBottom: Spacing.one },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.surface },
  infoLabel: { fontSize: 12.5, lineHeight: 17, fontFamily: Fonts.sans, color: C.textMuted },
  infoValue: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.semibold, color: C.text, flex: 1, textAlign: 'right' },

  dayStat: { flex: 1, backgroundColor: C.background, borderRadius: Radius.lg, paddingVertical: 10, paddingHorizontal: 14 },
  dayStatAlert: { backgroundColor: C.dangerSoft },
  dayStatWarn: { backgroundColor: C.warningSoft },
  dayStatGood: { backgroundColor: C.successSoft },
  dayStatNum: { ...Type.metric, color: C.text },
  dayStatLabel: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.medium, color: C.textMuted },
  cycleNum: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.bold, color: C.text },
  cycleInfo: { fontSize: 12.5, lineHeight: 17, fontFamily: Fonts.sans, color: C.textMuted },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.two },
  action: { width: '31.9%', flexGrow: 1, minHeight: 58, borderRadius: Radius.md, backgroundColor: C.primarySoft, paddingHorizontal: 10, paddingVertical: 9, justifyContent: 'space-between', gap: 5 },
  actionDanger: { backgroundColor: C.dangerSoft },
  actionPressed: { backgroundColor: C.surfacePressed },
  actionLabel: { fontSize: 12, lineHeight: 15, fontFamily: Fonts.bold, color: C.text },

  formTitle: { ...Type.title, fontSize: 18, lineHeight: 23, color: C.text, marginBottom: Spacing.one },
  fieldLabel: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.semibold, color: C.text },
  fieldHint: { fontSize: 12, lineHeight: 16, fontFamily: Fonts.sans, color: C.textMuted },
  formBackBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6, marginBottom: Spacing.one },
  formBackText: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.bold, color: C.primary },
  formActions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  partoSummaryBox: { backgroundColor: C.successSoft, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 9 },
  partoSummaryText: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.bold, color: C.success },
  mortalityPreview: { backgroundColor: C.dangerSoft, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 9 },
  mortalityPreviewText: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.bold, color: C.danger },

  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: Radius.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  chipSelected: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 12.5, lineHeight: 17, fontFamily: Fonts.semibold, color: C.text },
  chipTextSelected: { color: C.onPrimary },
  penItemSelected: { backgroundColor: C.primary },

  weightStatRow: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.two },
  weightDetailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.border },
  weightDetailRight: { alignItems: 'flex-end', gap: 2 },
  weightDate: { fontSize: 12, fontFamily: Fonts.sans, color: C.textMuted },
  weightNotes: { fontSize: 11, fontFamily: Fonts.sans, color: C.textSubtle, marginTop: 2 },
  weightVal: { fontSize: 13, fontFamily: Fonts.bold, color: C.text },
  weightDelta: { fontSize: 11, fontFamily: Fonts.semibold },
  weightDeltaPos: { color: C.success },
  weightDeltaNeg: { color: C.danger },
  foodWeekTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  foodWeekLabel: { fontSize: 12, fontFamily: Fonts.semibold, color: C.textMuted },
  foodWeekValue: { fontSize: 14, fontFamily: Fonts.bold, color: C.text },
  emptyText: { fontSize: 13, color: C.textSubtle, fontFamily: Fonts.sans, paddingVertical: Spacing.one },
  dayStatRow: { flexDirection: 'row', gap: Spacing.two },
  cycleSection: { gap: Spacing.two, marginBottom: Spacing.two },
  cycleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  formSection: { gap: Spacing.two, paddingBottom: Spacing.two },
  partoRow: { flexDirection: 'row', gap: Spacing.two },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  penList: { maxHeight: 160, borderRadius: 10, borderWidth: 1, borderColor: C.border, marginBottom: Spacing.one },
  penItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface },
  penCode: { fontSize: 13, fontFamily: Fonts.semibold, color: C.text },
  penCodeSelected: { color: C.onPrimary },
  penPos: { fontSize: 12, fontFamily: Fonts.sans, color: C.textSubtle },
  penPosSelected: { color: C.textSubtle },
});
