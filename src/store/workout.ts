import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getRoutine, getRoutineExercises } from '@/db/repos/routines';
import {
  addSet,
  deleteWorkout,
  finishWorkout,
  getExerciseHistory,
  getWorkout,
  getWorkoutSets,
  startWorkout,
} from '@/db/repos/workouts';
import { cancelRestNotification, scheduleRestEnd } from '@/lib/notifications';

import { useSettings } from './settings';

export type SessionItem = {
  routineExerciseId: number | null;
  exerciseId: string;
  name: string;
  imageUri?: string | null;
  targetSets: number;
  targetReps: number;
  /** kg o null. */
  targetWeight: number | null;
  restSeconds: number;
};

export type Draft = { weight: number; reps: number; setNumber: number };

type SessionData = {
  workoutId: number | null;
  routineId: number | null;
  routineName: string;
  startedAt: number;
  items: SessionItem[];
  index: number;
  drafts: Record<string, Draft>;
  note: string;
  /** Duración del descanso (s) que se usará al completar una serie. */
  restSeconds: number;
  restEndsAt: number | null;
  restNotificationId: string | null;
  keepAwake: boolean;
};

type SessionActions = {
  start: (routineId: number) => Promise<number>;
  restore: () => Promise<void>;
  refreshItems: () => Promise<void>;
  setIndex: (index: number) => void;
  setDraft: (exerciseId: string, patch: Partial<Draft>) => void;
  logSet: () => Promise<{ finishedExercise: boolean; finishedAll: boolean }>;
  setRestSeconds: (seconds: number) => void;
  startRest: (seconds?: number) => Promise<void>;
  stopRest: () => Promise<void>;
  setNote: (note: string) => void;
  toggleKeepAwake: () => void;
  finish: () => Promise<number | null>;
  discard: () => Promise<void>;
};

const EMPTY: SessionData = {
  workoutId: null,
  routineId: null,
  routineName: '',
  startedAt: 0,
  items: [],
  index: 0,
  drafts: {},
  note: '',
  restSeconds: 180,
  restEndsAt: null,
  restNotificationId: null,
  keepAwake: true,
};

async function loadItems(routineId: number): Promise<SessionItem[]> {
  const list = await getRoutineExercises(routineId);
  return list.map((re) => ({
    routineExerciseId: re.id,
    exerciseId: re.exerciseId,
    name: re.exercise.name,
    imageUri: re.exercise.imageUri,
    targetSets: re.targetSets,
    targetReps: re.targetReps,
    targetWeight: re.targetWeight,
    restSeconds: re.restSeconds,
  }));
}

/** Precarga: lo último registrado de ese ejercicio o, si no, el objetivo. */
async function initialDraft(item: SessionItem, workoutId: number): Promise<Draft> {
  const today = (await getWorkoutSets(workoutId)).filter((s) => s.exerciseId === item.exerciseId);
  const lastToday = today[today.length - 1];
  if (lastToday) return { weight: lastToday.weight, reps: lastToday.reps, setNumber: today.length + 1 };
  const history = await getExerciseHistory(item.exerciseId, workoutId, 1);
  const lastSet = history[0]?.sets[0];
  if (lastSet) return { weight: lastSet.weight, reps: lastSet.reps, setNumber: 1 };
  return { weight: item.targetWeight ?? 0, reps: item.targetReps, setNumber: 1 };
}

