import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { Text } from '@/components/ui/text';
import { canPerform, useActiveRole } from '@/features/auth';

/** Versión web (vista previa en navegador): barra inferior simple con las mismas pestañas. */
export default function AppTabs() {
  const c = useTheme();
  const role = useActiveRole();
  const tabs: { name: string; href: string; label: string; icon: IconName; show: boolean }[] = [
    { name: 'home', href: '/home', label: 'Inicio', icon: 'home', show: true },
    { name: 'monitor', href: '/monitor', label: 'Monitor', icon: 'layout-grid', show: true },
    { name: 'scan', href: '/scan', label: 'Escanear', icon: 'scan-line', show: true },
    { name: 'tasks', href: '/tasks', label: 'Tareas', icon: 'list-checks', show: canPerform(role, 'view_tasks') },
    { name: 'explore', href: '/explore', label: 'Más', icon: 'menu', show: true },
  ];
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            flexDirection: 'row',
            backgroundColor: c.surface,
            borderTopWidth: 1,
            borderTopColor: c.border,
            height: 64,
          }}>
          {tabs.map((t) => (
            <TabTrigger key={t.name} name={t.name} href={t.href as never} asChild style={{ display: t.show ? 'flex' : 'none' }}>
              <TabButton icon={t.icon}>{t.label}</TabButton>
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, icon, ...props }: TabTriggerSlotProps & { icon: IconName }) {
  const c = useTheme();
  const color = isFocused ? c.primary : c.textMuted;
  return (
    <Pressable {...props} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 4, borderRadius: Radius.pill, backgroundColor: isFocused ? c.primarySoft : 'transparent' }}>
        <Icon name={icon} size={22} color={color} />
      </View>
      <Text style={{ fontFamily: Fonts.semibold, fontSize: 12, color }}>{children}</Text>
    </Pressable>
  );
}
