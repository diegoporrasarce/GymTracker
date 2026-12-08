import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, FAB, IconButton, Portal, Text, TextInput, TouchableRipple } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header } from '@/components/Header';
import { TrendChart } from '@/components/TrendChart';
import { EmptyState, Sheet } from '@/components/ui';
import { deleteMeasurement, listMeasurements, saveMeasurement, type MeasurementInput } from '@/db/repos/body';
import type { BodyMeasurement } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';
import { formatDate, formatNumber, fromDisplayWeight, toDisplayWeight } from '@/utils/format';

type Field = 'bodyWeight' | 'chest' | 'waist' | 'hips' | 'arm' | 'thigh';
const FIELDS: { key: Field; label: string }[] = [
  { key: 'bodyWeight', label: 'Peso corporal' },
  { key: 'chest', label: 'Pecho' },
  { key: 'waist', label: 'Cintura' },
  { key: 'hips', label: 'Cadera' },
  { key: 'arm', label: 'Brazo' },
  { key: 'thigh', label: 'Muslo' },
];

type Form = { id?: number; date: number; values: Record<Field, string> };

const parse = (t: string): number | null => {
  const n = Number(t.replace(',', '.').trim());
  return t.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

export default function BodyScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const units = useSettings((s) => s.units);
  const { data } = useQuery(listMeasurements, []);
  const [field, setField] = useState<Field>('bodyWeight');
  const [form, setForm] = useState<Form | null>(null);
  const [toDelete, setToDelete] = useState<BodyMeasurement | null>(null);

  const unitOf = (f: Field) => (f === 'bodyWeight' ? units : 'cm');
  const display = (f: Field, v: number) => (f === 'bodyWeight' ? toDisplayWeight(v, units) : v);

  const points = useMemo(
    () =>
      (data ?? [])
        .filter((m) => m[field] != null)
        .map((m) => ({ date: m.date, value: display(field, m[field] as number) }))
        .reverse(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, field, units],
  );

  const openNew = () => {
    const last = data?.[0];
    const values = {} as Record<Field, string>;
    for (const f of FIELDS) {
      const v = last?.[f.key];
      values[f.key] = v == null ? '' : formatNumber(display(f.key, v), 1);
    }
    setForm({ date: Date.now(), values });
  };

  const openEdit = (m: BodyMeasurement) => {
    const values = {} as Record<Field, string>;
    for (const f of FIELDS) {
      const v = m[f.key];
      values[f.key] = v == null ? '' : formatNumber(display(f.key, v), 1);
    }
    setForm({ id: m.id, date: m.date, values });
  };

  const save = async () => {
    if (!form) return;
    const bw = parse(form.values.bodyWeight);
    const input: MeasurementInput = {
      date: form.date,
      bodyWeight: bw == null ? null : fromDisplayWeight(bw, units),
      chest: parse(form.values.chest),
      waist: parse(form.values.waist),
      hips: parse(form.values.hips),
      arm: parse(form.values.arm),
      thigh: parse(form.values.thigh),
    };
    setForm(null);
    if (Object.entries(input).every(([k, v]) => k === 'date' || v == null)) return;
    await saveMeasurement(input, form.id);
  };

  const latest = (f: Field) => data?.find((m) => m[f] != null)?.[f] ?? null;

  return (
    <View style={styles.flex}>
      <Header title="Cuerpo" leftIcon={null} />
      {data && data.length === 0 ? (
        <EmptyState
          icon="human"
          title="Sin medidas todavía"
          subtitle="Registra tu peso corporal y tus medidas con el botón + para ver su evolución."
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {FIELDS.map((f) => {
              const v = latest(f.key);
              return (
                <Chip
                  key={f.key}
                  mode={field === f.key ? 'flat' : 'outlined'}
                  selected={field === f.key}
                  showSelectedCheck={false}
                  onPress={() => setField(f.key)}
                  style={field === f.key ? { backgroundColor: theme.colors.app.tonal } : undefined}
                >
                  {f.label}
                  {v != null ? ` · ${formatNumber(display(f.key, v), 1)} ${unitOf(f.key)}` : ''}
                </Chip>
              );
            })}
          </ScrollView>

          <Sheet handle={false} style={styles.card}>
            <Text variant="titleMedium" style={{ marginBottom: 8 }}>
              {FIELDS.find((f) => f.key === field)?.label} ({unitOf(field)})
            </Text>
            {points.length === 0 ? (
              <Text style={{ color: theme.colors.app.muted, paddingVertical: 16 }}>
                Aún no hay registros de esta medida.
              </Text>
            ) : (
              <TrendChart points={points} unit={unitOf(field)} height={180} />
            )}
          </Sheet>

          <Sheet handle={false} style={[styles.card, { marginTop: 12, paddingHorizontal: 0 }]}>
            {(data ?? []).map((m) => (
              <TouchableRipple key={m.id} onPress={() => openEdit(m)} style={styles.row}>
                <>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16 }}>{formatDate(m.date)}</Text>
                    <Text style={{ color: theme.colors.app.muted }} numberOfLines={2}>
                      {FIELDS.filter((f) => m[f.key] != null)
                        .map(
                          (f) => `${f.label}: ${formatNumber(display(f.key, m[f.key] as number), 1)} ${unitOf(f.key)}`,
                        )
                        .join(' · ')}
                    </Text>
                  </View>
                  <IconButton
                    icon="delete-outline"
                    iconColor={theme.colors.app.faded}
                    onPress={() => setToDelete(m)}
                    accessibilityLabel="Borrar registro"
                  />
                </>
              </TouchableRipple>
            ))}
          </Sheet>
        </ScrollView>
      )}

      <FAB
        icon="plus"
        onPress={openNew}
        accessibilityLabel="Nueva medida"
        style={[styles.fab, { backgroundColor: theme.colors.app.tonal, bottom: 16 }]}
        color={theme.colors.app.onTonal}
      />

      <Portal>
        <Dialog visible={!!form} onDismiss={() => setForm(null)} style={{ backgroundColor: theme.colors.app.sheet }}>
          <Dialog.Title>{form?.id ? 'Editar medida' : 'Nueva medida'}</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={{ paddingVertical: 8, gap: 8 }} keyboardShouldPersistTaps="handled">
              {form && <Text style={{ color: theme.colors.app.muted }}>{formatDate(form.date)}</Text>}
              {FIELDS.map((f) => (
                <TextInput
                  key={f.key}
                  mode="outlined"
                  dense
                  label={`${f.label} (${unitOf(f.key)})`}
                  keyboardType="decimal-pad"
                  value={form?.values[f.key] ?? ''}
                  onChangeText={(t) =>
                    setForm((cur) => (cur ? { ...cur, values: { ...cur.values, [f.key]: t } } : cur))
                  }
                  style={{ backgroundColor: theme.colors.app.sheet }}
                />
              ))}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setForm(null)}>Cancelar</Button>
            <Button onPress={save}>Guardar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!toDelete} onDismiss={() => setToDelete(null)}>
          <Dialog.Title>¿Borrar registro?</Dialog.Title>
          <Dialog.Actions>
            <Button onPress={() => setToDelete(null)}>Cancelar</Button>
            <Button
              textColor={theme.colors.error}
              onPress={async () => {
                const m = toDelete;
                setToDelete(null);
                if (m) await deleteMeasurement(m.id);
              }}
            >
              Borrar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { paddingHorizontal: 12, gap: 8, paddingBottom: 12 },
  card: { marginHorizontal: 12, borderRadius: 28, padding: 16, flex: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: 6 },
  fab: { position: 'absolute', right: 16, borderRadius: 16 },
});
