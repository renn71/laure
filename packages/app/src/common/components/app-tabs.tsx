import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { useTheme } from '@/common/hooks/use-theme';
import { canPerform, useActiveRole } from '@/features/auth';
import { useTaskSummary } from '@/features/tasks/lib/queries';

export default function AppTabs() {
  const c = useTheme();
  const role = useActiveRole();
  const showTasks = canPerform(role, 'view_tasks');
  const showMonitor = canPerform(role, 'view_monitor');
  // Escanear abre fichas de animales/lotes para registrar algo: sin permiso de registro no tiene uso.
  const showScan = canPerform(role, 'record_observation') || canPerform(role, 'record_weight') || canPerform(role, 'apply_treatment');
  const { data: summary } = useTaskSummary();
  const urgent = (summary?.overdue ?? 0) + (summary?.today ?? 0);

  return (
    <NativeTabs
      backgroundColor={c.surface}
      indicatorColor={c.primarySoft}
      labelStyle={{ selected: { color: c.primary } }}>
      <NativeTabs.Trigger name="home" hidden={false}>
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/home.png')} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="monitor" hidden={!showMonitor}>
        <NativeTabs.Trigger.Label>Monitor</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/monitor.png')} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="scan" hidden={!showScan}>
        <NativeTabs.Trigger.Label>Escanear</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/scan.png')} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="tasks" hidden={!showTasks}>
        <NativeTabs.Trigger.Label>Tareas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/tasks.png')} renderingMode="template" />
        {urgent > 0 ? <NativeTabs.Trigger.Badge>{String(urgent > 99 ? '99+' : urgent)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="explore" hidden={false}>
        <NativeTabs.Trigger.Label>Más</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/more.png')} renderingMode="template" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
