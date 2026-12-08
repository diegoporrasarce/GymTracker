import { getDb, invalidate } from '../client';
import { DEFAULT_SETTINGS, type Settings } from '../types';

export async function loadSettings(): Promise<Settings> {
  const rows = await getDb().getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    switch (key) {
      case 'units':
        if (value === 'kg' || value === 'lb') s.units = value;
        break;
      case 'defaultRest':
        s.defaultRest = Number(value) || DEFAULT_SETTINGS.defaultRest;
        break;
      case 'weightIncrement':
        s.weightIncrement = Number(value) || DEFAULT_SETTINGS.weightIncrement;
        break;
      case 'theme':
        if (value === 'system' || value === 'light' || value === 'dark') s.theme = value;
        break;
    }
  }
  return s;
}

export async function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    String(value),
  );
  invalidate();
}
