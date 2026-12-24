import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/common/components/icon';
import { C, Fonts, Radius } from '@/common/constants/theme';
import { useKeyboardOpen } from '@/common/hooks/use-keyboard-open';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { canPerform, useActiveRole } from '@/features/auth';
import { useTaskSummary } from '@/features/tasks/lib/queries';

/** Barra propia y baja: cuatro secciones y, al centro, el escáner, que es lo que más se usa en el galpón. */
export default function AppTabs() {
  const role = useActiveRole();
  const insets = useSafeAreaInsets();
  const typing = useKeyboardOpen();
  const { data: summary } = useTaskSummary();
  const urgent = (summary?.overdue ?? 0) + (summary?.today ?? 0);
  // Escanear abre fichas de animales/lotes para registrar algo: sin permiso de registro no tiene uso.
  const canScan = canPerform(role, 'record_observation') || canPerform(role, 'weigh_animal') || canPerform(role, 'weigh_batch') || canPerform(role, 'apply_treatment');
  const tabs: { name: string; href: string; label: string; icon: IconName; show: boolean; main?: boolean; badge?: number }[] = [
    { name: 'home', href: '/home', label: 'Inicio', icon: 'home', show: true },
    { name: 'monitor', href: '/monitor', label: 'Granja', icon: 'warehouse', show: canPerform(role, 'view_monitor') },
    { name: 'scan', href: '/scan', label: 'Escanear', icon: 'scan-line', show: canScan, main: true },
    { name: 'tasks', href: '/tasks', label: 'Tareas', icon: 'list-checks', show: canPerform(role, 'view_tasks'), badge: urgent },
    { name: 'explore', href: '/explore', label: 'Más', icon: 'menu', show: true },
  ];
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <View
          style={{
            display: typing ? 'none' : 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            backgroundColor: C.surface,
            borderTopWidth: 1,
            borderTopColor: C.border,
            paddingBottom: insets.bottom,
            paddingHorizontal: 6,
          }}>
          {tabs.map((t) => (
            <TabTrigger key={t.name} name={t.name} href={t.href as never} asChild style={{ display: t.show ? 'flex' : 'none' }}>
              <TabButton icon={t.icon} label={t.label} main={t.main} badge={t.badge} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}

function TabButton({ isFocused, icon, label, main, badge, style, ...props }: TabTriggerSlotProps & { icon: IconName; label: string; main?: boolean; badge?: number }) {
  const hidden = (style as { display?: string } | undefined)?.display === 'none';
  const color = isFocused ? C.primary : C.textMuted;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={badge ? `${label}, ${badge} pendientes` : label}
      accessibilityState={{ selected: !!isFocused }}
      style={{ display: hidden ? 'none' : 'flex', flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      {main ? (
        <View style={{ width: 46, height: 40, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: isFocused ? C.primaryPressed : C.primary }}>
          <Icon name={icon} size={20} color={C.onPrimary} strokeWidth={2.4} />
        </View>
      ) : (
        <>
          {isFocused ? <View style={{ position: 'absolute', top: -1, width: 26, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: C.primary }} /> : null}
          <View>
            <Icon name={icon} size={18} color={color} strokeWidth={isFocused ? 2.5 : 2} />
            {badge ? (
              <View style={{ position: 'absolute', top: -5, left: 11, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }}>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 10, lineHeight: 13, color: C.onPrimary }}>{badge > 99 ? '99+' : badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontFamily: isFocused ? Fonts.bold : Fonts.medium, fontSize: 11, lineHeight: 14, color }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}
