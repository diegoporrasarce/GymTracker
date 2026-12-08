import type { Equipment, MuscleGroup } from '@/data/domain';

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  /** Foto de la galería (solo personalizados). Las del catálogo se resuelven por id. */
  imageUri: string | null;
  isCustom: boolean;
  isFavorite: boolean;
  createdAt: number;
};

export type ExerciseWithUsage = Exercise & {
  lastDoneAt: number | null;
  timesDone: number;
};

export type Routine = {
  id: number;
  name: string;
  label: string;
  color: string;
  position: number;
  createdAt: number;
};

export type RoutineWithLastDone = Routine & { lastDoneAt: number | null };

export type RoutineExercise = {
  id: number;
  routineId: number;
  exerciseId: string;
  position: number;
  targetSets: number;
  /** En kg. `null` = vacío, se rellena en el primer entreno. */
  targetWeight: number | null;
  targetReps: number;
  restSeconds: number;
};

export type RoutineExerciseDetail = RoutineExercise & {
  exercise: Exercise;
  lastDoneAt: number | null;
};

export type Workout = {
  id: number;
  routineId: number | null;
  startedAt: number;
  endedAt: number | null;
  note: string;
};

export type WorkoutListItem = Workout & {
  routineName: string | null;
  routineColor: string | null;
  routineLabel: string | null;
  setCount: number;
  exerciseCount: number;
  volume: number;
};

export type WorkoutSet = {
  id: number;
  workoutId: number;
  exerciseId: string;
  setNumber: number;
  /** En kg. */
  weight: number;
  reps: number;
  completed: boolean;
  createdAt: number;
};

export type BodyMeasurement = {
  id: number;
  date: number;
  bodyWeight: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  arm: number | null;
  thigh: number | null;
};

export type Units = 'kg' | 'lb';
export type ThemePreference = 'system' | 'light' | 'dark';

export type Settings = {
  units: Units;
  /** Segundos. */
  defaultRest: number;
  /** En las unidades activas (2,5 kg por defecto). */
  weightIncrement: number;
  theme: ThemePreference;
};

export const DEFAULT_SETTINGS: Settings = {
  units: 'kg',
  defaultRest: 180,
  weightIncrement: 2.5,
  theme: 'system',
};
