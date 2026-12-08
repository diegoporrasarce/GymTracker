import type { SQLiteDatabase } from 'expo-sqlite';

import { ROUTINE_COLOR } from '@/theme';

/**
 * Rutinas reales del usuario. Se insertan solo si no hay ninguna rutina.
 * Los ids son los del catálogo (`src/data/exercises.ts`), que conserva estos nombres.
 * Sin historial: el peso objetivo queda vacío y se rellena en el primer entreno.
 */
export const DEFAULT_ROUTINES: { label: string; name: string; color: string; exercises: string[] }[] = [
  {
    label: 'Mar',
    name: 'Pecho Hombro Tríceps',
    color: ROUTINE_COLOR.red,
    exercises: [
      'Dumbbell_Bench_Press', // Press de Pecho Plano con Mancuernas
      'Barbell_Incline_Bench_Press_-_Medium_Grip', // Press de Pecho Inclinado
      'Butterfly', // Pec Fly (Mariposa en Máquina)
      'Side_Lateral_Raise', // Elevaciones Laterales con Mancuernas
      'Standing_Military_Press', // Press Militar
      'Triceps_Pushdown_-_V-Bar_Attachment', // Extensión de Tríceps en Polea con Agarre en V
      'Cable_Rope_Overhead_Triceps_Extension', // Extensión de Tríceps sobre la Cabeza con Cuerda en Polea
    ],
  },
  {
    label: 'Jue',
    name: 'Espalda Bíceps',
    color: ROUTINE_COLOR.teal,
    exercises: [
      'V-Bar_Pulldown', // Jalón al Pecho con Agarre Neutro
      'Seated_Cable_Rows', // Remo con Agarre Cerrado
      'Leverage_High_Row', // Remo con Agarre Horizontal
      'Straight-Arm_Pulldown', // Pull Over
      'Cable_Shrugs', // Encogimientos de Trapecio en Polea
      'Incline_Dumbbell_Curl', // Curl de Bíceps en Banco Inclinado con Mancuernas
      'Hammer_Curls', // Curl Martillo
    ],
  },
  {
    label: 'Vie',
    name: 'Pierna',
    color: ROUTINE_COLOR.pink,
    exercises: [
      'Hack_Squat', // Sentadilla Hack (Jaca)
      'Leg_Extensions', // Extensión de Cuádriceps
      'Lying_Leg_Curls', // Curl Femoral
      'Thigh_Abductor', // Abducción de Cadera en Máquina
      'Thigh_Adductor', // Aducción de Cadera en Máquina
      'Standing_Calf_Raises', // Elevación de Gemelos
    ],
  },
  {
    label: 'Sáb',
    name: 'Full Body',
    color: ROUTINE_COLOR.orange,
    exercises: [],
  },
];

export async function seedIfEmpty(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM routines');
  if ((row?.n ?? 0) > 0) return;
  // Marca de seed: si el usuario borra todas sus rutinas no se vuelven a crear.
  const seeded = await db.getFirstAsync<{ value: string }>(`SELECT value FROM settings WHERE key = 'seeded'`);
  if (seeded) return;

  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < DEFAULT_ROUTINES.length; i++) {
      const r = DEFAULT_ROUTINES[i];
      const res = await db.runAsync(
        'INSERT INTO routines (name, label, color, position, created_at) VALUES (?, ?, ?, ?, ?)',
        r.name,
        r.label,
        r.color,
        i,
        now,
      );
      for (let j = 0; j < r.exercises.length; j++) {
        await db.runAsync(
          `INSERT INTO routine_exercises (routine_id, exercise_id, position, target_sets, target_weight, target_reps, rest_seconds)
           VALUES (?, ?, ?, 3, NULL, 10, 180)`,
          res.lastInsertRowId,
          r.exercises[j],
          j,
        );
      }
    }
    await db.runAsync(`INSERT INTO settings (key, value) VALUES ('seeded', '1')`);
  });
}
