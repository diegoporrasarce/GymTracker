import { create } from 'zustand';

import { loadSettings, saveSetting } from '@/db/repos/settings';
import { DEFAULT_SETTINGS, type Settings } from '@/db/types';

type SettingsState = Settings & {
  loaded: boolean;
  load: () => Promise<void>;
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
};

export const useSettings = create<SettingsState>((set) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    const s = await loadSettings();
    set({ ...s, loaded: true });
  },
  set: async (key, value) => {
    set({ [key]: value } as Partial<SettingsState>);
    await saveSetting(key, value);
  },
}));
