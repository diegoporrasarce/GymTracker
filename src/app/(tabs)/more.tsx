import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Divider, List, Portal, SegmentedButtons, Snackbar, Text } from 'react-native-paper';

import { Header } from '@/components/Header';
import { Stepper } from '@/components/Stepper';
import { SectionTitle, Sheet } from '@/components/ui';
import type { Units } from '@/db/types';
import { exportBackup, pickBackup, restoreBackup, type Backup } from '@/lib/backup';
import { useSettings } from '@/store/settings';
import { useWorkoutSession } from '@/store/workout';
import { useAppTheme } from '@/theme';
import { formatDate } from '@/utils/format';

const INCREMENTS: Record<Units, number[]> = { kg: [1, 1.25, 2.5, 5], lb: [2.5, 5, 10] };

export default function MoreScreen() {
  const theme = useAppTheme();
  const settings = useSettings();
  const activeWorkout = useWorkoutSession((s) => s.workoutId);
  const [pending, setPending] = useState<Backup | null>(null);
  const [snack, setSnack] = useState('');
  const [busy, setBusy] = useState(false);

  const setUnits = async (u: Units) => {
    if (u === settings.units) return;
    await settings.set('units', u);
    // Ajusta el incremento a un valor razonable para la nueva unidad.
    await settings.set('weightIncrement', u === 'kg' ? 2.5 : 5);
  };

  const doExport = async () => {
    setBusy(true);
    try {
      await exportBackup();
    } catch (e) {
      setSnack(`No se pudo exportar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const doPick = async () => {
    if (activeWorkout) {
      setSnack('Termina o descarta el entreno en curso antes de importar.');
      return;
    }
    try {
      const b = await pickBackup();
      if (b) setPending(b);
    } catch (e) {
      setSnack((e as Error).message);
    }
  };

  const doRestore = async () => {
    const b = pending;
    setPending(null);
    if (!b) return;
    setBusy(true);
    try {
      await restoreBackup(b);
      await settings.load();
      setSnack('Copia restaurada');
    } catch (e) {
      setSnack(`No se pudo importar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.flex}>
      <Header title="Más" leftIcon={null} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <SectionTitle>Ajustes</SectionTitle>
        <Sheet handle={false} style={styles.card}>
          <Text style={styles.label}>Unidades</Text>
          <SegmentedButtons
            value={settings.units}
            onValueChange={(v) => setUnits(v as Units)}
            buttons={[
              { value: 'kg', label: 'Kilogramos (kg)' },
              { value: 'lb', label: 'Libras (lb)' },
            ]}
          />

          <Text style={[styles.label, { marginTop: 20 }]}>Incremento de peso</Text>
          <SegmentedButtons
            value={String(settings.weightIncrement)}
            onValueChange={(v) => settings.set('weightIncrement', Number(v))}
            buttons={INCREMENTS[settings.units].map((n) => ({
              value: String(n),
              label: `${String(n).replace('.', ',')} ${settings.units}`,
            }))}
          />

          <View style={{ marginTop: 16 }}>
            <Stepper
              label="Descanso por defecto"
              unit="s"
              step={15}
              min={0}
              max={900}
              value={settings.defaultRest}
              onChange={(v) => settings.set('defaultRest', v ?? 0)}
            />
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>Tema</Text>
          <SegmentedButtons
            value={settings.theme}
            onValueChange={(v) => settings.set('theme', v as typeof settings.theme)}
            buttons={[
              { value: 'light', label: 'Claro', icon: 'white-balance-sunny' },
              { value: 'dark', label: 'Oscuro', icon: 'weather-night' },
              { value: 'system', label: 'Sistema', icon: 'theme-light-dark' },
            ]}
          />
        </Sheet>

        <SectionTitle style={{ marginTop: 20 }}>Ejercicios</SectionTitle>
        <Sheet handle={false} style={[styles.card, styles.listCard]}>
          <List.Item
            title="Favoritos"
            left={(p) => <List.Icon {...p} icon="star-outline" color={theme.colors.app.muscle} />}
            onPress={() => router.push({ pathname: '/exercise-list', params: { mode: 'favorites' } })}
          />
          <List.Item
            title="Ejercicios personalizados"
            left={(p) => <List.Icon {...p} icon="account-outline" color={theme.colors.app.onHighlight} />}
            onPress={() => router.push({ pathname: '/exercise-list', params: { mode: 'custom' } })}
          />
          <List.Item
            title="Crear ejercicio personalizado"
            left={(p) => <List.Icon {...p} icon="plus" />}
            onPress={() => router.push('/custom-exercise')}
          />
        </Sheet>

        <SectionTitle style={{ marginTop: 20 }}>Copia de seguridad</SectionTitle>
        <Sheet handle={false} style={[styles.card, styles.listCard]}>
          <List.Item
            title="Exportar a JSON"
            description="Rutinas, historial, medidas, ejercicios personalizados y ajustes"
            descriptionNumberOfLines={2}
            left={(p) => <List.Icon {...p} icon="export-variant" />}
            onPress={doExport}
            disabled={busy}
          />
          <Divider />
          <List.Item
            title="Importar desde JSON"
            description="Sustituye los datos actuales por los de la copia"
            left={(p) => <List.Icon {...p} icon="import" />}
            onPress={doPick}
            disabled={busy}
          />
        </Sheet>

        <SectionTitle style={{ marginTop: 20 }}>Acerca de</SectionTitle>
        <Sheet handle={false} style={styles.card}>
          <Text variant="titleMedium">GymTracker {Constants.expoConfig?.version ?? ''}</Text>
          <Text style={{ color: theme.colors.app.muted, marginTop: 6 }}>
            Ejercicios e imágenes de free-exercise-db (yuhonas/free-exercise-db, dominio público, licencia Unlicense).
            Iconos Material Design Icons (Apache 2.0). Siluetas musculares propias. Todos los datos se guardan solo en
            este dispositivo.
          </Text>
        </Sheet>
      </ScrollView>

      <Portal>
        <Dialog visible={!!pending} onDismiss={() => setPending(null)}>
          <Dialog.Title>¿Restaurar copia?</Dialog.Title>
          <Dialog.Content>
            <Text>
              Copia del {pending ? formatDate(pending.exportedAt) : ''}: {pending?.tables.routines?.length ?? 0}{' '}
              rutinas, {pending?.tables.workouts?.length ?? 0} entrenos y{' '}
              {pending?.tables.bodyMeasurements?.length ?? 0} medidas.
              {'\n\n'}Se reemplazarán todos los datos actuales.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPending(null)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={doRestore}>
              Restaurar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginHorizontal: 12, borderRadius: 28, padding: 16, flex: 0 },
  listCard: { paddingVertical: 4, paddingHorizontal: 4 },
  label: { fontSize: 15, marginBottom: 8, fontWeight: '500' },
});
