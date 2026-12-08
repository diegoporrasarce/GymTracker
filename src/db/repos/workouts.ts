import { epley1RM } from '@/utils/format';

import { getDb, invalidate } from '../client';
import type { Workout, WorkoutListItem, WorkoutSet } from '../types';

type WorkoutRow = {
  id: number;
  routine_id: number | null;
  started_at: number;
  ended_at: number | null;
  note: string;
};

type SetRow = {
  id: number;
  workout_id: number;
  exercise_id: string;
  set_number: number;
  weight: number;
  reps: number;
  completed: number;
  created_at: number;
};

const mapWorkout = (r: WorkoutRow): Workout => ({
  id: r.id,
  routineId: r.routine_id,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  note: r.note,
});

const mapSet = (r: SetRow): WorkoutSet => ({
  id: r.id,
  workoutId: r.workout_id,
  exerciseId: r.exercise_id,
  setNumber: r.set_number,
  weight: r.weight,
  reps: r.reps,
  completed: r.completed === 1,
  createdAt: r.created_at,
});

export async function startWorkout(routineId: number | null): Promise<number> {
  const result = await getDb().runAsync(
    'INSERT INTO workouts (routine_id, started_at, ended_at, note) VALUES (?, ?, NULL, ?)',
    routineId,
    Date.now(),
    '',
  );
  invalidate();
  return result.lastInsertRowId;
}

export async function getWorkout(id: number): Promise<Workout | null> {
  const row = await getDb().getFirstAsync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', id);
  return row ? mapWorkout(row) : null;
}

export async function finishWorkout(id: number, note: string): Promise<void> {
  await getDb().runAsync('UPDATE workouts SET ended_at = ?, note = ? WHERE id = ?', Date.now(), note, id);
  invalidate();
}

export async function updateWorkout(id: number, patch: { note?: string; startedAt?: number; endedAt?: number }) {
  const w = await getWorkout(id);
  if (!w) return;
  await getDb().runAsync(
    'UPDATE workouts SET note = ?, started_at = ?, ended_at = ? WHERE id = ?',
    patch.note ?? w.note,
    patch.startedAt ?? w.startedAt,
    patch.endedAt ?? w.endedAt,
    id,
  );
  invalidate();
}

export async function deleteWorkout(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM workouts WHERE id = ?', id);
  invalidate();
}

