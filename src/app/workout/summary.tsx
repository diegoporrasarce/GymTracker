import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header } from '@/components/Header';
import { Sheet } from '@/components/ui';
import { getWorkoutSummary } from '@/db/repos/workouts';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';
import { formatDuration, formatNumber, formatVolume, toDisplayWeight } from '@/utils/format';

/** Resumen al finalizar: duración, volumen y récords personales. */
export default function WorkoutSummaryScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const units = useSettings((s) => s.units);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useQuery(() => getWorkoutSummary(Number(id)), [id]);

  const done = () => router.dismissTo('/');

  const stats = data
    ? [
        { icon: 'timer-outline', label: 'Duración', value: formatDuration(data.durationMs) },
        { icon: 'weight', label: 'Volumen', value: formatVolume(data.volume, units) },
        { icon: 'format-list-numbered', label: 'Series', value: String(data.setCount) },
        { icon: 'dumbbell', label: 'Ejercicios', value: String(data.exerciseCount) },
      ]
    : [];

  return (
    <View style={styles.flex}>
      <Header title="Entreno completado" leftIcon="close" leftLabel="Cerrar" onLeftPress={done} />
      <Sheet handle={false} style={{ marginTop: 4 }}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <View style={[styles.hero, { backgroundColor: theme.colors.app.startContainer }]}>
            <Icon source="trophy-outline" size={48} color={theme.colors.app.start} />
            <Text style={[styles.heroText, { color: theme.colors.app.start }]}>¡Buen trabajo!</Text>
          </View>

          <View style={styles.grid}>
            {stats.map((s) => (
              <View key={s.label} style={[styles.stat, { backgroundColor: theme.colors.app.circle }]}>
                <Icon source={s.icon} size={26} color={theme.colors.onSurfaceVariant} />
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={{ color: theme.colors.app.muted }}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Text variant="titleLarge" style={styles.section}>
            Récords personales
          </Text>
          {data && data.records.length === 0 && (
            <Text style={{ color: theme.colors.app.muted }}>
              Sin récords esta vez. Los récords se comparan con tus entrenos anteriores.
            </Text>
          )}
          {data?.records.map((r) => (
            <View key={r.exerciseId} style={styles.record}>
              <Icon source="star" size={26} color={theme.colors.app.star} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 17 }}>{r.exerciseName}</Text>
                <Text style={{ color: theme.colors.app.muted }}>
                  {r.kind === 'weight' ? 'Peso máximo' : '1RM estimado (Epley)'}:{' '}
                  {formatNumber(toDisplayWeight(r.value, units), 1)} {units}
                </Text>
              </View>
            </View>
          ))}

          <Button mode="contained" onPress={done} style={{ marginTop: 32 }} contentStyle={{ height: 52 }}>
            Listo
          </Button>
        </ScrollView>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20 },
  hero: { borderRadius: 28, alignItems: 'center', paddingVertical: 24, gap: 8 },
  heroText: { fontSize: 26, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  stat: { flexBasis: '47%', flexGrow: 1, borderRadius: 20, padding: 16, gap: 4 },
  statValue: { fontSize: 24, fontWeight: '600' },
  section: { marginTop: 28, marginBottom: 12 },
  record: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
