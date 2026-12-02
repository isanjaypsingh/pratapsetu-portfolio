import { create } from 'zustand'
import type { AppId } from '../types'

interface DockStore {
  readonly pinned: readonly AppId[]
  readonly togglePin: (id: AppId) => void
}
export const useDockStore = create<DockStore>((set) => ({
  pinned: ['finder', 'safari', 'photos', 'notes', 'calendar', 'music', 'terminal', 'settings'],
  togglePin: (id) =>
    set((state) => ({
      pinned: state.pinned.includes(id)
        ? state.pinned.filter((entry) => entry !== id)
        : [...state.pinned, id],
    })),
}))
