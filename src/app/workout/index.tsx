import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { Button, Dialog, FAB, Icon, Menu, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { Stepper } from '@/components/Stepper';
import { EmptyState, Sheet } from '@/components/ui';
import { getExerciseHistory, getWorkoutSets, updateSet, type SessionSets } from '@/db/repos/workouts';
import type { Units, WorkoutSet } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useWorkoutSession, type SessionItem } from '@/store/workout';
import { useAppTheme } from '@/theme';
import { formatClock, formatNumber, fromDisplayWeight, shortDaysAgo, toDisplayWeight } from '@/utils/format';

const KEEP_AWAKE_TAG = 'workout-session';

function useNow(intervalMs: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** 6-entrenamiento.jpeg */
export default function WorkoutScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const units = useSettings((s) => s.units);
  const increment = useSettings((s) => s.weightIncrement);
  const s = useWorkoutSession();
  const item: SessionItem | undefined = s.items[s.index];
  const draft = item ? s.drafts[item.exerciseId] : undefined;

  const pager = useRef<PagerView>(null);
  const pagerPage = useRef(s.index);
  const now = useNow(1000);

  const [setMenu, setSetMenu] = useState(false);
  const [exerciseMenu, setExerciseMenu] = useState(false);
  const [weightMenu, setWeightMenu] = useState(false);
  const [noteDialog, setNoteDialog] = useState<string | null>(null);
  const [restDialog, setRestDialog] = useState<number | null>(null);
  const [finishDialog, setFinishDialog] = useState<'confirm' | 'done' | null>(null);
  const [discardDialog, setDiscardDialog] = useState(false);
  const [snack, setSnack] = useState('');
  const [busy, setBusy] = useState(false);

  const itemKey = s.items.map((i) => i.exerciseId).join(',');
  const { data: todaySets, reload: reloadToday } = useQuery(
    () => (s.workoutId ? getWorkoutSets(s.workoutId) : Promise.resolve([] as WorkoutSet[])),
    [s.workoutId],
  );
  const { data: history } = useQuery(async () => {
    const map: Record<string, SessionSets[]> = {};
    for (const it of s.items) map[it.exerciseId] = await getExerciseHistory(it.exerciseId, s.workoutId, 4);
    return map;
  }, [s.workoutId, itemKey]);

  // Recoge ejercicios añadidos u objetivos editados mientras la sesión estaba abierta.
  useFocusEffect(
    useCallback(() => {
      useWorkoutSession.getState().refreshItems();
    }, []),
  );

  useEffect(() => {
    if (!s.keepAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [s.keepAwake]);

  // Sincroniza el carrusel cuando el índice cambia desde fuera (selector o avance automático).
  useEffect(() => {
    if (pagerPage.current !== s.index) {
      pagerPage.current = s.index;
      pager.current?.setPage(s.index);
    }
  }, [s.index]);

  // Fin del descanso con la app en primer plano: vibración (la notificación cubre el segundo plano).
  const restLeft = s.restEndsAt ? Math.min(s.restSeconds, Math.ceil((s.restEndsAt - now) / 1000)) : null;
  useEffect(() => {
    if (restLeft != null && restLeft <= 0) {
      Vibration.vibrate([0, 400, 200, 400]);
      useWorkoutSession.setState({
        restEndsAt: null,
        restNotificationId: null,
      });
    }
  }, [restLeft]);

  if (!s.workoutId || !item || !draft) {
    return (
      <View style={styles.flex}>
        <Header title="Entreno" />
        <EmptyState
          icon="dumbbell"
          title="No hay ningún entreno en curso"
          subtitle="Abre una rutina y pulsa «Iniciar entrenamiento»."
        />
      </View>
    );
  }

  const setsForItem = (todaySets ?? []).filter((x) => x.exerciseId === item.exerciseId);
  const setOptions = Math.max(item.targetSets, setsForItem.length + 1);
  const existing = setsForItem.find((x) => x.setNumber === draft.setNumber);
  const elapsedMin = Math.max(0, Math.floor((now - s.startedAt) / 60000));
  const lastSession = history?.[item.exerciseId]?.[0];

  const setWeightDisplay = (v: number | null) =>
    s.setDraft(item.exerciseId, {
      weight: v == null ? 0 : fromDisplayWeight(v, units),
    });

  const log = async () => {
    if (busy) return;
    setBusy(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (existing) {
        await updateSet(existing.id, draft.weight, draft.reps);
        s.setDraft(item.exerciseId, { setNumber: setsForItem.length + 1 });
        setSnack(`Serie ${existing.setNumber} actualizada`);
        reloadToday();
        return;
      }
      const result = await s.logSet();
      reloadToday();
      if (result.finishedAll) setFinishDialog('done');
      else if (result.finishedExercise) setSnack('Ejercicio completado · siguiente');
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setFinishDialog(null);
    const id = await s.finish();
    if (id)
      router.replace({
        pathname: '/workout/summary',
        params: { id: String(id) },
      });
    else router.back();
  };

  const discard = async () => {
    setDiscardDialog(false);
    await s.discard();
    router.back();
  };

  return (
    <View style={styles.flex}>
      <Header
        title={s.routineName}
        leftIcon="clipboard-arrow-left-outline"
        leftLabel="Volver (el entreno sigue en curso)"
        actions={[
          {
            icon: 'chart-line',
            label: 'Progreso del ejercicio',
            onPress: () =>
              router.navigate({
                pathname: '/stats',
                params: { exerciseId: item.exerciseId },
              }),
          },
          {
            icon: 'pencil-outline',
            label: 'Editar rutina',
            onPress: () =>
              s.routineId &&
              router.push({
                pathname: '/routine/[id]',
                params: { id: String(s.routineId) },
              }),
          },
        ]}
        menu={[
          {
            title: 'Finalizar entreno',
            leadingIcon: 'flag-checkered',
            onPress: () => setFinishDialog('confirm'),
          },
          {
            title: 'Añadir ejercicio',
            leadingIcon: 'plus',
            disabled: !s.routineId,
            onPress: () =>
              s.routineId &&
              router.push({
                pathname: '/add-exercises/[routineId]',
                params: { routineId: String(s.routineId) },
              }),
          },
          {
            title: 'Descartar entreno',
            leadingIcon: 'delete-outline',
            onPress: () => setDiscardDialog(true),
          },
        ]}
      />

      <Sheet style={{ marginTop: 4 }}>
        {/* Controles: pantalla encendida · descanso · tiempo · nota */}
        <View style={styles.controls}>
          <Pressable
            onPress={() => {
              s.toggleKeepAwake();
              setSnack(s.keepAwake ? 'La pantalla podrá apagarse' : 'Pantalla siempre encendida');
            }}
            hitSlop={12}
            accessibilityLabel="Mantener la pantalla encendida"
            accessibilityState={{ selected: s.keepAwake }}
          >
            <Icon
              source={s.keepAwake ? 'brightness-6' : 'brightness-auto'}
              size={30}
              color={s.keepAwake ? theme.colors.onSurfaceVariant : theme.colors.app.faded}
            />
          </Pressable>
          <Pressable
            style={styles.control}
            onPress={() => setRestDialog(s.restSeconds)}
            hitSlop={12}
            accessibilityLabel="Temporizador de descanso"
          >
            <Icon
              source="timer-sand"
              size={28}
              color={restLeft != null ? theme.colors.app.record : theme.colors.onSurfaceVariant}
            />
            <Text
              style={[
                styles.controlText,
                restLeft != null && {
                  color: theme.colors.app.record,
                  fontWeight: '600',
                },
              ]}
            >
              {restLeft != null ? formatClock(Math.max(0, restLeft)) : `${s.restSeconds} s`}
            </Text>
          </Pressable>
          <View style={styles.control} accessibilityLabel={`Tiempo transcurrido ${elapsedMin} minutos`}>
            <Icon source="timer-outline" size={28} color={theme.colors.onSurfaceVariant} />
            <Text style={styles.controlText}>{elapsedMin} min</Text>
          </View>
          <Pressable onPress={() => setNoteDialog(s.note)} hitSlop={12} accessibilityLabel="Nota del entreno">
            <Icon
              source={s.note ? 'message-text' : 'message-text-outline'}
              size={30}
              color={s.note ? theme.colors.primary : theme.colors.onSurfaceVariant}
            />
          </Pressable>
        </View>

        {/* Carrusel: un ejercicio por página */}
        <PagerView
          ref={pager}
          style={styles.pager}
          initialPage={s.index}
          onPageSelected={(e) => {
            const pos = e.nativeEvent.position;
            pagerPage.current = pos;
            if (pos !== useWorkoutSession.getState().index) s.setIndex(pos);
          }}
        >
          {s.items.map((it) => (
            <View key={it.exerciseId} collapsable={false} style={styles.page}>
              <ExercisePage
                item={it}
                today={(todaySets ?? []).filter((x) => x.exerciseId === it.exerciseId)}
                history={history?.[it.exerciseId] ?? []}
                units={units}
                now={now}
              />
            </View>
          ))}
        </PagerView>
        <View style={styles.dots}>
          {s.items.map((it, i) => (
            <View
              key={it.exerciseId}
              style={[
                styles.dot,
                {
                  backgroundColor: i === s.index ? theme.colors.primary : theme.colors.app.handle,
                },
              ]}
            />
          ))}
        </View>
        <View style={[styles.divider, { backgroundColor: theme.colors.app.background }]} />

        {/* Serie y ejercicio */}
        <View style={styles.form}>
          <View style={styles.setRow}>
            <Menu
              visible={setMenu}
              onDismiss={() => setSetMenu(false)}
              anchor={
                <Pressable style={styles.dropdown} onPress={() => setSetMenu(true)} accessibilityLabel="Elegir serie">
                  <Text style={styles.fieldLabel}>Serie</Text>
                  <Icon source="menu-down" size={26} color={theme.colors.onSurfaceVariant} />
                </Pressable>
              }
            >
              {Array.from({ length: setOptions }, (_, i) => i + 1).map((n) => {
                const done = setsForItem.find((x) => x.setNumber === n);
                return (
                  <Menu.Item
                    key={n}
                    title={
                      done
                        ? `Serie ${n} · ${formatNumber(toDisplayWeight(done.weight, units))} × ${done.reps}`
                        : `Serie ${n}`
                    }
                    leadingIcon={done ? 'check' : undefined}
                    onPress={() => {
                      setSetMenu(false);
                      s.setDraft(
                        item.exerciseId,
                        done
                          ? {
                              setNumber: n,
                              weight: done.weight,
                              reps: done.reps,
                            }
                          : { setNumber: n },
                      );
                    }}
                  />
                );
              })}
            </Menu>
            <Text style={styles.setNumber}>{draft.setNumber}</Text>
            <Text style={[styles.setTotal, { color: theme.colors.onSurfaceVariant }]}>/{item.targetSets}</Text>
            <View style={{ flex: 1 }}>
              <Menu
                visible={exerciseMenu}
                onDismiss={() => setExerciseMenu(false)}
                style={{ maxWidth: 360 }}
                anchor={
                  <Pressable
                    style={styles.exercisePicker}
                    onPress={() => setExerciseMenu(true)}
                    accessibilityLabel="Cambiar de ejercicio"
                  >
                    <Text style={styles.exerciseName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Icon source="menu-down" size={28} color={theme.colors.onSurfaceVariant} />
                  </Pressable>
                }
              >
                <ScrollView style={{ maxHeight: 420 }}>
                  {s.items.map((it, i) => {
                    const done = (todaySets ?? []).filter((x) => x.exerciseId === it.exerciseId).length;
                    return (
                      <Menu.Item
                        key={it.exerciseId}
                        title={`${it.name} (${done}/${it.targetSets})`}
                        leadingIcon={done >= it.targetSets ? 'check' : i === s.index ? 'chevron-right' : undefined}
                        onPress={() => {
                          setExerciseMenu(false);
                          s.setIndex(i);
                        }}
                      />
                    );
                  })}
                </ScrollView>
              </Menu>
            </View>
          </View>

          <Stepper
            large
            decimals
            label="Peso"
            unit={units}
            step={increment}
            value={Math.round(toDisplayWeight(draft.weight, units) * 100) / 100}
            onChange={setWeightDisplay}
            labelAccessory={
              <Menu
                visible={weightMenu}
                onDismiss={() => setWeightMenu(false)}
                anchor={
                  <Pressable onPress={() => setWeightMenu(true)} hitSlop={10} accessibilityLabel="Opciones de peso">
                    <Icon source="menu-down" size={26} color={theme.colors.onSurfaceVariant} />
                  </Pressable>
                }
              >
                <Menu.Item
                  title={`Peso objetivo (${item.targetWeight == null ? '–' : formatNumber(toDisplayWeight(item.targetWeight, units))})`}
                  disabled={item.targetWeight == null}
                  onPress={() => {
                    setWeightMenu(false);
                    if (item.targetWeight != null)
                      s.setDraft(item.exerciseId, {
                        weight: item.targetWeight,
                      });
                  }}
                />
                <Menu.Item
                  title={
                    lastSession
                      ? `Última sesión (${formatNumber(toDisplayWeight(lastSession.sets[0]?.weight ?? 0, units))} × ${lastSession.sets[0]?.reps ?? 0})`
                      : 'Última sesión (–)'
                  }
                  disabled={!lastSession}
                  onPress={() => {
                    setWeightMenu(false);
                    const first = lastSession?.sets[0];
                    if (first)
                      s.setDraft(item.exerciseId, {
                        weight: first.weight,
                        reps: first.reps,
                      });
                  }}
                />
                <Menu.Item
                  title="Peso corporal (0)"
                  onPress={() => {
                    setWeightMenu(false);
                    s.setDraft(item.exerciseId, { weight: 0 });
                  }}
                />
              </Menu>
            }
          />
          <Stepper
            large
            label="Reps"
            unit="x"
            step={1}
            min={0}
            max={500}
            value={draft.reps}
            onChange={(v) => s.setDraft(item.exerciseId, { reps: v ?? 0 })}
          />
          {existing && (
            <Text style={[styles.editing, { color: theme.colors.app.muted }]}>
              Editando la serie {existing.setNumber} ya registrada
            </Text>
          )}
        </View>
      </Sheet>

      <FAB
        icon="check"
        onPress={log}
        loading={busy}
        accessibilityLabel={existing ? 'Actualizar serie' : 'Registrar serie'}
        color="#FFFFFF"
        customSize={76}
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.app.record,
            bottom: insets.bottom + 28,
          },
        ]}
      />

      <Snackbar
        visible={!!snack}
        onDismiss={() => setSnack('')}
        duration={2000}
        style={{ marginBottom: insets.bottom + 120 }}
      >
        {snack}
      </Snackbar>

      <Portal>
        <Dialog
          visible={restDialog != null}
          onDismiss={() => setRestDialog(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Descanso</Dialog.Title>
          <Dialog.Content>
            {restLeft != null && (
              <Text
                variant="displaySmall"
                style={{
                  textAlign: 'center',
                  marginBottom: 12,
                  color: theme.colors.app.record,
                }}
              >
                {formatClock(Math.max(0, restLeft))}
              </Text>
            )}
            <Stepper
              label="Duración"
              unit="s"
              step={15}
              max={900}
              value={restDialog}
              onChange={(v) => setRestDialog(v ?? 0)}
            />
          </Dialog.Content>
          <Dialog.Actions>
            {restLeft != null ? (
              <Button
                onPress={() => {
                  s.stopRest();
                  setRestDialog(null);
                }}
              >
                Detener
              </Button>
            ) : (
              <Button
                onPress={() => {
                  s.startRest(restDialog ?? s.restSeconds);
                  setRestDialog(null);
                }}
              >
                Iniciar ahora
              </Button>
            )}
            <Button
              onPress={() => {
                if (restDialog != null) s.setRestSeconds(restDialog);
                setRestDialog(null);
              }}
            >
              Aceptar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={noteDialog != null}
          onDismiss={() => setNoteDialog(null)}
          style={{ backgroundColor: theme.colors.app.sheet }}
        >
          <Dialog.Title>Nota del entreno</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              multiline
              numberOfLines={4}
              value={noteDialog ?? ''}
              onChangeText={setNoteDialog}
              placeholder="Sensaciones, molestias, ajustes…"
              style={{ backgroundColor: theme.colors.app.sheet }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setNoteDialog(null)}>Cancelar</Button>
            <Button
              onPress={() => {
                s.setNote((noteDialog ?? '').trim());
                setNoteDialog(null);
              }}
            >
              Guardar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={finishDialog != null} onDismiss={() => setFinishDialog(null)}>
          <Dialog.Title>{finishDialog === 'done' ? '¡Rutina completada!' : '¿Finalizar entreno?'}</Dialog.Title>
          <Dialog.Content>
            <Text>
              {(todaySets ?? []).length === 0
                ? 'No has registrado ninguna serie: el entreno no se guardará.'
                : `${(todaySets ?? []).length} series registradas en ${elapsedMin} min.`}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setFinishDialog(null)}>Seguir</Button>
            <Button onPress={finish}>Finalizar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={discardDialog} onDismiss={() => setDiscardDialog(false)}>
          <Dialog.Title>¿Descartar entreno?</Dialog.Title>
          <Dialog.Content>
            <Text>Se borrarán todas las series registradas en esta sesión.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDiscardDialog(false)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={discard}>
              Descartar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

type Row = {
  key: string;
  label: string;
  set: number;
  weight: string;
  reps: string;
  faded?: boolean;
  bold?: boolean;
};

/** Imagen + tabla Serie/Peso/Reps con objetivo («Obj.»), hoy («H») e historial («-7D»…). */
function ExercisePage({
  item,
  today,
  history,
  units,
  now,
}: {
  item: SessionItem;
  today: WorkoutSet[];
  history: SessionSets[];
  units: Units;
  now: number;
}) {
  const theme = useAppTheme();
  const w = (kg: number | null) => (kg == null ? '–' : formatNumber(toDisplayWeight(kg, units)));
  const rows: Row[] = [];
  for (let i = 1; i <= item.targetSets; i++) {
    rows.push({
      key: `o${i}`,
      label: i === 1 ? 'Obj.' : '',
      set: i,
      weight: w(item.targetWeight),
      reps: String(item.targetReps),
      faded: true,
    });
  }
  today.forEach((x, i) =>
    rows.push({
      key: `h${x.id}`,
      label: i === 0 ? 'H' : '',
      set: x.setNumber,
      weight: w(x.weight),
      reps: String(x.reps),
      bold: true,
    }),
  );
  history.forEach((session) =>
    session.sets.forEach((x, i) =>
      rows.push({
        key: `p${x.id}`,
        label: i === 0 ? shortDaysAgo(session.startedAt, now) : '',
        set: x.setNumber,
        weight: w(x.weight),
        reps: String(x.reps),
      }),
    ),
  );

  return (
    <View style={styles.pageInner}>
      <View style={styles.pageImage}>
        <ExerciseImage exerciseId={item.exerciseId} imageUri={item.imageUri} size={150} round={false} />
      </View>
      <ScrollView style={styles.table} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        <View style={styles.tableRow}>
          <View style={styles.cLabel} />
          <Text style={[styles.cSet, styles.th]}>Serie</Text>
          <Text style={[styles.cWeight, styles.th]}>Peso</Text>
          <Text style={[styles.cReps, styles.th]}>Reps</Text>
        </View>
        {rows.map((r) => {
          const color = r.faded ? theme.colors.app.faded : theme.colors.onSurface;
          return (
            <View key={r.key} style={styles.tableRow}>
              <Text style={[styles.cLabel, styles.td, { color: theme.colors.onSurfaceVariant }]} numberOfLines={1}>
                {r.label}
              </Text>
              <Text style={[styles.cSet, styles.td, { color }]}>{r.set}</Text>
              <Text style={[styles.cWeight, styles.td, { color }, r.bold && styles.bold]}>{r.weight}</Text>
              <Text style={[styles.cReps, styles.td, { color }, r.bold && styles.bold]}>{r.reps}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
  },
  control: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  controlText: { fontSize: 19 },
  pager: { height: 232 },
  page: { flex: 1 },
  pageInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  pageImage: { width: 160, alignItems: 'center' },
  table: { flex: 1, alignSelf: 'stretch' },
  tableRow: { flexDirection: 'row', alignItems: 'center', height: 28 },
  th: { fontSize: 17 },
  td: { fontSize: 17, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '600' },
  cLabel: { flex: 1, textAlign: 'right', paddingRight: 8 },
  cSet: { width: 48, textAlign: 'center' },
  cWeight: { width: 62, textAlign: 'right' },
  cReps: { width: 54, textAlign: 'right', paddingRight: 4 },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    flexWrap: 'wrap',
    paddingHorizontal: 24,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  divider: { height: 2 },
  form: { paddingHorizontal: 20, paddingTop: 12, gap: 8 },
  setRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72 },
  dropdown: { flexDirection: 'row', alignItems: 'center', width: 88 },
  fieldLabel: { fontSize: 20 },
  setNumber: { fontSize: 36, marginLeft: 8 },
  setTotal: { fontSize: 17, marginLeft: 2, marginTop: 10, marginRight: 12 },
  exercisePicker: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  exerciseName: {
    fontSize: 21,
    fontWeight: '600',
    flexShrink: 1,
    lineHeight: 27,
  },
  editing: { textAlign: 'center', marginTop: 4 },
  fab: { position: 'absolute', alignSelf: 'center', borderRadius: 38 },
});
