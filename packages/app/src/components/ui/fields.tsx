import * as Haptics from 'expo-haptics';
import { forwardRef, type ReactNode } from 'react';
import { Platform, View, type TextInput, type TextInputProps } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon } from '@/common/components/icon';
import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import {
  addDays,
  describeDateKey,
  formatDecimalInput,
  fromDateKey,
  parseDecimal,
  todayKey,
} from '@/lib/format';

const useStyles = makeStyles((c) => ({
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: c.text },
  optional: { fontFamily: Fonts.sans, fontSize: 11, color: c.textSubtle },
  hint: { fontFamily: Fonts.sans, fontSize: 12, color: c.textMuted, lineHeight: 16 },
  error: { fontFamily: Fonts.medium, fontSize: 12, color: c.danger, lineHeight: 18 },
  numberRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  stepBtn: {
    width: 46,
    minHeight: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceMuted,
  },
  numberBox: { flex: 1, justifyContent: 'center' },
  numberInput: {
    minHeight: 46,
    textAlign: 'center',
    fontSize: 20,
    fontFamily: Fonts.bold,
    paddingRight: 44,
    paddingLeft: 44,
  },
  unit: {
    position: 'absolute',
    right: 14,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: c.textMuted,
  },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quick: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: c.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: { fontFamily: Fonts.semibold, fontSize: 12.5, color: c.text },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBox: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: c.border,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateMain: { fontFamily: Fonts.semibold, fontSize: 14, color: c.text },
  dateSub: { fontFamily: Fonts.sans, fontSize: 11, color: c.textMuted },
}));

function tick() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
}

/** Nombre del campo, con "Opcional" a la derecha si no es obligatorio. */
export function FieldLabel({ label, optional }: { label: string; optional?: boolean }) {
  const s = useStyles();
  return (
    <View style={s.labelRow}>
      <Text style={s.label}>{label}</Text>
      {optional ? <Text style={s.optional}>Opcional</Text> : null}
    </View>
  );
}

