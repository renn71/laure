import { forwardRef, useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';

type InputProps = TextInputProps & { className?: string; invalid?: boolean };

/** Campo de texto de 48 px con borde de foco en el color de la marca. */
const Input = forwardRef<TextInput, InputProps>(function Input(
  { style, editable, invalid, multiline, onFocus, onBlur, ...props },
  ref,
) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      editable={editable}
      multiline={multiline}
      placeholderTextColor={c.textSubtle}
      selectionColor={c.primary}
      cursorColor={c.primary}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        {
          minHeight: multiline ? 96 : 48,
          borderRadius: Radius.md,
          borderWidth: focused ? 2 : 1,
          borderColor: invalid ? c.danger : focused ? c.primary : c.borderStrong,
          backgroundColor: c.surface,
          color: c.text,
          paddingHorizontal: focused ? 13 : 14,
          paddingVertical: multiline ? 12 : 0,
          fontSize: 16,
          fontFamily: Fonts.sans,
          textAlignVertical: multiline ? 'top' : 'center',
          opacity: editable === false ? 0.55 : 1,
        },
        style,
      ]}
      {...props}
    />
  );
});

export { Input };
