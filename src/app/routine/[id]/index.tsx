import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {
  Button,
  Dialog,
  FAB,
  Icon,
  IconButton,
  List,
  Portal,
  Snackbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';

import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { Stepper } from '@/components/Stepper';
import { DragHandle, EmptyState, Sheet } from '@/components/ui';
import { MUSCLE_GROUP_COLOR } from '@/data/domain';
import {
  addExercisesToRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  getRoutineExercises,
  removeRoutineExercise,
  reorderRoutineExercises,
  updateRoutineExercise,
} from '@/db/repos/routines';
import type { RoutineExerciseDetail } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { exportRoutine, routineToText } from '@/lib/routineShare';
import { useSettings } from '@/store/settings';
import { useWorkoutSession } from '@/store/workout';
import { useAppTheme } from '@/theme';
import { estimateRoutineMinutes, formatWeight, fromDisplayWeight, relativeDays, toDisplayWeight } from '@/utils/format';

type Editing = { item: RoutineExerciseDetail; sets: number; weight: number | null; reps: number; rest: number };

/** 3-rutina.jpeg */
export default function RoutineScreen() {
  const theme = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const units = useSettings((s) => s.units);
  const increment = useSettings((s) => s.weightIncrement);
  const session = useWorkoutSession();

  const { data: routine } = useQuery(() => getRoutine(routineId), [routineId]);
  const { data: exercises } = useQuery(() => getRoutineExercises(routineId), [routineId]);
  const [items, setItems] = useState<RoutineExerciseDetail[]>([]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [restAllDialog, setRestAllDialog] = useState<number | null>(null);
  const [shareDialog, setShareDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [conflictDialog, setConflictDialog] = useState(false);
  const [undo, setUndo] = useState<{ item: RoutineExerciseDetail; order: number[] } | null>(null);

  const [synced, setSynced] = useState(exercises);
  if (exercises !== synced) {
    setSynced(exercises);
    if (exercises) setItems(exercises);
  }

  const minutes = estimateRoutineMinutes(items);
  const isActiveHere = session.workoutId != null && session.routineId === routineId;

  const start = async () => {
    if (session.workoutId && !isActiveHere) {
      setConflictDialog(true);
      return;
    }
    if (!isActiveHere) await session.start(routineId);
    router.push('/workout');
  };

  const share = async (kind: 'text' | 'json') => {
    setShareDialog(false);
    const data = await exportRoutine(routineId);
    if (!data) return;
    const message = kind === 'json' ? JSON.stringify(data, null, 2) : routineToText(data, units);
    await Share.share({ message, title: data.name });
  };

  const remove = async (item: RoutineExerciseDetail) => {
    const order = items.map((i) => i.id);
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    await removeRoutineExercise(item.id);
    setUndo({ item, order });
  };

  const undoRemove = async () => {
    if (!undo) return;
    const { item } = undo;
    setUndo(null);
    await addExercisesToRoutine(routineId, [item.exerciseId], {
      targetSets: item.targetSets,
      targetReps: item.targetReps,
      targetWeight: item.targetWeight,
      restSeconds: item.restSeconds,
    });
    const fresh = await getRoutineExercises(routineId);
    const added = fresh.find((f) => !undo.order.includes(f.id));
    if (added) {
      const order = undo.order.map((oid) => (oid === item.id ? added.id : oid));
      await reorderRoutineExercises(order);
    }
  };

  const saveEditing = async () => {
    if (!editing) return;
    const patch = {
      targetSets: editing.sets,
      targetReps: editing.reps,
      targetWeight: editing.weight == null ? null : fromDisplayWeight(editing.weight, units),
      restSeconds: editing.rest,
    };
    const id = editing.item.id;
    setEditing(null);
    // Actualización optimista: la lista refleja el cambio sin esperar a la recarga.
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    await updateRoutineExercise(id, patch);
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<RoutineExerciseDetail>) => {
    const weight = item.targetWeight == null ? '–' : formatWeight(item.targetWeight, units);
    return (
      <ScaleDecorator activeScale={1.02}>
        <ReanimatedSwipeable
          friction={1.6}
          rightThreshold={96}
          overshootRight={false}
          renderRightActions={() => (
            <View style={[styles.swipeAction, { backgroundColor: theme.colors.error }]}>
              <Icon source="delete-outline" size={28} color="#fff" />
              <Text style={{ color: '#fff', marginTop: 2 }}>Eliminar</Text>
            </View>
          )}
          onSwipeableOpen={() => remove(item)}
        >
          <TouchableRipple
            onPress={() =>
              setEditing({
                item,
                sets: item.targetSets,
                reps: item.targetReps,
                rest: item.restSeconds,
                weight:
                  item.targetWeight == null ? null : Math.round(toDisplayWeight(item.targetWeight, units) * 100) / 100,
              })
            }
            onLongPress={drag}
            delayLongPress={300}
            style={[styles.row, { backgroundColor: isActive ? theme.colors.app.circle : theme.colors.app.sheet }]}
          >
            <>
              <DragHandle onPressIn={drag} />
              <ExerciseImage exerciseId={item.exerciseId} imageUri={item.exercise.imageUri} size={58} />
              <View style={styles.rowText}>
                <Text style={styles.exerciseName} numberOfLines={2}>
                  <Text style={{ color: MUSCLE_GROUP_COLOR[item.exercise.muscleGroup], fontWeight: '900' }}>
                    {'› '}
                  </Text>
                  {item.exercise.name}
                </Text>
                <Text style={[styles.targets, { color: theme.colors.app.muted }]} numberOfLines={1}>
                  Series {item.targetSets} Peso {weight} Reps {item.targetReps}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.lastDone, { color: theme.colors.app.muted }]}>
                  {relativeDays(item.lastDoneAt)}
                </Text>
                <IconButton
                  icon="swap-horizontal"
                  size={24}
                  iconColor={theme.colors.app.dragHandle}
                  style={styles.swap}
                  onPress={() =>
                    router.push({
                      pathname: '/exercise-list',
                      params: {
                        mode: 'group',
                        group: item.exercise.muscleGroup,
                        routineId: String(routineId),
                        replace: String(item.id),
                      },
                    })
                  }
                  accessibilityLabel="Sustituir por otro ejercicio del mismo grupo"
                />
              </View>
            </>
          </TouchableRipple>
        </ReanimatedSwipeable>
      </ScaleDecorator>
    );
  };

  return (
    <View style={styles.flex}>
      <Header
        title={routine?.name ?? ''}
        actions={[
          {
            icon: 'calendar-blank-outline',
            label: 'Historial de la rutina',
            onPress: () => router.push({ pathname: '/routine/[id]/history', params: { id } }),
          },
          { icon: 'share-variant-outline', label: 'Compartir', onPress: () => setShareDialog(true) },
        ]}
        menu={[
          {
            title: 'Editar',
            leadingIcon: 'pencil-outline',
            onPress: () => router.push({ pathname: '/routine-editor', params: { id } }),
          },
          {
            title: 'Duplicar',
            leadingIcon: 'content-copy',
            onPress: async () => {
              const newId = await duplicateRoutine(routineId);
              if (newId) router.replace({ pathname: '/routine/[id]', params: { id: String(newId) } });
            },
          },
          { title: 'Eliminar', leadingIcon: 'delete-outline', onPress: () => setDeleteDialog(true) },
        ]}
      />

      {/* Tarjeta verde "Iniciar entrenamiento" */}
      <View style={[styles.startCard, { backgroundColor: theme.colors.app.startContainer }]}>
        <Pressable
          onPress={start}
          style={({ pressed }) => [
            styles.startButton,
            { backgroundColor: theme.colors.app.start, opacity: pressed ? 0.8 : 1 },
          ]}
          accessibilityLabel={isActiveHere ? 'Continuar entrenamiento' : 'Iniciar entrenamiento'}
          accessibilityRole="button"
        >
          <Icon source="play" size={34} color="#FFFFFF" />
        </Pressable>
        <Pressable style={styles.flex} onPress={start}>
          <Text
            style={[styles.startTitle, { color: theme.colors.app.onStartContainer }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {isActiveHere ? 'Continuar entrenamiento' : 'Iniciar entrenamiento'}
          </Text>
          <Text style={[styles.startSubtitle, { color: theme.colors.app.onStartContainer }]}>{minutes} min</Text>
        </Pressable>
        <IconButton
          icon="tune-variant"
          size={30}
          iconColor={theme.colors.app.onStartContainer}
          onPress={() => setRestAllDialog(items[0]?.restSeconds ?? useSettings.getState().defaultRest)}
          accessibilityLabel="Ajustar descanso"
          disabled={items.length === 0}
        />
      </View>

      <Sheet style={{ marginTop: 14 }}>
        {exercises && items.length === 0 ? (
          <EmptyState icon="dumbbell" title="Rutina vacía" subtitle="Pulsa + para añadir ejercicios." />
        ) : (
          <DraggableFlatList
            data={items}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            onDragEnd={({ data }) => {
              setItems(data);
              reorderRoutineExercises(data.map((r) => r.id)).catch(console.warn);
            }}
            activationDistance={12}
            containerStyle={styles.flex}
            contentContainerStyle={{ paddingBottom: 110 }}
          />
        )}
      </Sheet>

      <FAB
        icon="plus"
        onPress={() => router.push({ pathname: '/add-exercises/[routineId]', params: { routineId: id } })}
        style={[styles.fab, { backgroundColor: theme.colors.app.tonal }]}
        color={theme.colors.app.onTonal}
        customSize={64}
        accessibilityLabel="Añadir ejercicios"
      />

      <Portal>
        {/* Editar objetivos */}
        <Dialog
          visible={!!editing}
          onDismiss={() => setEditing(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title numberOfLines={2}>{editing?.item.exercise.name}</Dialog.Title>
          {editing && (
            <Dialog.Content style={{ gap: 4 }}>
              <Stepper
                label="Series"
                value={editing.sets}
                step={1}
                min={1}
                max={20}
                onChange={(v) => setEditing({ ...editing, sets: v ?? 1 })}
              />
              <Stepper
                label="Peso"
                unit={units}
                value={editing.weight}
                step={increment}
                decimals
                allowEmpty
                max={1000}
                onChange={(v) => setEditing({ ...editing, weight: v })}
              />
              <Stepper
                label="Reps"
                value={editing.reps}
                step={1}
                min={1}
                max={100}
                onChange={(v) => setEditing({ ...editing, reps: v ?? 1 })}
              />
              <Stepper
                label="Descanso"
                unit="s"
                value={editing.rest}
                step={15}
                max={900}
                onChange={(v) => setEditing({ ...editing, rest: v ?? 0 })}
              />
            </Dialog.Content>
          )}
          <Dialog.Actions>
            <Button
              onPress={() => {
                const ex = editing?.item.exerciseId;
                setEditing(null);
                if (ex) router.navigate({ pathname: '/stats', params: { exerciseId: ex } });
              }}
            >
              Progreso
            </Button>
            <View style={styles.flex} />
            <Button onPress={() => setEditing(null)}>Cancelar</Button>
            <Button onPress={saveEditing}>Guardar</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Descanso para todos */}
        <Dialog
          visible={restAllDialog != null}
          onDismiss={() => setRestAllDialog(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Descanso entre series</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={{ marginBottom: 8, color: theme.colors.app.muted }}>
              Se aplicará a todos los ejercicios de la rutina.
            </Text>
            <Stepper
              label="Descanso"
              unit="s"
              value={restAllDialog}
              step={15}
              max={900}
              onChange={(v) => setRestAllDialog(v ?? 0)}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRestAllDialog(null)}>Cancelar</Button>
            <Button
              onPress={async () => {
                const rest = restAllDialog ?? 0;
                setRestAllDialog(null);
                for (const it of items) await updateRoutineExercise(it.id, { restSeconds: rest });
              }}
            >
              Aplicar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={shareDialog}
          onDismiss={() => setShareDialog(false)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Compartir rutina</Dialog.Title>
          <Dialog.Content>
            <List.Item
              title="Como texto"
              left={(p) => <List.Icon {...p} icon="text" />}
              onPress={() => share('text')}
            />
            <List.Item
              title="Como JSON"
              description="Se puede pegar al crear una rutina"
              left={(p) => <List.Icon {...p} icon="code-json" />}
              onPress={() => share('json')}
            />
          </Dialog.Content>
        </Dialog>

        <Dialog visible={deleteDialog} onDismiss={() => setDeleteDialog(false)}>
          <Dialog.Title>¿Eliminar rutina?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Se eliminará «{routine?.name}». Los entrenos ya registrados se conservan en el historial.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteDialog(false)}>Cancelar</Button>
            <Button
              textColor={theme.colors.error}
              onPress={async () => {
                setDeleteDialog(false);
                await deleteRoutine(routineId);
                router.back();
              }}
            >
              Eliminar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={conflictDialog} onDismiss={() => setConflictDialog(false)}>
          <Dialog.Title>Hay un entreno en curso</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              «{session.routineName}» sigue abierto. Termínalo o descártalo antes de empezar otro.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConflictDialog(false)}>Cancelar</Button>
            <Button
              onPress={() => {
                setConflictDialog(false);
                router.push('/workout');
              }}
            >
              Ir al entreno
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={!!undo}
        onDismiss={() => setUndo(null)}
        duration={5000}
        action={{ label: 'Deshacer', onPress: undoRemove }}
        style={{ marginBottom: 90 }}
      >
        Ejercicio eliminado
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  startCard: {
    marginHorizontal: 14,
    marginTop: 4,
    borderRadius: 28,
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 24,
    paddingRight: 12,
    paddingVertical: 12,
    gap: 12,
  },
  startButton: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  startTitle: { fontSize: 21, fontWeight: '700' },
  startSubtitle: { fontSize: 17, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
    paddingRight: 4,
    minHeight: 82,
    paddingVertical: 6,
  },
  rowText: { flex: 1, marginLeft: 10 },
  exerciseName: { fontSize: 18, lineHeight: 23 },
  targets: { fontSize: 15, marginTop: 2 },
  rowRight: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'center', minWidth: 62 },
  lastDone: { fontSize: 15, marginRight: 8 },
  swap: { margin: 0, marginTop: 2 },
  swipeAction: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 24, minWidth: 120 },
  fab: { position: 'absolute', right: 16, bottom: 24, borderRadius: 18 },
});
