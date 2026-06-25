import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Icon, type IconName } from '@/common/components/icon';
import { Spacing } from '@/common/constants/theme';

export function HelpSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: IconName;
  children: React.ReactNode;
}) {
  return (
    <View style={s.section}>
      <View style={s.header}>
        {icon && <Icon name={icon} size={16} color="#475569" />}
        <Text style={s.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  section: {
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    fontSize: 13,
    fontFamily: 'GeistMono_700Bold',
    color: '#0f172a',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});
