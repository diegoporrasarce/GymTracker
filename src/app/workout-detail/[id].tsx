import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text, TextInput, TouchableRipple } from 'react-native-paper';

import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { Stepper } from '@/components/Stepper';
import { Sheet } from '@/components/ui';
import { getExercise } from '@/db/repos/exercises';
import { getRoutine } from '@/db/repos/routines';
import { deleteSet, deleteWorkout, getWorkout, getWorkoutSets, updateSet, updateWorkout } from '@/db/repos/workouts';
import type { Exercise, WorkoutSet } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';
import {
  formatDate,
  formatDuration,
  formatNumber,
  formatTime,
  formatVolume,
  fromDisplayWeight,
  toDisplayWeight,
} from '@/utils/format';

type Group = { exercise: Exercise | null; exerciseId: string; sets: WorkoutSet[] };

/** Detalle de un entreno del historial: editar o borrar series. */
export default function WorkoutDetailScreen() {
  const theme = useAppTheme();
  const units = useSettings((s) => s.units);
  const increment = useSettings((s) => s.weightIncrement);
  const { id } = useLocalSearchParams<{ id: string }>();
  const workoutId = Number(id);

  const { data } = useQuery(async () => {
    const workout = await getWorkout(workoutId);
    if (!workout) return null;
    const sets = await getWorkoutSets(workoutId);
    const routine = workout.routineId ? await getRoutine(workout.routineId) : null;
    const groups: Group[] = [];
    for (const s of sets) {
      let g = groups.find((x) => x.exerciseId === s.exerciseId);
      if (!g) {
        g = { exerciseId: s.exerciseId, exercise: await getExercise(s.exerciseId), sets: [] };
        groups.push(g);
      }
      g.sets.push(s);
    }
    return { workout, routine, groups, sets };
  }, [workoutId]);

  const [editing, setEditing] = useState<{ set: WorkoutSet; weight: number; reps: number } | null>(null);
  const [toDelete, setToDelete] = useState<WorkoutSet | null>(null);
  const [deleteAll, setDeleteAll] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (data === null) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Entreno" />
        <Text style={{ padding: 24 }}>Este entreno ya no existe.</Text>
      </View>
    );
  }

  const w = data?.workout;
  const volume = (data?.sets ?? []).reduce((acc, s) => acc + s.weight * s.reps, 0);

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={data?.routine?.name ?? 'Entreno libre'}
        actions={[{ icon: 'note-edit-outline', label: 'Editar nota', onPress: () => setNote(w?.note ?? '') }]}
        menu={[{ title: 'Eliminar entreno', leadingIcon: 'delete-outline', onPress: () => setDeleteAll(true) }]}
      />
      <Sheet handle={false} style={{ marginTop: 4 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {w && (
            <View style={[styles.summary, { backgroundColor: theme.colors.app.circle }]}>
              <Text variant="titleMedium">
                {formatDate(w.startedAt)} · {formatTime(w.startedAt)}
              </Text>
              <Text style={{ color: theme.colors.app.muted }}>
                {w.endedAt ? formatDuration(w.endedAt - w.startedAt) : '—'} · {data?.sets.length ?? 0} series ·{' '}
                {formatVolume(volume, units)}
              </Text>
              {!!w.note && <Text style={{ marginTop: 6, fontStyle: 'italic' }}>“{w.note}”</Text>}
            </View>
          )}

          {data?.groups.map((g) => (
            <View key={g.exerciseId} style={styles.group}>
              <View style={styles.groupHeader}>
                <ExerciseImage exerciseId={g.exerciseId} imageUri={g.exercise?.imageUri} size={44} />
                <Text style={styles.groupTitle} numberOfLines={2}>
                  {g.exercise?.name ?? g.exerciseId}
                </Text>
              </View>
              {g.sets.map((s, i) => (
                <TouchableRipple
                  key={s.id}
                  onPress={() =>
                    setEditing({
                      set: s,
                      weight: Math.round(toDisplayWeight(s.weight, units) * 100) / 100,
                      reps: s.reps,
                    })
                  }
                  style={styles.setRow}
                  accessibilityLabel={`Editar serie ${i + 1}`}
                >
                  <>
                    <Text style={[styles.setNum, { color: theme.colors.app.muted }]}>{i + 1}</Text>
                    <Text style={styles.setText}>
                      {formatNumber(toDisplayWeight(s.weight, units))} {units} × {s.reps}
                    </Text>
                    <IconButton
                      icon="delete-outline"
                      size={22}
                      iconColor={theme.colors.app.faded}
                      onPress={() => setToDelete(s)}
                      accessibilityLabel={`Borrar serie ${i + 1}`}
                    />
                  </>
                </TouchableRipple>
              ))}
            </View>
          ))}
        </ScrollView>
      </Sheet>

      <Portal>
        <Dialog
          visible={!!editing}
          onDismiss={() => setEditing(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Editar serie</Dialog.Title>
          {editing && (
            <Dialog.Content style={{ gap: 4 }}>
              <Stepper
                label="Peso"
                unit={units}
                decimals
                step={increment}
                value={editing.weight}
                onChange={(v) => setEditing({ ...editing, weight: v ?? 0 })}
              />
              <Stepper
                label="Reps"
                step={1}
                max={500}
                value={editing.reps}
                onChange={(v) => setEditing({ ...editing, reps: v ?? 0 })}
              />
            </Dialog.Content>
          )}
          <Dialog.Actions>
            <Button onPress={() => setEditing(null)}>Cancelar</Button>
            <Button
              onPress={async () => {
                if (!editing) return;
                const e = editing;
                setEditing(null);
                await updateSet(e.set.id, fromDisplayWeight(e.weight, units), e.reps);
              }}
            >
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!toDelete} onDismiss={() => setToDelete(null)}>
          <Dialog.Title>¿Borrar serie?</Dialog.Title>
          <Dialog.Actions>
            <Button onPress={() => setToDelete(null)}>Cancelar</Button>
            <Button
              textColor={theme.colors.error}
              onPress={async () => {
                const s = toDelete;
                setToDelete(null);
                if (s) await deleteSet(s.id);
              }}
            >
              Borrar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={deleteAll} onDismiss={() => setDeleteAll(false)}>
          <Dialog.Title>¿Eliminar entreno?</Dialog.Title>
          <Dialog.Content>
            <Text>Se borrarán todas sus series. Esta acción no se puede deshacer.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteAll(false)}>Cancelar</Button>
            <Button
              textColor={theme.colors.error}
              onPress={async () => {
                setDeleteAll(false);
                await deleteWorkout(workoutId);
                router.back();
              }}
            >
              Eliminar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={note != null}
          onDismiss={() => setNote(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Nota</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              multiline
              value={note ?? ''}
              onChangeText={setNote}
              style={{ backgroundColor: theme.colors.app.sheet }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setNote(null)}>Cancelar</Button>
            <Button
              onPress={async () => {
                const n = (note ?? '').trim();
                setNote(null);
                await updateWorkout(workoutId, { note: n });
              }}
            >
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { borderRadius: 20, padding: 16, gap: 2 },
  group: { marginTop: 20 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  groupTitle: { flex: 1, fontSize: 18, fontWeight: '500' },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 56, borderRadius: 12 },
  setNum: { width: 28, fontSize: 16 },
  setText: { flex: 1, fontSize: 17, fontVariant: ['tabular-nums'] },
});
