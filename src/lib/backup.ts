import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb, invalidate } from '@/db/client';

const FORMAT = 'gymtracker.backup';
const VERSION = 1;

type Row = Record<string, string | number | null>;

export type Backup = {
  format: typeof FORMAT;
  version: number;
  exportedAt: number;
  /** Ejercicios del catálogo marcados como favoritos (el catálogo no se exporta). */
  favoriteCatalogIds: string[];
  tables: {
    customExercises: Row[];
    routines: Row[];
    routineExercises: Row[];
    workouts: Row[];
    workoutSets: Row[];
    bodyMeasurements: Row[];
    settings: Row[];
  };
};

/** Ajustes internos que no viajan en la copia. */
const INTERNAL_SETTINGS = ['catalogVersion'];

export async function buildBackup(): Promise<Backup> {
  const db = getDb();
  const all = (sql: string) => db.getAllAsync<Row>(sql);
  const favorites = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM exercises WHERE is_custom = 0 AND is_favorite = 1',
  );
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: Date.now(),
    favoriteCatalogIds: favorites.map((f) => f.id),
    tables: {
      customExercises: await all('SELECT * FROM exercises WHERE is_custom = 1'),
      routines: await all('SELECT * FROM routines'),
      routineExercises: await all('SELECT * FROM routine_exercises'),
      workouts: await all('SELECT * FROM workouts WHERE ended_at IS NOT NULL'),
      workoutSets: await all(
        'SELECT s.* FROM workout_sets s JOIN workouts w ON w.id = s.workout_id WHERE w.ended_at IS NOT NULL',
      ),
      bodyMeasurements: await all('SELECT * FROM body_measurements'),
      settings: (await all('SELECT * FROM settings')).filter((r) => !INTERNAL_SETTINGS.includes(String(r.key))),
    },
  };
}

/** Exporta a un .json y abre la hoja de compartir del sistema. */
export async function exportBackup(): Promise<void> {
  const backup = await buildBackup();
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const file = new File(Paths.cache, `gymtracker-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Copia de seguridad de GymTracker' });
}

export function parseBackup(text: string): Backup {
  const data = JSON.parse(text) as Partial<Backup>;
  if (data.format !== FORMAT || typeof data.version !== 'number' || !data.tables) {
    throw new Error('El archivo no es una copia de seguridad de GymTracker.');
  }
  if (data.version > VERSION) throw new Error('La copia es de una versión más reciente de la app.');
  return data as Backup;
}

/** Elige un archivo y lo lee. Devuelve null si se cancela. */
export async function pickBackup(): Promise<Backup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  return parseBackup(await readText(result.assets[0].uri));
}

async function readText(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch {
    // En Expo Go la caché copiada puede quedar fuera del ámbito de permisos de File.
    const res = await fetch(uri);
    return res.text();
  }
}

const COLUMN = /^[a-z_]+$/;

async function insertRows(db: SQLiteDatabase, table: string, rows: Row[]) {
  for (const row of rows) {
    const cols = Object.keys(row).filter((c) => COLUMN.test(c));
    if (!cols.length) continue;
    await db.runAsync(
      `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map((c) => row[c] ?? null),
    );
  }
}

/** Sustituye rutinas, historial, medidas, ejercicios personalizados y ajustes por los de la copia. */
export async function restoreBackup(backup: Backup): Promise<void> {
  const db = getDb();
  const t = backup.tables;
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync(`
      DELETE FROM workout_sets;
      DELETE FROM workouts;
      DELETE FROM routine_exercises;
      DELETE FROM routines;
      DELETE FROM body_measurements;
      DELETE FROM exercises WHERE is_custom = 1;
      UPDATE exercises SET is_favorite = 0;
    `);
    await insertRows(txn, 'exercises', t.customExercises ?? []);
    for (const id of backup.favoriteCatalogIds ?? []) {
      await txn.runAsync('UPDATE exercises SET is_favorite = 1 WHERE id = ?', id);
    }
    // Descarta filas que apunten a ejercicios que ya no existen (p. ej. catálogo cambiado).
    const known = new Set((await txn.getAllAsync<{ id: string }>('SELECT id FROM exercises')).map((r) => r.id));
    const valid = (rows: Row[] | undefined) => (rows ?? []).filter((r) => known.has(String(r.exercise_id)));
    await insertRows(txn, 'routines', t.routines ?? []);
    await insertRows(txn, 'routine_exercises', valid(t.routineExercises));
    await insertRows(txn, 'workouts', t.workouts ?? []);
    await insertRows(txn, 'workout_sets', valid(t.workoutSets));
    await insertRows(txn, 'body_measurements', t.bodyMeasurements ?? []);
    await insertRows(
      txn,
      'settings',
      (t.settings ?? []).filter((r) => !INTERNAL_SETTINGS.includes(String(r.key))),
    );
    // Evita que el seed vuelva a crear las rutinas por defecto si la copia no tenía ninguna.
    await txn.runAsync(
      `INSERT INTO settings (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'`,
    );
  });
  invalidate();
}
