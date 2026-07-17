import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { preferencesStorage } from '@/services/storage';

export type ThemePreference = 'system' | 'dark' | 'light';
interface Preferences {
  theme: ThemePreference;
  background: string;
  motion: boolean;
  selectedSemester: number | null;
  setTheme(theme: ThemePreference): void;
  setBackground(background: string): void;
  setMotion(motion: boolean): void;
  setSemester(id: number | null): void;
}
const backgrounds = new Set([
  'none',
  'night',
  'train',
  'valley',
  'planet',
  'aurora',
  'ocean',
  'ember',
  'forest',
  'violet',
]);
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      theme: 'dark',
      background: 'none',
      motion: true,
      selectedSemester: null,
      setTheme: (theme) => set({ theme }),
      setBackground: (background) => {
        if (backgrounds.has(background)) set({ background });
      },
      setMotion: (motion) => set({ motion }),
      setSemester: (selectedSemester) => set({ selectedSemester }),
    }),
    {
      name: 'appearance',
      version: 1,
      storage: createJSONStorage(() => ({
        getItem: (key) => preferencesStorage.getString(key) ?? null,
        setItem: (key, value) => {
          preferencesStorage.set(key, value);
        },
        removeItem: (key) => {
          preferencesStorage.remove(key);
        },
      })),
      partialize: ({ theme, background, motion }) => ({ theme, background, motion }),
      merge: (persisted, current) => {
        const value = persisted as Partial<Preferences> | undefined;
        return {
          ...current,
          theme:
            value?.theme && ['system', 'dark', 'light'].includes(value.theme)
              ? value.theme
              : 'dark',
          background:
            value?.background && backgrounds.has(value.background) ? value.background : 'none',
          motion: typeof value?.motion === 'boolean' ? value.motion : true,
        };
      },
    },
  ),
);
