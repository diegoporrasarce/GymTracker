/**
 * Genera el catálogo de ejercicios de la app a partir de free-exercise-db
 * (https://github.com/yuhonas/free-exercise-db, The Unlicense / dominio público).
 *
 *   1. Descarga el JSON de ejercicios.
 *   2. Selecciona ~150 ejercicios habituales (incluye todos los de las rutinas por defecto).
 *   3. Descarga la primera imagen, la recorta a 256 px, la desatura y la guarda como WebP
 *      en `assets/exercises/`.
 *   4. Escribe `src/data/exercises.ts` con nombres en español.
 *
 * Uso: `npm run build:catalog` (Node ≥ 23, que ejecuta TypeScript de forma nativa).
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'scripts', '.cache');
const IMAGES_DIR = path.join(ROOT, 'assets', 'exercises');
const OUTPUT = path.join(ROOT, 'src', 'data', 'exercises.ts');

const REPO_RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main';
const JSON_URL = `${REPO_RAW}/dist/exercises.json`;
const IMAGE_SIZE = 256;

type MuscleGroup =
  | 'traps'
  | 'shoulders'
  | 'chest'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'abs'
  | 'back'
  | 'lowerBack'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves'
  | 'cardio';

type Equipment =
  | 'dumbbell'
  | 'barbell'
  | 'machine'
  | 'plate'
  | 'cable'
  | 'bench'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'other';

type SourceExercise = {
  id: string;
  name: string;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  category: string;
  images: string[];
};

type Pick = {
  id: string;
  name: string;
  group?: MuscleGroup;
  equipment?: Equipment[];
};

const MUSCLE_MAP: Record<string, MuscleGroup> = {
  traps: 'traps',
  shoulders: 'shoulders',
  chest: 'chest',
  triceps: 'triceps',
  biceps: 'biceps',
  forearms: 'forearms',
  abdominals: 'abs',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'lowerBack',
  glutes: 'glutes',
  quadriceps: 'quads',
  hamstrings: 'hamstrings',
  adductors: 'adductors',
  abductors: 'adductors',
  calves: 'calves',
};

const EQUIPMENT_MAP: Record<string, Equipment> = {
  dumbbell: 'dumbbell',
  barbell: 'barbell',
  'e-z curl bar': 'barbell',
  machine: 'machine',
  cable: 'cable',
  'body only': 'bodyweight',
  kettlebells: 'kettlebell',
  bands: 'band',
  other: 'other',
};

/**
 * Ejercicios de las rutinas predeterminadas (src/db/seed.ts).
 * El id es el de free-exercise-db (equivalente más cercano para la imagen);
 * el nombre es el que usa el usuario y se conserva tal cual.
 */
const ROUTINE_EXERCISES: Pick[] = [
  { id: 'Dumbbell_Bench_Press', name: 'Press de Pecho Plano con Mancuernas' },
  { id: 'Barbell_Incline_Bench_Press_-_Medium_Grip', name: 'Press de Pecho Inclinado' },
  { id: 'Butterfly', name: 'Pec Fly (Mariposa en Máquina)' },
  { id: 'Side_Lateral_Raise', name: 'Elevaciones Laterales con Mancuernas' },
  { id: 'Standing_Military_Press', name: 'Press Militar' },
  { id: 'Triceps_Pushdown_-_V-Bar_Attachment', name: 'Extensión de Tríceps en Polea con Agarre en V' },
  { id: 'Cable_Rope_Overhead_Triceps_Extension', name: 'Extensión de Tríceps sobre la Cabeza con Cuerda en Polea' },
  { id: 'V-Bar_Pulldown', name: 'Jalón al Pecho con Agarre Neutro' },
  { id: 'Seated_Cable_Rows', name: 'Remo con Agarre Cerrado' },
  { id: 'Leverage_High_Row', name: 'Remo con Agarre Horizontal' },
  { id: 'Straight-Arm_Pulldown', name: 'Pull Over', group: 'back' },
  { id: 'Cable_Shrugs', name: 'Encogimientos de Trapecio en Polea' },
  { id: 'Incline_Dumbbell_Curl', name: 'Curl de Bíceps en Banco Inclinado con Mancuernas' },
  { id: 'Hammer_Curls', name: 'Curl Martillo' },
  { id: 'Hack_Squat', name: 'Sentadilla Hack (Jaca)' },
  { id: 'Leg_Extensions', name: 'Extensión de Cuádriceps' },
  { id: 'Lying_Leg_Curls', name: 'Curl Femoral' },
  { id: 'Thigh_Abductor', name: 'Abducción de Cadera en Máquina' },
  { id: 'Thigh_Adductor', name: 'Aducción de Cadera en Máquina' },
  { id: 'Standing_Calf_Raises', name: 'Elevación de Gemelos' },
];