export const useWorkoutSession = create<SessionData & SessionActions>()(
  persist(
    (set, get) => ({
      ...EMPTY,

      start: async (routineId) => {
        const current = get();
        if (current.workoutId) return current.workoutId;
        const routine = await getRoutine(routineId);
        const items = await loadItems(routineId);
        const workoutId = await startWorkout(routineId);
        const drafts: Record<string, Draft> = {};
        for (const it of items) drafts[it.exerciseId] = await initialDraft(it, workoutId);
        set({
          ...EMPTY,
          workoutId,
          routineId,
          routineName: routine?.name ?? 'Entreno',
          startedAt: Date.now(),
          items,
          drafts,
          restSeconds: items[0]?.restSeconds ?? useSettings.getState().defaultRest,
        });
        return workoutId;
      },

      restore: async () => {
        await useWorkoutSession.persist.rehydrate();
        const { workoutId } = get();
        if (!workoutId) return;
        const w = await getWorkout(workoutId);
        if (!w || w.endedAt) {
          set({ ...EMPTY });
          return;
        }
        if (get().restEndsAt && get().restEndsAt! < Date.now()) set({ restEndsAt: null, restNotificationId: null });
      },

      refreshItems: async () => {
        const { routineId, workoutId, drafts } = get();
        if (!routineId || !workoutId) return;
        const items = await loadItems(routineId);
        const next = { ...drafts };
        for (const it of items) if (!next[it.exerciseId]) next[it.exerciseId] = await initialDraft(it, workoutId);
        set((s) => ({ items, drafts: next, index: Math.min(s.index, Math.max(0, items.length - 1)) }));
      },

      setIndex: (index) => {
        const item = get().items[index];
        set({ index, ...(item && !get().restEndsAt ? { restSeconds: item.restSeconds } : {}) });
      },

      setDraft: (exerciseId, patch) =>
        set((s) => {
          const prev = s.drafts[exerciseId] ?? { weight: 0, reps: 10, setNumber: 1 };
          return { drafts: { ...s.drafts, [exerciseId]: { ...prev, ...patch } } };
        }),

      logSet: async () => {
        const s = get();
        const item = s.items[s.index];
        if (!s.workoutId || !item) return { finishedExercise: false, finishedAll: false };
        const draft = s.drafts[item.exerciseId] ?? (await initialDraft(item, s.workoutId));
        await addSet({
          workoutId: s.workoutId,
          exerciseId: item.exerciseId,
          setNumber: draft.setNumber,
          weight: draft.weight,
          reps: draft.reps,
        });
        const done = (await getWorkoutSets(s.workoutId)).filter((x) => x.exerciseId === item.exerciseId).length;
        const finishedExercise = done >= item.targetSets;
        set((st) => ({
          drafts: { ...st.drafts, [item.exerciseId]: { ...draft, setNumber: done + 1 } },
        }));
        const finishedAll = finishedExercise && s.index >= s.items.length - 1;
        await get().startRest(item.restSeconds || s.restSeconds);
        if (finishedExercise && !finishedAll) set({ index: s.index + 1 });
        return { finishedExercise, finishedAll };
      },

      setRestSeconds: (seconds) => set({ restSeconds: Math.max(0, Math.round(seconds)) }),

      startRest: async (seconds) => {
        const s = get();
        cancelRestNotification(s.restNotificationId);
        const duration = seconds ?? s.restSeconds;
        if (duration <= 0) {
          set({ restEndsAt: null, restNotificationId: null });
          return;
        }
        const next = s.items[s.index];
        const endsAt = Date.now() + duration * 1000;
        set({ restEndsAt: endsAt, restSeconds: duration, restNotificationId: null });
        // La notificación se programa en segundo plano: el permiso puede tardar y no debe bloquear la UI.
        scheduleRestEnd(duration, next?.name ?? s.routineName).then(async (id) => {
          if (get().restEndsAt === endsAt) set({ restNotificationId: id });
          else await cancelRestNotification(id);
        });
      },

      stopRest: async () => {
        await cancelRestNotification(get().restNotificationId);
        set({ restEndsAt: null, restNotificationId: null });
      },

      setNote: (note) => set({ note }),
      toggleKeepAwake: () => set((s) => ({ keepAwake: !s.keepAwake })),

      finish: async () => {
        const { workoutId, note, restNotificationId } = get();
        if (!workoutId) return null;
        await cancelRestNotification(restNotificationId);
        const sets = await getWorkoutSets(workoutId);
        if (sets.length === 0) {
          await deleteWorkout(workoutId);
          set({ ...EMPTY });
          return null;
        }
        await finishWorkout(workoutId, note);
        set({ ...EMPTY });
        return workoutId;
      },

      discard: async () => {
        const { workoutId, restNotificationId } = get();
        await cancelRestNotification(restNotificationId);
        if (workoutId) await deleteWorkout(workoutId);
        set({ ...EMPTY });
      },
    }),
    {
      name: 'gymtracker.active-workout',
      version: 1,
      storage: createJSONStorage(() => Storage),
      skipHydration: true,
      // Solo se persisten los datos (no las acciones).
      partialize: (s): SessionData =>
        Object.fromEntries(Object.keys(EMPTY).map((k) => [k, s[k as keyof SessionData]])) as SessionData,
    },
  ),
);
