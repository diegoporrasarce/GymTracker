import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { syncCatalog } from './repos/exercises';
import { migrate } from './schema';
import { seedIfEmpty } from './seed';

// Nombre propio para no chocar con bases de datos de otros proyectos que compartan slug en Expo Go.
export const DATABASE_NAME = 'gymtracker-data.db';

let db: SQLiteDatabase | null = null;

export function getDb(): SQLiteDatabase {
  if (!db) db = openDatabaseSync(DATABASE_NAME);
  return db;
}

let initPromise: Promise<void> | null = null;

/** Migraciones + sincronización del catálogo + seed (idempotente). */
export function initDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const database = getDb();
      await migrate(database);
      await syncCatalog(database);
      await seedIfEmpty(database);
    })().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

// --- Invalidación sencilla: las pantallas se suscriben y recargan tras escribir ---
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function invalidate(): void {
  listeners.forEach((l) => l());
}
