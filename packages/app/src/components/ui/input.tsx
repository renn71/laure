import { forwardRef, useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';

// NativeWind descarta la ref de los componentes-función de RN; con esto no los envuelve (aquí todo va por style).
const NO_INTEROP = { cssInterop: false } as object;

type InputProps = TextInputProps & { invalid?: boolean };

/** Campo de texto de 44 px con borde de foco en el color de la marca. */
const Input = forwardRef<TextInput, InputProps>(function Input(
  { style, editable, invalid, multiline, onFocus, onBlur, ...props },
  ref,
) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...NO_INTEROP}
      ref={ref}
      editable={editable}
      multiline={multiline}
      placeholderTextColor={c.textSubtle}
      selectionColor={c.primaryStrong}
      cursorColor={c.primaryStrong}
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
          minHeight: multiline ? 80 : 44,
          borderRadius: Radius.md,
          borderWidth: 1.5,
          borderColor: invalid ? c.danger : focused ? c.primaryStrong : c.border,
          backgroundColor: c.surface,
          color: c.text,
          paddingHorizontal: 12,
          paddingVertical: multiline ? 10 : 0,
          fontSize: 14,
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