const CATALOG_PICKS: Pick[] = [
  // Pecho
  { id: 'Barbell_Bench_Press_-_Medium_Grip', name: 'Press de Banca con Barra' },
  { id: 'Incline_Dumbbell_Press', name: 'Press de Pecho con Mancuernas (inclinado)' },
  { id: 'Decline_Barbell_Bench_Press', name: 'Press de Pecho con Barra (declinado)' },
  { id: 'Machine_Bench_Press', name: 'Press de Pecho Plano con Máquina' },
  { id: 'Leverage_Incline_Chest_Press', name: 'Press de Pecho con Máquina (inclinado)' },
  { id: 'Smith_Machine_Incline_Bench_Press', name: 'Press de Pecho con Máquina Smith (inclinado)' },
  { id: 'Dumbbell_Flyes', name: 'Aperturas en Banco Plano con Mancuernas', equipment: ['dumbbell', 'bench'] },
  { id: 'Incline_Dumbbell_Flyes', name: 'Aperturas con Mancuernas (inclinado)' },
  { id: 'Cable_Crossover', name: 'Cruce de Poleas' },
  { id: 'Cable_Chest_Press', name: 'Press de Pecho en Polea (de pie)' },
  { id: 'Pushups', name: 'Flexiones' },
  { id: 'Dips_-_Chest_Version', name: 'Fondos en Paralelas (pecho)', equipment: ['bodyweight'] },
  { id: 'Straight-Arm_Dumbbell_Pullover', name: 'Pullover con Mancuerna', equipment: ['dumbbell', 'bench'] },
  // Hombro
  { id: 'Dumbbell_Shoulder_Press', name: 'Press de Hombros con Mancuernas (de pie)' },
  { id: 'Seated_Dumbbell_Press', name: 'Press de Hombros con Mancuernas (sentado)', equipment: ['dumbbell', 'bench'] },
  { id: 'Machine_Shoulder_Military_Press', name: 'Press de Hombros con Máquina (sentado)' },
  { id: 'Arnold_Dumbbell_Press', name: 'Press Arnold con Mancuernas' },
  { id: 'Front_Dumbbell_Raise', name: 'Levantamiento Frontal con Mancuernas (de pie)' },
  { id: 'Front_Cable_Raise', name: 'Levantamiento Frontal en Cable-Polea (de pie)' },
  { id: 'Front_Plate_Raise', name: 'Levantamiento Frontal con Disco (de pie)' },
  { id: 'Cable_Seated_Lateral_Raise', name: 'Levantamiento Lateral en Cable-Polea (sentado)' },
  { id: 'Seated_Side_Lateral_Raise', name: 'Levantamiento Lateral con Mancuernas (sentado)' },
  { id: 'Reverse_Machine_Flyes', name: 'Aperturas con Máquina Inversa (sentado)' },
  { id: 'Reverse_Flyes', name: 'Pájaros con Mancuernas (inclinado)' },
  { id: 'Face_Pull', name: 'Face Pull en Polea' },
  { id: 'Upright_Barbell_Row', name: 'Remo al Mentón con Barra' },
  // Trapecio
  { id: 'Barbell_Shrug', name: 'Encogimientos de Hombros con Barra' },
  { id: 'Dumbbell_Shrug', name: 'Encogimientos de Hombros con Mancuernas' },
  { id: 'Leverage_Shrug', name: 'Encogimientos de Hombros en Máquina' },
  { id: 'Smith_Machine_Behind_the_Back_Shrug', name: 'Encogimientos tras la Espalda en Máquina Smith' },
  { id: 'Upright_Cable_Row', name: 'Remo Vertical con Cable-Polea (de pie)' },
  { id: 'Standing_Dumbbell_Upright_Row', name: 'Remo Vertical con Mancuernas (de pie)' },
  // Tríceps
  { id: 'Triceps_Pushdown', name: 'Extensión de Tríceps en Polea con Barra' },
  { id: 'Triceps_Pushdown_-_Rope_Attachment', name: 'Extensión de Tríceps en Polea con Cuerda' },
  { id: 'Cable_One_Arm_Tricep_Extension', name: 'Extensión de Tríceps a una Mano en Polea' },
  { id: 'EZ-Bar_Skullcrusher', name: 'Press Francés con Barra Z', equipment: ['barbell', 'bench'] },
  { id: 'Lying_Dumbbell_Tricep_Extension', name: 'Press Francés con Mancuernas', equipment: ['dumbbell', 'bench'] },
  { id: 'Standing_Dumbbell_Triceps_Extension', name: 'Extensión de Tríceps sobre la Cabeza con Mancuerna' },
  { id: 'Tricep_Dumbbell_Kickback', name: 'Patada de Tríceps con Mancuerna' },
  { id: 'Close-Grip_Barbell_Bench_Press', name: 'Press de Banca con Agarre Cerrado' },
  { id: 'Dips_-_Triceps_Version', name: 'Fondos de Tríceps en Paralelas' },
  { id: 'Bench_Dips', name: 'Fondos de Tríceps en Banco', equipment: ['bodyweight', 'bench'] },
  { id: 'Machine_Triceps_Extension', name: 'Extensión de Tríceps en Máquina' },
  // Bíceps
  { id: 'Barbell_Curl', name: 'Curl de Bíceps con Barra (de pie)' },
  { id: 'EZ-Bar_Curl', name: 'Curl de Bíceps con Barra Z' },
  { id: 'Dumbbell_Bicep_Curl', name: 'Curl de Bíceps con Mancuernas (de pie)' },
  { id: 'Dumbbell_Alternate_Bicep_Curl', name: 'Curl Alterno con Mancuernas' },
  { id: 'Concentration_Curls', name: 'Curl de Concentración con Mancuerna (sentado)' },
  { id: 'Preacher_Curl', name: 'Curl en Banco Scott con Barra' },
  { id: 'One_Arm_Dumbbell_Preacher_Curl', name: 'Curl en Banco Scott con Mancuerna' },
  { id: 'Machine_Preacher_Curls', name: 'Curl Predicador en Máquina' },
  { id: 'Machine_Bicep_Curl', name: 'Curl de Bíceps en Máquina' },
  { id: 'Standing_Biceps_Cable_Curl', name: 'Curl de Bíceps en Cable-Polea (de pie)' },
  { id: 'Cable_Hammer_Curls_-_Rope_Attachment', name: 'Curl Martillo en Polea con Cuerda' },
  // Antebrazo
  { id: 'Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench', name: 'Curl de Muñeca con Mancuerna' },
  { id: 'Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench', name: 'Curl de Muñeca Inverso con Mancuerna' },
  { id: 'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench', name: 'Curl de Muñeca con Barra' },
  { id: 'Reverse_Barbell_Curl', name: 'Curl Inverso con Barra', group: 'forearms' },
  { id: 'Wrist_Roller', name: 'Rodillo de Muñeca' },
  { id: 'Plate_Pinch', name: 'Pinza con Discos' },
  // Abs
  { id: 'Crunches', name: 'Abdominales (crunch)' },
  { id: 'Cable_Crunch', name: 'Crunch en Polea (de rodillas)' },
  { id: 'Ab_Crunch_Machine', name: 'Crunch Abdominal en Máquina' },
  { id: 'Hanging_Leg_Raise', name: 'Elevación de Piernas Colgado' },
  { id: 'Knee_Hip_Raise_On_Parallel_Bars', name: 'Elevación de Rodillas en Paralelas', equipment: ['bodyweight'] },
  { id: 'Plank', name: 'Plancha' },
  { id: 'Russian_Twist', name: 'Giros Rusos' },
  { id: 'Ab_Roller', name: 'Rueda Abdominal' },
  { id: 'Reverse_Crunch', name: 'Crunch Inverso' },
  { id: 'Pallof_Press', name: 'Press Pallof en Polea' },
  { id: 'Dumbbell_Side_Bend', name: 'Flexión Lateral con Mancuerna' },
  { id: 'Plate_Twist', name: 'Giros con Disco' },
  // Espalda
  { id: 'Wide-Grip_Lat_Pulldown', name: 'Jalón al Pecho con Agarre Ancho' },
  { id: 'Close-Grip_Front_Lat_Pulldown', name: 'Jalón al Pecho con Agarre Cerrado' },
  { id: 'Underhand_Cable_Pulldowns', name: 'Jalón al Pecho con Agarre Supino' },
  { id: 'Pullups', name: 'Dominadas' },
  { id: 'Chin-Up', name: 'Dominadas con Agarre Supino' },
  { id: 'Weighted_Pull_Ups', name: 'Dominadas Lastradas', equipment: ['bodyweight', 'plate'] },
  { id: 'Bent_Over_Barbell_Row', name: 'Remo con Barra (inclinado)' },
  { id: 'One-Arm_Dumbbell_Row', name: 'Remo con Mancuerna a una Mano', equipment: ['dumbbell', 'bench'] },
  { id: 'Bent_Over_Two-Dumbbell_Row', name: 'Remo con Mancuernas (inclinado)' },
  { id: 'T-Bar_Row_with_Handle', name: 'Remo en Barra T' },
  { id: 'Lying_T-Bar_Row', name: 'Remo en Barra T con Apoyo de Pecho' },
  { id: 'Seated_One-arm_Cable_Pulley_Rows', name: 'Remo a una Mano en Cable-Polea (sentado)' },
  { id: 'Leverage_Iso_Row', name: 'Remo en Máquina (sentado)' },
  { id: 'Dumbbell_Incline_Row', name: 'Remo con Mancuernas en Banco Inclinado' },
  // Lumbar
  { id: 'Barbell_Deadlift', name: 'Peso Muerto con Barra' },
  { id: 'Hyperextensions_Back_Extensions', name: 'Hiperextensiones Lumbares', equipment: ['bodyweight', 'bench'] },
  { id: 'Rack_Pulls', name: 'Peso Muerto desde Rack' },
  { id: 'Stiff_Leg_Barbell_Good_Morning', name: 'Buenos Días con Piernas Rígidas' },
  { id: 'Deficit_Deadlift', name: 'Peso Muerto con Déficit', equipment: ['barbell', 'plate'] },
  // Glúteos
  { id: 'Barbell_Hip_Thrust', name: 'Hip Thrust con Barra', equipment: ['barbell', 'bench'] },
  { id: 'Barbell_Glute_Bridge', name: 'Puente de Glúteos con Barra' },
  { id: 'One-Legged_Cable_Kickback', name: 'Patada de Glúteo en Cable-Polea' },
  { id: 'Glute_Kickback', name: 'Patada de Glúteo (peso corporal)' },
  { id: 'Pull_Through', name: 'Pull Through en Polea' },
  { id: 'Single_Leg_Glute_Bridge', name: 'Puente de Glúteos a una Pierna' },
  { id: 'Butt_Lift_Bridge', name: 'Puente de Glúteos' },
  // Cuádriceps
  { id: 'Barbell_Squat', name: 'Sentadilla con Barra' },
  { id: 'Front_Barbell_Squat', name: 'Sentadilla Frontal con Barra' },
  { id: 'Leg_Press', name: 'Prensa de Piernas' },
  { id: 'Smith_Machine_Squat', name: 'Sentadilla en Máquina Smith' },
  { id: 'Goblet_Squat', name: 'Sentadilla Goblet', equipment: ['kettlebell', 'dumbbell'] },
  { id: 'Dumbbell_Squat', name: 'Sentadilla con Mancuernas' },
  { id: 'Dumbbell_Lunges', name: 'Zancadas con Mancuernas' },
  { id: 'Barbell_Walking_Lunge', name: 'Zancadas Caminando con Barra' },
  { id: 'Dumbbell_Step_Ups', name: 'Subidas al Cajón con Mancuernas', equipment: ['dumbbell', 'bench'] },
  { id: 'Split_Squat_with_Dumbbells', name: 'Sentadilla Búlgara con Mancuernas', equipment: ['dumbbell', 'bench'] },
  { id: 'Single-Leg_Leg_Extension', name: 'Extensión de Cuádriceps a una Pierna' },
  // Isquiotibiales
  { id: 'Seated_Leg_Curl', name: 'Curl Femoral (sentado)' },
  { id: 'Standing_Leg_Curl', name: 'Curl Femoral a una Pierna (de pie)' },
  { id: 'Romanian_Deadlift', name: 'Peso Muerto Rumano con Barra' },
  { id: 'Stiff-Legged_Dumbbell_Deadlift', name: 'Peso Muerto Rumano con Mancuernas' },
  { id: 'Good_Morning', name: 'Buenos Días con Barra' },
  { id: 'Glute_Ham_Raise', name: 'Elevación Glúteo-Isquio' },
  { id: 'Sumo_Deadlift', name: 'Peso Muerto Sumo' },
  { id: 'Reverse_Hyperextension', name: 'Hiperextensión Inversa' },
  // Aductores / Abductores
  { id: 'Cable_Hip_Adduction', name: 'Aducción de Cadera en Cable-Polea', group: 'adductors' },
  { id: 'Band_Hip_Adductions', name: 'Aducción de Cadera con Banda', group: 'adductors' },
  { id: 'Plie_Dumbbell_Squat', name: 'Sentadilla Sumo con Mancuerna', group: 'adductors' },
  // Gemelos
  { id: 'Seated_Calf_Raise', name: 'Elevación de Gemelos (sentado)' },
  { id: 'Calf_Press_On_The_Leg_Press_Machine', name: 'Elevación de Gemelos en Prensa' },
  { id: 'Smith_Machine_Calf_Raise', name: 'Elevación de Gemelos en Máquina Smith' },
  { id: 'Standing_Dumbbell_Calf_Raise', name: 'Elevación de Gemelos con Mancuernas (de pie)' },
  { id: 'Donkey_Calf_Raises', name: 'Elevación de Gemelos Tipo Burro' },
  { id: 'Standing_Barbell_Calf_Raise', name: 'Elevación de Gemelos con Barra (de pie)' },
  // Cardio
  { id: 'Running_Treadmill', name: 'Correr en Cinta', group: 'cardio' },
  { id: 'Walking_Treadmill', name: 'Caminar en Cinta', group: 'cardio' },
  { id: 'Bicycling_Stationary', name: 'Bicicleta Estática', group: 'cardio' },
  { id: 'Elliptical_Trainer', name: 'Elíptica', group: 'cardio' },
  { id: 'Rowing_Stationary', name: 'Remo Ergómetro', group: 'cardio' },
  { id: 'Stairmaster', name: 'Escaladora', group: 'cardio' },
  { id: 'Rope_Jumping', name: 'Saltar a la Comba', group: 'cardio' },
  { id: 'Recumbent_Bike', name: 'Bicicleta Reclinada', group: 'cardio' },
];

