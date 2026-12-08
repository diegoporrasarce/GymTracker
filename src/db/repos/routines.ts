import { getDb, invalidate } from '../client';
import type { Routine, RoutineExercise, RoutineExerciseDetail, RoutineWithLastDone } from '../types';
import { mapExercise } from './exercises';

type RoutineRow = {
  id: number;
  name: string;
  label: string;
  color: string;
  position: number;
  created_at: number;
};

type RoutineExerciseRow = {
  id: number;
  routine_id: number;
  exercise_id: string;
  position: number;
  target_sets: number;
  target_weight: number | null;
  target_reps: number;
  rest_seconds: number;
};

const mapRoutine = (r: RoutineRow): Routine => ({
  id: r.id,
  name: r.name,
  label: r.label,
  color: r.color,
  position: r.position,
  createdAt: r.created_at,
});

const mapRoutineExercise = (r: RoutineExerciseRow): RoutineExercise => ({
  id: r.id,
  routineId: r.routine_id,
  exerciseId: r.exercise_id,
  position: r.position,
  targetSets: r.target_sets,
  targetWeight: r.target_weight,
  targetReps: r.target_reps,
  restSeconds: r.rest_seconds,
});

export async function listRoutines(): Promise<RoutineWithLastDone[]> {
  const rows = await getDb().getAllAsync<RoutineRow & { last_done_at: number | null }>(
    `SELECT r.*,
      (SELECT MAX(w.started_at) FROM workouts w WHERE w.routine_id = r.id AND w.ended_at IS NOT NULL) AS last_done_at
     FROM routines r ORDER BY r.position, r.id`,
  );
  return rows.map((r) => ({ ...mapRoutine(r), lastDoneAt: r.last_done_at }));
}

export async function getRoutine(id: number): Promise<Routine | null> {
  const row = await getDb().getFirstAsync<RoutineRow>('SELECT * FROM routines WHERE id = ?', id);
  return row ? mapRoutine(row) : null;
}

export type RoutineInput = { name: string; label: string; color: string };

export async function createRoutine(input: RoutineInput): Promise<number> {
  const db = getDb();
  const max = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(position) AS m FROM routines');
  const result = await db.runAsync(
    'INSERT INTO routines (name, label, color, position, created_at) VALUES (?, ?, ?, ?, ?)',
    input.name.trim(),
    input.label,
    input.color,
    (max?.m ?? -1) + 1,
    Date.now(),
  );
  invalidate();
  return result.lastInsertRowId;
}

export async function updateRoutine(id: number, input: RoutineInput): Promise<void> {
  await getDb().runAsync(
    'UPDATE routines SET name = ?, label = ?, color = ? WHERE id = ?',
    input.name.trim(),
    input.label,
    input.color,
    id,
  );
  invalidate();
}

export async function deleteRoutine(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM routines WHERE id = ?', id);
  invalidate();
}

/** Copia los ejercicios (con sus objetivos) de una rutina a otra. */
export async function copyRoutineExercises(fromId: number, toId: number): Promise<void> {
  const db = getDb();
  const items = await db.getAllAsync<RoutineExerciseRow>(
    'SELECT * FROM routine_exercises WHERE routine_id = ? ORDER BY position',
    fromId,
  );
  const max = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(position) AS m FROM routine_exercises WHERE routine_id = ?',
    toId,
  );
  let position = (max?.m ?? -1) + 1;
  await db.withTransactionAsync(async () => {
    for (const it of items) {
      await db.runAsync(
        `INSERT INTO routine_exercises (routine_id, exercise_id, position, target_sets, target_weight, target_reps, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        toId,
        it.exercise_id,
        position++,
        it.target_sets,
        it.target_weight,
        it.target_reps,
        it.rest_seconds,
      );
    }
  });
  invalidate();
}

export async function duplicateRoutine(id: number): Promise<number | null> {
  const routine = await getRoutine(id);
  if (!routine) return null;
  const newId = await createRoutine({
    name: `${routine.name} (copia)`,
    label: routine.label,
    color: routine.color,
  });
  await copyRoutineExercises(id, newId);
  return newId;
}

export async function reorderRoutines(ids: number[]): Promise<void> {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < ids.length; i++) {
      await db.runAsync('UPDATE routines SET position = ? WHERE id = ?', i, ids[i]);
    }
  });
  invalidate();
}

export async function getRoutineExercises(routineId: number): Promise<RoutineExerciseDetail[]> {
  const rows = await getDb().getAllAsync<
    RoutineExerciseRow & {
      e_id: string;
      name: string;
      muscle_group: string;
      secondary_muscles: string;
      equipment: string;
      image_uri: string | null;
      is_custom: number;
      is_favorite: number;
      created_at: number;
      last_done_at: number | null;
    }
  >(
    `SELECT re.*, e.id AS e_id, e.name, e.muscle_group, e.secondary_muscles, e.equipment, e.image_uri,
            e.is_custom, e.is_favorite, e.created_at,
            (SELECT MAX(ws.created_at) FROM workout_sets ws WHERE ws.exercise_id = e.id) AS last_done_at
     FROM routine_exercises re
     JOIN exercises e ON e.id = re.exercise_id
     WHERE re.routine_id = ?
     ORDER BY re.position, re.id`,
    routineId,
  );
  return rows.map((r) => ({
    ...mapRoutineExercise(r),
    exercise: mapExercise({ ...r, id: r.e_id }),
    lastDoneAt: r.last_done_at,
  }));
}

export type RoutineExerciseDefaults = {
  targetSets: number;
  targetReps: number;
  targetWeight: number | null;
  restSeconds: number;
};

export async function addExercisesToRoutine(
  routineId: number,
  exerciseIds: string[],
  defaults: RoutineExerciseDefaults,
): Promise<void> {
  const db = getDb();
  const max = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(position) AS m FROM routine_exercises WHERE routine_id = ?',
    routineId,
  );
  let position = (max?.m ?? -1) + 1;
  await db.withTransactionAsync(async () => {
    for (const exerciseId of exerciseIds) {
      await db.runAsync(
        `INSERT INTO routine_exercises (routine_id, exercise_id, position, target_sets, target_weight, target_reps, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        routineId,
        exerciseId,
        position++,
        defaults.targetSets,
        defaults.targetWeight,
        defaults.targetReps,
        defaults.restSeconds,
      );
    }
  });
  invalidate();
}

export type RoutineExercisePatch = Partial<
  Pick<RoutineExercise, 'targetSets' | 'targetWeight' | 'targetReps' | 'restSeconds' | 'exerciseId'>
>;

export async function updateRoutineExercise(id: number, patch: RoutineExercisePatch): Promise<void> {
  const columns: Record<keyof RoutineExercisePatch, string> = {
    targetSets: 'target_sets',
    targetWeight: 'target_weight',
    targetReps: 'target_reps',
    restSeconds: 'rest_seconds',
    exerciseId: 'exercise_id',
  };
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  for (const key of Object.keys(patch) as (keyof RoutineExercisePatch)[]) {
    sets.push(`${columns[key]} = ?`);
    params.push(patch[key] ?? null);
  }
  if (!sets.length) return;
  await getDb().runAsync(`UPDATE routine_exercises SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  invalidate();
}

export async function removeRoutineExercise(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM routine_exercises WHERE id = ?', id);
  invalidate();
}

export async function reorderRoutineExercises(ids: number[]): Promise<void> {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < ids.length; i++) {
      await db.runAsync('UPDATE routine_exercises SET position = ? WHERE id = ?', i, ids[i]);
    }
  });
  invalidate();
}
