import { getDb } from '@/db/client';
import { addExercisesToRoutine, getRoutine, getRoutineExercises } from '@/db/repos/routines';
import type { Units } from '@/db/types';
import { formatWeight } from '@/utils/format';

export type SharedRoutine = {
  format: 'gymtracker.routine';
  version: 1;
  name: string;
  label: string;
  color: string;
  exercises: {
    exerciseId: string;
    name: string;
    targetSets: number;
    targetWeight: number | null;
    targetReps: number;
    restSeconds: number;
  }[];
};

export async function exportRoutine(routineId: number): Promise<SharedRoutine | null> {
  const routine = await getRoutine(routineId);
  if (!routine) return null;
  const items = await getRoutineExercises(routineId);
  return {
    format: 'gymtracker.routine',
    version: 1,
    name: routine.name,
    label: routine.label,
    color: routine.color,
    exercises: items.map((it) => ({
      exerciseId: it.exerciseId,
      name: it.exercise.name,
      targetSets: it.targetSets,
      targetWeight: it.targetWeight,
      targetReps: it.targetReps,
      restSeconds: it.restSeconds,
    })),
  };
}

export function routineToText(r: SharedRoutine, units: Units): string {
  const lines = [`${r.label ? `${r.label} · ` : ''}${r.name}`, ''];
  r.exercises.forEach((e, i) => {
    const weight = e.targetWeight != null ? ` · ${formatWeight(e.targetWeight, units)} ${units}` : '';
    lines.push(`${i + 1}. ${e.name}: ${e.targetSets} × ${e.targetReps}${weight} (descanso ${e.restSeconds} s)`);
  });
  return lines.join('\n');
}

export function parseSharedRoutine(text: string): SharedRoutine | null {
  try {
    const data = JSON.parse(text) as Partial<SharedRoutine>;
    if (data.format !== 'gymtracker.routine' || !Array.isArray(data.exercises)) return null;
    return data as SharedRoutine;
  } catch {
    return null;
  }
}

/** Añade los ejercicios de una rutina compartida (ignora los que no existan en el catálogo). */
export async function importSharedExercises(routineId: number, shared: SharedRoutine): Promise<number> {
  const db = getDb();
  let added = 0;
  for (const e of shared.exercises) {
    const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM exercises WHERE id = ?', e.exerciseId);
    if (!exists) continue;
    await addExercisesToRoutine(routineId, [e.exerciseId], {
      targetSets: e.targetSets,
      targetReps: e.targetReps,
      targetWeight: e.targetWeight,
      restSeconds: e.restSeconds,
    });
    added++;
  }
  return added;
}
