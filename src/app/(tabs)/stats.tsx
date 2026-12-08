import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Icon, Portal, SegmentedButtons, Text } from 'react-native-paper';

import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { TrendChart } from '@/components/TrendChart';
import { EmptyState, SectionTitle, Sheet } from '@/components/ui';
import { getExercise } from '@/db/repos/exercises';
import { getExerciseSessionStats, getPersonalRecords, listTrainedExercises } from '@/db/repos/workouts';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';
import { formatDate, formatNumber, formatShortDate, toDisplayWeight } from '@/utils/format';

type Metric = 'weight' | '1rm' | 'volume';
type Range = '1m' | '3m' | '1y' | 'all';

const RANGE_DAYS: Record<Range, number | null> = { '1m': 31, '3m': 92, '1y': 366, all: null };
const METRIC_LABEL: Record<Metric, string> = {
  weight: 'Peso máximo',
  '1rm': '1RM estimado (Epley)',
  volume: 'Volumen (peso × reps)',
};

export default function StatsScreen() {
  const theme = useAppTheme();
  const units = useSettings((s) => s.units);
  const params = useLocalSearchParams<{ exerciseId?: string }>();
  const [exerciseId, setExerciseId] = useState<string | null>(params.exerciseId ?? null);
  const [metric, setMetric] = useState<Metric>('weight');
  const [range, setRange] = useState<Range>('3m');
  const [picker, setPicker] = useState(false);
  const [showTable, setShowTable] = useState(false);

  const [paramId, setParamId] = useState(params.exerciseId);
  if (params.exerciseId !== paramId) {
    setParamId(params.exerciseId);
    if (params.exerciseId) setExerciseId(params.exerciseId);
  }
  const [now] = useState(Date.now);

  const { data: trained } = useQuery(listTrainedExercises, []);
  const { data: records } = useQuery(getPersonalRecords, []);

  // Por defecto, el último ejercicio entrenado.
  const lastTrained = trained?.reduce<(typeof trained)[number] | undefined>(
    (best, e) => (!best || e.lastDate > best.lastDate ? e : best),
    undefined,
  );
  const selectedId = exerciseId ?? lastTrained?.id ?? null;
  const { data: exercise } = useQuery(
    () => (selectedId ? getExercise(selectedId) : Promise.resolve(null)),
    [selectedId],
  );
  const { data: stats } = useQuery(
    () => (selectedId ? getExerciseSessionStats(selectedId) : Promise.resolve([])),
    [selectedId],
  );

  const points = useMemo(() => {
    const days = RANGE_DAYS[range];
    const from = days == null ? 0 : now - days * 86_400_000;
    return (stats ?? [])
      .filter((s) => s.date >= from)
      .map((s) => ({
        date: s.date,
        value: toDisplayWeight(metric === 'weight' ? s.maxWeight : metric === '1rm' ? s.best1RM : s.volume, units),
      }));
  }, [stats, range, metric, units, now]);

  const first = points[0]?.value;
  const last = points[points.length - 1]?.value;
  const best = points.length ? Math.max(...points.map((p) => p.value)) : undefined;

  if (trained && trained.length === 0 && !exerciseId) {
    return (
      <View style={styles.flex}>
        <Header title="Estadísticas" leftIcon={null} />
        <EmptyState
          icon="chart-line-variant"
          title="Aún no hay datos"
          subtitle="Completa tu primer entreno para ver tu progreso y tus récords."
        />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <Header title="Estadísticas" leftIcon={null} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Sheet handle={false} style={styles.card}>
          <Pressable
            style={styles.selector}
            onPress={() => setPicker(true)}
            accessibilityRole="button"
            accessibilityLabel="Elegir ejercicio"
          >
            {selectedId && <ExerciseImage exerciseId={selectedId} imageUri={exercise?.imageUri} size={52} />}
            <Text style={styles.selectorText} numberOfLines={2}>
              {exercise?.name ?? 'Elige un ejercicio'}
            </Text>
            <Icon source="menu-down" size={28} color={theme.colors.onSurfaceVariant} />
          </Pressable>

          <SegmentedButtons
            value={metric}
            onValueChange={(v) => setMetric(v as Metric)}
            density="small"
            style={styles.segment}
            buttons={[
              { value: 'weight', label: 'Peso máx.' },
              { value: '1rm', label: '1RM' },
              { value: 'volume', label: 'Volumen' },
            ]}
          />
          <SegmentedButtons
            value={range}
            onValueChange={(v) => setRange(v as Range)}
            density="small"
            style={styles.segment}
            buttons={[
              { value: '1m', label: '1M' },
              { value: '3m', label: '3M' },
              { value: '1y', label: '1A' },
              { value: 'all', label: 'Todo' },
            ]}
          />

          <Text variant="titleMedium" style={{ marginTop: 16, marginBottom: 4 }}>
            {METRIC_LABEL[metric]}
          </Text>
          {points.length === 0 ? (
            <Text style={[styles.empty, { color: theme.colors.app.muted }]}>
              Sin sesiones de este ejercicio en el periodo elegido.
            </Text>
          ) : (
            <>
              <View style={styles.kpis}>
                <Kpi label="Último" value={`${formatNumber(last ?? 0, 1)} ${units}`} />
                <Kpi label="Mejor" value={`${formatNumber(best ?? 0, 1)} ${units}`} />
                <Kpi
                  label="Cambio"
                  value={
                    points.length < 2
                      ? '–'
                      : `${(last ?? 0) - (first ?? 0) >= 0 ? '+' : ''}${formatNumber((last ?? 0) - (first ?? 0), 1)} ${units}`
                  }
                />
              </View>
              <TrendChart points={points} unit={units} />
              <Button
                compact
                icon={showTable ? 'chart-line' : 'table'}
                onPress={() => setShowTable((v) => !v)}
                style={{ alignSelf: 'flex-start' }}
              >
                {showTable ? 'Ocultar tabla' : 'Ver tabla'}
              </Button>
              {showTable &&
                [...points].reverse().map((p) => (
                  <View key={p.date} style={styles.tableRow}>
                    <Text style={{ color: theme.colors.app.muted }}>{formatDate(p.date)}</Text>
                    <Text style={{ fontVariant: ['tabular-nums'] }}>
                      {formatNumber(p.value, 1)} {units}
                    </Text>
                  </View>
                ))}
            </>
          )}
        </Sheet>

        <SectionTitle style={{ marginTop: 20 }}>Récords personales</SectionTitle>
        <Sheet handle={false} style={styles.card}>
          {records && records.length === 0 && (
            <Text style={[styles.empty, { color: theme.colors.app.muted }]}>Todavía no hay récords.</Text>
          )}
          {records?.map((r) => (
            <Pressable
              key={r.exerciseId}
              style={styles.record}
              onPress={() => setExerciseId(r.exerciseId)}
              accessibilityRole="button"
            >
              <Icon source="trophy-outline" size={24} color={theme.colors.app.star} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 16 }} numberOfLines={1}>
                  {r.exerciseName}
                </Text>
                <Text style={{ color: theme.colors.app.muted }}>
                  {formatNumber(toDisplayWeight(r.maxWeight, units))} {units} × {r.repsAtMax} · 1RM{' '}
                  {formatNumber(toDisplayWeight(r.best1RM, units), 1)} {units}
                </Text>
              </View>
              <Text style={{ color: theme.colors.app.muted }}>{formatShortDate(r.date)}</Text>
            </Pressable>
          ))}
        </Sheet>
      </ScrollView>

      <Portal>
        <Dialog visible={picker} onDismiss={() => setPicker(false)} style={{ maxHeight: '80%' }}>
          <Dialog.Title>Ejercicio</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView>
              {(trained ?? []).map((t) => (
                <Pressable
                  key={t.id}
                  style={styles.pickRow}
                  onPress={() => {
                    setExerciseId(t.id);
                    setPicker(false);
                  }}
                >
                  <ExerciseImage exerciseId={t.id} size={40} />
                  <Text style={{ marginLeft: 12, flex: 1, fontSize: 16 }}>{t.name}</Text>
                  {t.id === selectedId && <Icon source="check" size={22} color={theme.colors.primary} />}
                </Pressable>
              ))}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setPicker(false)}>Cerrar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.kpi, { backgroundColor: theme.colors.app.circle }]}>
      <Text style={{ color: theme.colors.app.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ fontSize: 17, fontWeight: '600' }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginHorizontal: 12, borderRadius: 28, padding: 16, flex: 0 },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  selectorText: { flex: 1, fontSize: 19, fontWeight: '500' },
  segment: { marginTop: 8 },
  kpis: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  kpi: { flex: 1, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 10 },
  empty: { paddingVertical: 16 },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  record: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  pickRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
