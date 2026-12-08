export const MUSCLE_GROUPS = [
  'traps',
  'shoulders',
  'chest',
  'triceps',
  'biceps',
  'forearms',
  'abs',
  'back',
  'lowerBack',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
  'cardio',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const MUSCLE_GROUP_LABEL: Record<MuscleGroup, string> = {
  traps: 'Trapecio',
  shoulders: 'Hombro',
  chest: 'Pecho',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  forearms: 'Antebrazo',
  abs: 'Abs',
  back: 'Espalda',
  lowerBack: 'Lumbar',
  glutes: 'Glúteos',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  adductors: 'Aductores/Abductores',
  calves: 'Gemelos',
  cardio: 'Cardio',
};

/** Color del pequeño chevron que precede al nombre del ejercicio (3-rutina.jpeg). */
export const MUSCLE_GROUP_COLOR: Record<MuscleGroup, string> = {
  traps: '#8E7CC3',
  shoulders: '#4CAF50',
  chest: '#F9C02E',
  triceps: '#FF8A65',
  biceps: '#29B6F6',
  forearms: '#90A4AE',
  abs: '#AB47BC',
  back: '#26A69A',
  lowerBack: '#8D6E63',
  glutes: '#EC407A',
  quads: '#5C6BC0',
  hamstrings: '#7E57C2',
  adductors: '#D4E157',
  calves: '#FFA726',
  cardio: '#EF5350',
};

export const EQUIPMENT = [
  'dumbbell',
  'barbell',
  'machine',
  'plate',
  'cable',
  'bench',
  'bodyweight',
  'kettlebell',
  'band',
  'other',
] as const;

export type Equipment = (typeof EQUIPMENT)[number];

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  dumbbell: 'Mancuerna',
  barbell: 'Barra',
  machine: 'Máquina',
  plate: 'Disco',
  cable: 'Polea',
  bench: 'Banco',
  bodyweight: 'Peso corporal',
  kettlebell: 'Kettlebell',
  band: 'Banda',
  other: 'Otro',
};

/** Filtros de la barra flotante (5-grupo-muscular.jpeg), en ese orden. */
export const EQUIPMENT_FILTERS: Equipment[] = ['dumbbell', 'barbell', 'machine', 'plate', 'cable', 'bench'];

export const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
