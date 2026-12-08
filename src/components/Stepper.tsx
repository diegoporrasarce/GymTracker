import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text } from 'react-native-paper';

import { useAppTheme } from '@/theme';
import { formatNumber } from '@/utils/format';

import { RoundButton } from './ui';

type Props = {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: boolean;
  allowEmpty?: boolean;
  /** Tamaño grande de la sesión de entrenamiento (6-entrenamiento.jpeg). */
  large?: boolean;
  labelAccessory?: React.ReactNode;
};

/** Campo numérico con botones circulares − y +. */
export function Stepper({
  label,
  value,
  onChange,
  step,
  min = 0,
  max = 9999,
  unit,
  decimals = false,
  allowEmpty = false,
  large = false,
  labelAccessory,
}: Props) {
  const theme = useAppTheme();
  const [text, setText] = useState(value == null ? '' : formatNumber(value));

  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(value == null ? '' : formatNumber(value));
  }

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const bump = (dir: 1 | -1) => {
    const base = value ?? 0;
    // Redondea al múltiplo del paso más cercano en la dirección indicada.
    const next = dir === 1 ? Math.floor(base / step + 1e-9) * step + step : Math.ceil(base / step - 1e-9) * step - step;
    onChange(clamp(Math.round(next * 100) / 100));
  };

  const commit = (t: string) => {
    const normalized = t.replace(',', '.').trim();
    if (!normalized) {
      onChange(allowEmpty ? null : clamp(0));
      return;
    }
    const n = Number(normalized);
    if (Number.isFinite(n)) onChange(clamp(decimals ? Math.round(n * 100) / 100 : Math.round(n)));
    else setText(value == null ? '' : formatNumber(value));
  };

  const btn = large ? 64 : 48;
  return (
    <View style={[styles.row, large && { minHeight: 80 }]}>
      <View style={styles.labelWrap}>
        <Text style={[{ fontSize: large ? 20 : 17, color: theme.colors.onSurfaceVariant }]}>{label}</Text>
        {labelAccessory}
      </View>
      <View style={[styles.field, { borderBottomColor: theme.colors.outline, width: large ? 128 : 96 }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onEndEditing={(e) => commit(e.nativeEvent.text)}
          onBlur={() => commit(text)}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          style={[styles.input, { fontSize: large ? 36 : 22, color: theme.colors.onSurface }]}
          accessibilityLabel={label}
          placeholder={allowEmpty ? '–' : undefined}
          placeholderTextColor={theme.colors.app.faded}
        />
        {unit ? <Text style={{ fontSize: large ? 17 : 14, color: theme.colors.onSurfaceVariant }}>{unit}</Text> : null}
      </View>
      <View style={styles.buttons}>
        <RoundButton icon="minus" size={btn} onPress={() => bump(-1)} accessibilityLabel={`Restar ${label}`} />
        <RoundButton icon="plus" size={btn} onPress={() => bump(1)} accessibilityLabel={`Sumar ${label}`} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  labelWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: 1,
    paddingBottom: 4,
    marginRight: 12,
    justifyContent: 'space-between',
  },
  input: { flex: 1, padding: 0, paddingLeft: 12 },
  buttons: { flexDirection: 'row', gap: 8 },
});
