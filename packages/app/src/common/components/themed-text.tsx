import { StyleSheet, Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        styles.base,
        { color: theme[themeColor ?? 'text'] },
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'subtitle' && styles.subtitle,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: 'GeistMono_400Regular',
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'GeistMono_500Medium',
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'GeistMono_700Bold',
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'GeistMono_500Medium',
  },
  title: {
    fontSize: 48,
    fontFamily: 'GeistMono_700Bold',
    lineHeight: 52,
  },
  subtitle: {
    fontSize: 32,
    lineHeight: 44,
    fontFamily: 'GeistMono_600SemiBold',
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
    fontFamily: 'GeistMono_400Regular',
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    fontFamily: 'GeistMono_400Regular',
    color: '#3c87f7',
  },
  code: {
    fontFamily: 'GeistMono_500Medium',
    fontSize: 12,
  },
});
