import type { SQLiteDatabase } from 'expo-sqlite';

import type { Equipment, MuscleGroup } from '@/data/domain';
import { CATALOG, CATALOG_VERSION } from '@/data/exercises';

import { getDb, invalidate } from '../client';
import type { Exercise, ExerciseWithUsage } from '../types';

type ExerciseRow = {
  id: string;
  name: string;
  muscle_group: string;
  secondary_muscles: string;
  equipment: string;
  image_uri: string | null;
  is_custom: number;
  is_favorite: number;
  created_at: number;
};

type ExerciseUsageRow = ExerciseRow & { last_done_at: number | null; times_done: number };

export function mapExercise(row: ExerciseRow): Exercise {
  let secondary: MuscleGroup[] = [];
  try {
    secondary = JSON.parse(row.secondary_muscles) as MuscleGroup[];
  } catch {
    secondary = [];
  }
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscle_group as MuscleGroup,
    secondaryMuscles: secondary,
    equipment: row.equipment ? (row.equipment.split(',') as Equipment[]) : [],
    imageUri: row.image_uri,
    isCustom: row.is_custom === 1,
    isFavorite: row.is_favorite === 1,
    createdAt: row.created_at,
  };
}

const USAGE_SELECT = `
  SELECT e.*,
    (SELECT MAX(ws.created_at) FROM workout_sets ws WHERE ws.exercise_id = e.id) AS last_done_at,
    (SELECT COUNT(DISTINCT ws.workout_id) FROM workout_sets ws WHERE ws.exercise_id = e.id) AS times_done
  FROM exercises e
`;

function mapUsage(row: ExerciseUsageRow): ExerciseWithUsage {
  return { ...mapExercise(row), lastDoneAt: row.last_done_at, timesDone: row.times_done };
}

/** Inserta/actualiza el catálogo incluido en la app sin tocar favoritos. */
export async function syncCatalog(db: SQLiteDatabase): Promise<void> {
  const stored = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings WHERE key = 'catalogVersion'`,
  );
  if (stored?.value === CATALOG_VERSION) return;
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const ex of CATALOG) {
      await db.runAsync(
        `INSERT INTO exercises (id, name, muscle_group, secondary_muscles, equipment, is_custom, is_favorite, created_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           muscle_group = excluded.muscle_group,
           secondary_muscles = excluded.secondary_muscles,
           equipment = excluded.equipment`,
        ex.id,
        ex.name,
        ex.muscleGroup,
        JSON.stringify(ex.secondaryMuscles),
        ex.equipment.join(','),
        now,
      );
    }
    await db.runAsync(
      `INSERT INTO settings (key, value) VALUES ('catalogVersion', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      CATALOG_VERSION,
    );
  });
}

export type ExerciseFilter = {
  group?: MuscleGroup;
  favorites?: boolean;
  custom?: boolean;
};

export async function listExercises(filter: ExerciseFilter = {}): Promise<ExerciseWithUsage[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.group) {
    where.push('e.muscle_group = ?');
    params.push(filter.group);
  }
  if (filter.favorites) where.push('e.is_favorite = 1');
  if (filter.custom) where.push('e.is_custom = 1');
  const sql = `${USAGE_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY e.name COLLATE NOCASE`;
  const rows = await getDb().getAllAsync<ExerciseUsageRow>(sql, params);
  return rows.map(mapUsage);
}

export async function getExercise(id: string): Promise<Exercise | null> {
  const row = await getDb().getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ?', id);
  return row ? mapExercise(row) : null;
}

export async function setFavorite(id: string, favorite: boolean): Promise<void> {
  await getDb().runAsync('UPDATE exercises SET is_favorite = ? WHERE id = ?', favorite ? 1 : 0, id);
  invalidate();
}

export type CustomExerciseInput = {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment[];
  imageUri: string | null;
};

export async function createCustomExercise(input: CustomExerciseInput): Promise<string> {
  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  await getDb().runAsync(
    `INSERT INTO exercises (id, name, muscle_group, secondary_muscles, equipment, image_uri, is_custom, is_favorite, created_at)
     VALUES (?, ?, ?, '[]', ?, ?, 1, 0, ?)`,
    id,
    input.name.trim(),
    input.muscleGroup,
    input.equipment.join(','),
    input.imageUri,
    Date.now(),
  );
  invalidate();
  return id;
}

export async function updateCustomExercise(id: string, input: CustomExerciseInput): Promise<void> {
  await getDb().runAsync(
    `UPDATE exercises SET name = ?, muscle_group = ?, equipment = ?, image_uri = ? WHERE id = ? AND is_custom = 1`,
    input.name.trim(),
    input.muscleGroup,
    input.equipment.join(','),
    input.imageUri,
    id,
  );
  invalidate();
}

export async function deleteCustomExercise(id: string): Promise<void> {
  await getDb().runAsync('DELETE FROM exercises WHERE id = ? AND is_custom = 1', id);
  invalidate();
}