export async function addSet(input: {
  workoutId: number;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
}): Promise<number> {
  const result = await getDb().runAsync(
    `INSERT INTO workout_sets (workout_id, exercise_id, set_number, weight, reps, completed, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    input.workoutId,
    input.exerciseId,
    input.setNumber,
    input.weight,
    input.reps,
    Date.now(),
  );
  invalidate();
  return result.lastInsertRowId;
}

export async function updateSet(id: number, weight: number, reps: number): Promise<void> {
  await getDb().runAsync('UPDATE workout_sets SET weight = ?, reps = ? WHERE id = ?', weight, reps, id);
  invalidate();
}

export async function deleteSet(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM workout_sets WHERE id = ?', id);
  invalidate();
}

export async function getWorkoutSets(workoutId: number): Promise<WorkoutSet[]> {
  const rows = await getDb().getAllAsync<SetRow>(
    'SELECT * FROM workout_sets WHERE workout_id = ? ORDER BY created_at, id',
    workoutId,
  );
  return rows.map(mapSet);
}

export type SessionSets = { workoutId: number; startedAt: number; sets: WorkoutSet[] };

/** Series de sesiones anteriores de un ejercicio (la más reciente primero). */
export async function getExerciseHistory(
  exerciseId: string,
  excludeWorkoutId: number | null,
  maxSessions = 10,
): Promise<SessionSets[]> {
  const rows = await getDb().getAllAsync<SetRow & { started_at: number }>(
    `SELECT ws.*, w.started_at FROM workout_sets ws
     JOIN workouts w ON w.id = ws.workout_id
     WHERE ws.exercise_id = ? AND ws.workout_id IS NOT ?
       AND ws.workout_id IN (
         SELECT DISTINCT w2.id FROM workouts w2
         JOIN workout_sets s2 ON s2.workout_id = w2.id
         WHERE s2.exercise_id = ? AND w2.id IS NOT ?
         ORDER BY w2.started_at DESC LIMIT ?
       )
     ORDER BY w.started_at DESC, ws.set_number, ws.id`,
    exerciseId,
    excludeWorkoutId,
    exerciseId,
    excludeWorkoutId,
    maxSessions,
  );
  const sessions: SessionSets[] = [];
  for (const r of rows) {
    let s = sessions.find((x) => x.workoutId === r.workout_id);
    if (!s) {
      s = { workoutId: r.workout_id, startedAt: r.started_at, sets: [] };
      sessions.push(s);
    }
    s.sets.push(mapSet(r));
  }
  return sessions;
}

export async function listWorkouts(): Promise<WorkoutListItem[]> {
  const rows = await getDb().getAllAsync<
    WorkoutRow & {
      routine_name: string | null;
      routine_color: string | null;
      routine_label: string | null;
      set_count: number;
      exercise_count: number;
      volume: number | null;
    }
  >(
    `SELECT w.*, r.name AS routine_name, r.color AS routine_color, r.label AS routine_label,
       (SELECT COUNT(*) FROM workout_sets s WHERE s.workout_id = w.id) AS set_count,
       (SELECT COUNT(DISTINCT s.exercise_id) FROM workout_sets s WHERE s.workout_id = w.id) AS exercise_count,
       (SELECT SUM(s.weight * s.reps) FROM workout_sets s WHERE s.workout_id = w.id) AS volume
     FROM workouts w LEFT JOIN routines r ON r.id = w.routine_id
     WHERE w.ended_at IS NOT NULL
     ORDER BY w.started_at DESC`,
  );
  return rows.map((r) => ({
    ...mapWorkout(r),
    routineName: r.routine_name,
    routineColor: r.routine_color,
    routineLabel: r.routine_label,
    setCount: r.set_count,
    exerciseCount: r.exercise_count,
    volume: r.volume ?? 0,
  }));
}

export async function getLastFinishedWorkout(): Promise<(Workout & { routineName: string | null }) | null> {
  const row = await getDb().getFirstAsync<WorkoutRow & { routine_name: string | null }>(
    `SELECT w.*, r.name AS routine_name FROM workouts w LEFT JOIN routines r ON r.id = w.routine_id
     WHERE w.ended_at IS NOT NULL ORDER BY w.started_at DESC LIMIT 1`,
  );
  return row ? { ...mapWorkout(row), routineName: row.routine_name } : null;
}

export type ExerciseSessionStat = {
  workoutId: number;
  date: number;
  maxWeight: number;
  best1RM: number;
  volume: number;
};

export async function getExerciseSessionStats(exerciseId: string): Promise<ExerciseSessionStat[]> {
  const rows = await getDb().getAllAsync<SetRow & { started_at: number }>(
    `SELECT ws.*, w.started_at FROM workout_sets ws JOIN workouts w ON w.id = ws.workout_id
     WHERE ws.exercise_id = ? AND w.ended_at IS NOT NULL ORDER BY w.started_at`,
    exerciseId,
  );
  const map = new Map<number, ExerciseSessionStat>();
  for (const r of rows) {
    const s = map.get(r.workout_id) ?? {
      workoutId: r.workout_id,
      date: r.started_at,
      maxWeight: 0,
      best1RM: 0,
      volume: 0,
    };
    s.maxWeight = Math.max(s.maxWeight, r.weight);
    s.best1RM = Math.max(s.best1RM, epley1RM(r.weight, r.reps));
    s.volume += r.weight * r.reps;
    map.set(r.workout_id, s);
  }
  return [...map.values()];
}

export type PersonalRecord = {
  exerciseId: string;
  exerciseName: string;
  maxWeight: number;
  repsAtMax: number;
  best1RM: number;
  date: number;
};

export async function getPersonalRecords(): Promise<PersonalRecord[]> {
  const rows = await getDb().getAllAsync<SetRow & { name: string; started_at: number }>(
    `SELECT ws.*, e.name, w.started_at FROM workout_sets ws
     JOIN exercises e ON e.id = ws.exercise_id
     JOIN workouts w ON w.id = ws.workout_id
     WHERE w.ended_at IS NOT NULL`,
  );
  const map = new Map<string, PersonalRecord>();
  for (const r of rows) {
    const pr = map.get(r.exercise_id);
    const oneRm = epley1RM(r.weight, r.reps);
    if (!pr) {
      map.set(r.exercise_id, {
        exerciseId: r.exercise_id,
        exerciseName: r.name,
        maxWeight: r.weight,
        repsAtMax: r.reps,
        best1RM: oneRm,
        date: r.started_at,
      });
      continue;
    }
    if (r.weight > pr.maxWeight || (r.weight === pr.maxWeight && r.reps > pr.repsAtMax)) {
      pr.maxWeight = r.weight;
      pr.repsAtMax = r.reps;
      pr.date = r.started_at;
    }
    pr.best1RM = Math.max(pr.best1RM, oneRm);
  }
  return [...map.values()].sort((a, b) => a.exerciseName.localeCompare(b.exerciseName, 'es'));
}

export type WorkoutSummary = {
  durationMs: number;
  volume: number;
  setCount: number;
  exerciseCount: number;
  records: { exerciseId: string; exerciseName: string; kind: 'weight' | '1rm'; value: number }[];
};

export async function getWorkoutSummary(workoutId: number): Promise<WorkoutSummary | null> {
  const workout = await getWorkout(workoutId);
  if (!workout) return null;
  const db = getDb();
  const sets = await db.getAllAsync<SetRow & { name: string }>(
    `SELECT ws.*, e.name FROM workout_sets ws JOIN exercises e ON e.id = ws.exercise_id WHERE ws.workout_id = ?`,
    workoutId,
  );
  const byExercise = new Map<string, { name: string; maxWeight: number; best1RM: number }>();
  let volume = 0;
  for (const s of sets) {
    volume += s.weight * s.reps;
    const cur = byExercise.get(s.exercise_id) ?? { name: s.name, maxWeight: 0, best1RM: 0 };
    cur.maxWeight = Math.max(cur.maxWeight, s.weight);
    cur.best1RM = Math.max(cur.best1RM, epley1RM(s.weight, s.reps));
    byExercise.set(s.exercise_id, cur);
  }
  const records: WorkoutSummary['records'] = [];
  for (const [exerciseId, cur] of byExercise) {
    const prev = await db.getAllAsync<{ weight: number; reps: number }>(
      `SELECT ws.weight, ws.reps FROM workout_sets ws JOIN workouts w ON w.id = ws.workout_id
       WHERE ws.exercise_id = ? AND w.id != ? AND w.started_at < ?`,
      exerciseId,
      workoutId,
      workout.startedAt,
    );
    if (!prev.length) continue; // primera vez: no es un "récord" comparable
    const prevMax = Math.max(...prev.map((p) => p.weight));
    const prev1RM = Math.max(...prev.map((p) => epley1RM(p.weight, p.reps)));
    if (cur.maxWeight > prevMax) {
      records.push({ exerciseId, exerciseName: cur.name, kind: 'weight', value: cur.maxWeight });
    } else if (cur.best1RM > prev1RM + 0.01) {
      records.push({ exerciseId, exerciseName: cur.name, kind: '1rm', value: cur.best1RM });
    }
  }
  return {
    durationMs: (workout.endedAt ?? Date.now()) - workout.startedAt,
    volume,
    setCount: sets.length,
    exerciseCount: byExercise.size,
    records,
  };
}

/** Ejercicios con al menos una serie registrada (para el selector de Estadísticas). */
export async function listTrainedExercises(): Promise<
  { id: string; name: string; muscleGroup: string; lastDate: number }[]
> {
  return getDb().getAllAsync<{ id: string; name: string; muscleGroup: string; lastDate: number }>(
    `SELECT e.id, e.name, e.muscle_group AS muscleGroup, MAX(w.started_at) AS lastDate FROM exercises e
     JOIN workout_sets ws ON ws.exercise_id = e.id
     JOIN workouts w ON w.id = ws.workout_id AND w.ended_at IS NOT NULL
     GROUP BY e.id
     ORDER BY e.name COLLATE NOCASE`,
  );
}
