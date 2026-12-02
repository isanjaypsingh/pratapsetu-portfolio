import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createMigratingStorage } from './storage'
import { reportStorageError } from '../persistence/database'

export type WallpaperId = 'meadow' | 'coast' | 'mountains'
export interface Preferences {
  readonly appearance: 'light' | 'dark' | 'auto'
  readonly wallpaper: WallpaperId
  readonly accent: string
  readonly dockSize: number
  readonly magnification: boolean
  readonly autoHideDock: boolean
  readonly reducedMotion: boolean
  readonly highContrast: boolean
  readonly showDesktopIcons: boolean
  readonly dynamicWallpaper: boolean
  readonly volume: number
  readonly brightness: number
}
interface SettingsStore extends Preferences {
  readonly update: (patch: Partial<Preferences>) => void
  readonly reset: () => void
}
const defaults: Preferences = {
  appearance: 'light',
  wallpaper: 'meadow',
  accent: '#087df0',
  dockSize: 52,
  magnification: true,
  autoHideDock: true,
  reducedMotion: false,
  highContrast: false,
  showDesktopIcons: true,
  dynamicWallpaper: false,
  volume: 65,
  brightness: 100,
}

export function migratePreferences(persisted: unknown, previousVersion = 0): Preferences {
  const previous = typeof persisted === 'object' && persisted !== null ? persisted : {}
  const wallpaper =
    'wallpaper' in previous &&
    (previous.wallpaper === 'meadow' ||
      previous.wallpaper === 'coast' ||
      previous.wallpaper === 'mountains')
      ? previous.wallpaper
      : defaults.wallpaper
  return {
    ...defaults,
    ...previous,
    wallpaper,
    autoHideDock:
      previousVersion > 0 &&
      'autoHideDock' in previous &&
      typeof previous.autoHideDock === 'boolean'
        ? previous.autoHideDock
        : true,
  }
}

export const useSettingsStore = create<SettingsStore>()(
  persist((set) => ({ ...defaults, update: (patch) => set(patch), reset: () => set(defaults) }), {
    name: 'pratapsetu-preferences-v2',
    version: 2,
    skipHydration: true,
    onRehydrateStorage: () => (_state, error) => {
      if (error) reportStorageError(error)
    },
    storage: createMigratingStorage<Preferences>('-preferences-v1'),
    partialize: (state): Preferences => state,
    migrate: migratePreferences,
  }),
)