/** Etiqueta + control + ayuda/error. */
export function FormField({
  label,
  optional,
  hint,
  error,
  children,
}: {
  label?: string;
  optional?: boolean;
  hint?: string | null;
  error?: string | null;
  children: ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.field}>
      {label ? <FieldLabel label={label} optional={optional} /> : null}
      {children}
      {error ? <Text style={s.error}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export const TextField = forwardRef<
  TextInput,
  TextInputProps & { label?: string; optional?: boolean; hint?: string | null; error?: string | null }
>(function TextField({ label, optional, hint, error, ...props }, ref) {
  return (
    <FormField label={label} optional={optional} hint={hint} error={error}>
      <Input ref={ref} invalid={!!error} accessibilityLabel={label} {...props} />
    </FormField>
  );
});

/**
 * Campo numérico grande para el campo: botones − / + de 46 px, teclado decimal,
 * acepta coma o punto, muestra la unidad y ofrece atajos (+1, +5, +10 o valores sugeridos).
 * El valor se maneja como texto (lo que el usuario escribe) para no pelear con la coma.
 */
export function NumberField({
  label,
  value,
  onChangeText,
  unit,
  step = 1,
  min = 0,
  max,
  decimals = 1,
  integer,
  quick,
  suggestions,
  hint,
  error,
  optional,
  placeholder = '0',
  autoFocus,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
  /** Solo enteros (cabezas, lechones). */
  integer?: boolean;
  /** Incrementos rápidos, p. ej. [1, 5, 10]. */
  quick?: number[];
  /** Valores sugeridos que reemplazan el actual (p. ej. último peso). */
  suggestions?: { label: string; value: number }[];
  hint?: string | null;
  error?: string | null;
  optional?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const s = useStyles();
  const c = useTheme();
  const current = parseDecimal(value);
  const clamp = (n: number) => {
    let v = n;
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    return integer ? Math.round(v) : Number(v.toFixed(decimals));
  };
  const set = (n: number) => onChangeText(integer ? String(clamp(n)) : formatDecimalInput(clamp(n), decimals));
  const bump = (delta: number) => {
    tick();
    set((current ?? 0) + delta);
  };

  return (
    <FormField label={label} hint={hint} error={error} optional={optional}>
      <View style={s.numberRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Restar ${step}`}
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: c.surfacePressed }]}
          onPress={() => bump(-step)}>
          <Icon name="minus" size={18} color={c.text} />
        </Pressable>
        <View style={s.numberBox}>
          <Input
            value={value}
            onChangeText={(t) => onChangeText(integer ? t.replace(/[^0-9]/g, '') : t.replace(/[^0-9.,]/g, ''))}
            keyboardType={integer ? 'number-pad' : 'decimal-pad'}
            inputMode={integer ? 'numeric' : 'decimal'}
            placeholder={placeholder}
            selectTextOnFocus
            autoFocus={autoFocus}
            invalid={!!error}
            accessibilityLabel={label ? `${label}${unit ? ` en ${unit}` : ''}` : unit}
            style={s.numberInput}
          />
          {unit ? <Text style={s.unit}>{unit}</Text> : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sumar ${step}`}
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: c.surfacePressed }]}
          onPress={() => bump(step)}>
          <Icon name="plus" size={18} color={c.text} />
        </Pressable>
      </View>
      {quick?.length || suggestions?.length ? (
        <View style={s.quickRow}>
          {suggestions?.map((sg) => (
            <Pressable
              key={`s-${sg.label}`}
              accessibilityRole="button"
              style={({ pressed }) => [s.quick, { backgroundColor: pressed ? c.surfacePressed : c.primarySoft }]}
              onPress={() => {
                tick();
                set(sg.value);
              }}>
              <Text style={[s.quickText, { color: c.primaryStrong }]}>{sg.label}</Text>
            </Pressable>
          ))}
          {quick?.map((q) => (
            <Pressable
              key={`q-${q}`}
              accessibilityRole="button"
              accessibilityLabel={`Sumar ${q}`}
              style={({ pressed }) => [s.quick, pressed && { backgroundColor: c.surfacePressed }]}
              onPress={() => bump(q)}>
              <Text style={s.quickText}>+{q}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </FormField>
  );
}

const PAST_DAYS: [string, number][] = [['Hoy', 0], ['Ayer', -1], ['Hace 2 días', -2]];
const FUTURE_DAYS: [string, number][] = [['Hoy', 0], ['Mañana', 1], ['En una semana', 7]];

/**
 * Fecha sin calendario: atajos (hacia atrás, o hacia adelante con `allowFuture`) y flechas de ±1 día.
 * Valor "AAAA-MM-DD" (fecha local). No permite fechas futuras salvo `allowFuture`.
 */
export function DateField({
  label = 'Fecha',
  value,
  onChange,
  allowFuture,
  hint,
  error,
}: {
  label?: string;
  value: string;
  onChange: (key: string) => void;
  allowFuture?: boolean;
  hint?: string | null;
  error?: string | null;
}) {
  const s = useStyles();
  const c = useTheme();
  const today = todayKey();
  const canForward = allowFuture || value < today;
  const full = fromDateKey(value).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return (
    <FormField label={label} hint={hint} error={error}>
      <View style={s.dateRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Día anterior"
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: c.surfacePressed }]}
          onPress={() => {
            tick();
            onChange(addDays(value, -1));
          }}>
          <Icon name="chevron-left" size={18} color={c.text} />
        </Pressable>
        <View style={s.dateBox} accessible accessibilityLabel={`${label}: ${describeDateKey(value)}, ${full}`}>
          <Text style={s.dateMain}>{describeDateKey(value)}</Text>
          <Text style={s.dateSub}>{full}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Día siguiente"
          disabled={!canForward}
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: c.surfacePressed }, !canForward && { opacity: 0.35 }]}
          onPress={() => {
            tick();
            onChange(addDays(value, 1));
          }}>
          <Icon name="chevron-right" size={18} color={c.text} />
        </Pressable>
      </View>
      <View style={s.quickRow}>
        {(allowFuture ? FUTURE_DAYS : PAST_DAYS).map(([label, n]) => {
          const key = addDays(today, n);
          return <Chip key={label} label={label} selected={value === key} onPress={() => onChange(key)} />;
        })}
      </View>
    </FormField>
  );
}