function fileNameFor(id: string): string {
  return (
    id
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') + '.webp'
  );
}

function deriveEquipment(src: SourceExercise): Equipment[] {
  const list: Equipment[] = [];
  const base = EQUIPMENT_MAP[src.equipment ?? 'other'] ?? 'other';
  list.push(base);
  if (/plate/i.test(src.id) && !list.includes('plate')) list.push('plate');
  if (
    base !== 'machine' &&
    /bench|incline|decline|preacher|hip_thrust/i.test(src.id) &&
    !list.includes('bench')
  ) {
    list.push('bench');
  }
  return list;
}

function deriveGroup(src: SourceExercise): MuscleGroup {
  if (src.category === 'cardio') return 'cardio';
  const g = MUSCLE_MAP[src.primaryMuscles[0] ?? ''];
  if (!g) throw new Error(`Sin grupo para ${src.id} (${src.primaryMuscles.join(', ')})`);
  return g;
}

async function cached(name: string, url: string): Promise<Buffer> {
  const file = path.join(CACHE_DIR, name);
  if (existsSync(file)) return readFile(file);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buf);
  return buf;
}

async function processImage(src: Buffer, dest: string): Promise<void> {
  await sharp(src)
    .resize(IMAGE_SIZE, IMAGE_SIZE, { fit: 'cover', position: sharp.strategy.attention })
    // Filtro sutil: casi desaturado y algo más claro para el estilo limpio de la app.
    .modulate({ saturation: 0.15, brightness: 1.04 })
    .linear(0.86, 26) // menos contraste: se integra con el círculo gris claro
    .webp({ quality: 72, effort: 6 })
    .toFile(dest);
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  console.log('Descargando free-exercise-db…');
  const json = await cached('exercises.json', JSON_URL);
  const source = JSON.parse(json.toString('utf8')) as SourceExercise[];
  const byId = new Map(source.map((e) => [e.id, e]));

  const picks = [...ROUTINE_EXERCISES, ...CATALOG_PICKS];
  const seen = new Set<string>();
  for (const p of picks) {
    if (seen.has(p.id)) throw new Error(`Ejercicio duplicado en la selección: ${p.id}`);
    seen.add(p.id);
    if (!byId.has(p.id)) throw new Error(`No existe en free-exercise-db: ${p.id}`);
  }

  await rm(IMAGES_DIR, { recursive: true, force: true });
  await mkdir(IMAGES_DIR, { recursive: true });

  const entries = await mapLimit(picks, 8, async (pick) => {
    const src = byId.get(pick.id)!;
    const group = pick.group ?? deriveGroup(src);
    const secondary = [
      ...new Set(src.secondaryMuscles.map((m) => MUSCLE_MAP[m]).filter((m): m is MuscleGroup => !!m && m !== group)),
    ];
    const equipment = pick.equipment ?? deriveEquipment(src);
    const imagePath = src.images[0];
    let file: string | null = null;
    if (imagePath) {
      const raw = await cached(path.join('images', imagePath), `${REPO_RAW}/exercises/${imagePath}`);
      file = fileNameFor(pick.id);
      await processImage(raw, path.join(IMAGES_DIR, file));
    }
    return { id: pick.id, name: pick.name, group, secondary, equipment, file };
  });

  entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const body = JSON.stringify(entries.map(({ file, ...rest }) => ({ ...rest, file })));
  const version = createHash('sha1').update(body).digest('hex').slice(0, 12);

  const lines: string[] = [];
  lines.push('// ⚠️ Archivo generado por `scripts/build-exercise-catalog.ts`. No editar a mano.');
  lines.push('// Datos e imágenes: free-exercise-db (https://github.com/yuhonas/free-exercise-db), The Unlicense.');
  lines.push("import type { Equipment, MuscleGroup } from './domain';");
  lines.push('');
  lines.push('export type CatalogExercise = {');
  lines.push('  id: string;');
  lines.push('  name: string;');
  lines.push('  muscleGroup: MuscleGroup;');
  lines.push('  secondaryMuscles: MuscleGroup[];');
  lines.push('  equipment: Equipment[];');
  lines.push('  image: number | null;');
  lines.push('};');
  lines.push('');
  lines.push(`export const CATALOG_VERSION = '${version}';`);
  lines.push('');
  lines.push('export const CATALOG: CatalogExercise[] = [');
  for (const e of entries) {
    const image = e.file ? `require('../../assets/exercises/${e.file}')` : 'null';
    lines.push(
      `  { id: ${JSON.stringify(e.id)}, name: ${JSON.stringify(e.name)}, muscleGroup: '${e.group}', secondaryMuscles: ${JSON.stringify(e.secondary).replace(/"/g, "'")}, equipment: ${JSON.stringify(e.equipment).replace(/"/g, "'")}, image: ${image} },`,
    );
  }
  lines.push('];');
  lines.push('');
  lines.push('export const EXERCISE_IMAGES: Record<string, number> = Object.fromEntries(');
  lines.push('  CATALOG.filter((e) => e.image != null).map((e) => [e.id, e.image as number]),');
  lines.push(');');
  lines.push('');
  await writeFile(OUTPUT, lines.join('\n'), 'utf8');

  const files = await readdir(IMAGES_DIR);
  const counts = entries.reduce<Record<string, number>>((acc, e) => ((acc[e.group] = (acc[e.group] ?? 0) + 1), acc), {});
  console.log(`✓ ${entries.length} ejercicios, ${files.length} imágenes (versión ${version})`);
  console.log(counts);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
