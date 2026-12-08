// Catálogo provisional: se regenera con `npm run build:catalog`.
import type { Equipment, MuscleGroup } from './domain';

export type CatalogExercise = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  image: number | null;
};

export const CATALOG_VERSION = 'stub-1';

export const CATALOG: CatalogExercise[] = [
  { id: 'Dumbbell_Bench_Press', name: 'Press de Pecho Plano con Mancuernas', muscleGroup: 'chest', secondaryMuscles: ['shoulders', 'triceps'], equipment: ['dumbbell', 'bench'], image: null },
  { id: 'Barbell_Incline_Bench_Press_-_Medium_Grip', name: 'Press de Pecho Inclinado', muscleGroup: 'chest', secondaryMuscles: ['shoulders', 'triceps'], equipment: ['barbell', 'bench'], image: null },
  { id: 'Butterfly', name: 'Pec Fly (Mariposa en Máquina)', muscleGroup: 'chest', secondaryMuscles: [], equipment: ['machine'], image: null },
  { id: 'Side_Lateral_Raise', name: 'Elevaciones Laterales con Mancuernas', muscleGroup: 'shoulders', secondaryMuscles: [], equipment: ['dumbbell'], image: null },
  { id: 'Standing_Military_Press', name: 'Press Militar', muscleGroup: 'shoulders', secondaryMuscles: ['triceps'], equipment: ['barbell'], image: null },
  { id: 'Triceps_Pushdown_-_V-Bar_Attachment', name: 'Extensión de Tríceps en Polea con Agarre en V', muscleGroup: 'triceps', secondaryMuscles: [], equipment: ['cable'], image: null },
  { id: 'Cable_Rope_Overhead_Triceps_Extension', name: 'Extensión de Tríceps sobre la Cabeza con Cuerda en Polea', muscleGroup: 'triceps', secondaryMuscles: [], equipment: ['cable'], image: null },
  { id: 'V-Bar_Pulldown', name: 'Jalón al Pecho con Agarre Neutro', muscleGroup: 'back', secondaryMuscles: ['biceps'], equipment: ['cable'], image: null },
  { id: 'Seated_Cable_Rows', name: 'Remo con Agarre Cerrado', muscleGroup: 'back', secondaryMuscles: ['biceps'], equipment: ['cable'], image: null },
  { id: 'Leverage_High_Row', name: 'Remo con Agarre Horizontal', muscleGroup: 'back', secondaryMuscles: ['biceps'], equipment: ['machine'], image: null },
  { id: 'Straight-Arm_Pulldown', name: 'Pull Over', muscleGroup: 'back', secondaryMuscles: [], equipment: ['cable'], image: null },
  { id: 'Cable_Shrugs', name: 'Encogimientos de Trapecio en Polea', muscleGroup: 'traps', secondaryMuscles: [], equipment: ['cable'], image: null },
  { id: 'Incline_Dumbbell_Curl', name: 'Curl de Bíceps en Banco Inclinado con Mancuernas', muscleGroup: 'biceps', secondaryMuscles: [], equipment: ['dumbbell', 'bench'], image: null },
  { id: 'Hammer_Curls', name: 'Curl Martillo', muscleGroup: 'biceps', secondaryMuscles: ['forearms'], equipment: ['dumbbell'], image: null },
  { id: 'Hack_Squat', name: 'Sentadilla Hack (Jaca)', muscleGroup: 'quads', secondaryMuscles: ['glutes', 'hamstrings'], equipment: ['machine'], image: null },
  { id: 'Leg_Extensions', name: 'Extensión de Cuádriceps', muscleGroup: 'quads', secondaryMuscles: [], equipment: ['machine'], image: null },
  { id: 'Lying_Leg_Curls', name: 'Curl Femoral', muscleGroup: 'hamstrings', secondaryMuscles: [], equipment: ['machine'], image: null },
  { id: 'Thigh_Abductor', name: 'Abducción de Cadera en Máquina', muscleGroup: 'adductors', secondaryMuscles: ['glutes'], equipment: ['machine'], image: null },
  { id: 'Thigh_Adductor', name: 'Aducción de Cadera en Máquina', muscleGroup: 'adductors', secondaryMuscles: [], equipment: ['machine'], image: null },
  { id: 'Standing_Calf_Raises', name: 'Elevación de Gemelos', muscleGroup: 'calves', secondaryMuscles: [], equipment: ['machine'], image: null },
];

export const EXERCISE_IMAGES: Record<string, number> = {};
