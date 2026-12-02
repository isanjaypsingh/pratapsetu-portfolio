import { create } from 'zustand'
import type { AppId, Bounds, DesktopWindow, SnapPosition } from '../types'

const titles: Record<AppId, string> = {
  finder: 'Finder',
  terminal: 'Terminal',
  settings: 'System Settings',
  safari: 'Safari',
  notes: 'Notes',
  photos: 'Photos',
  music: 'Music',
  calendar: 'Calendar',
  about: 'About PratapSetu',
  editor: 'Code Editor',
}
const initialBounds: Bounds = { x: 250, y: 155, width: 940, height: 590 }
const viewport = () => ({
  width: typeof window === 'undefined' ? 1440 : window.innerWidth,
  height: typeof window === 'undefined' ? 900 : window.innerHeight,
})

export function constrainBounds(bounds: Bounds): Bounds {
  const screen = viewport()
  const width = Math.min(Math.max(340, bounds.width), screen.width - 16)
  const height = Math.min(Math.max(260, bounds.height), screen.height - 98)
  return {
    width,
    height,
    x: Math.max(0, Math.min(bounds.x, screen.width - width)),
    y: Math.max(34, Math.min(bounds.y, screen.height - height - 64)),
  }
}

export type ResizeDirection = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'

export function snappedBounds(position: SnapPosition): Bounds {
  const screen = viewport()
  const height = screen.height - 98
  if (screen.width < 700 || height < 520) return { x: 0, y: 34, width: screen.width, height }
  const quarter = position.includes('-')
  const width = Math.floor(screen.width / 2)
  return {
    x: position.includes('right') ? width : 0,
    y: 34 + (position.startsWith('bottom') ? Math.floor(height / 2) : 0),
    width: position.includes('right') ? screen.width - width : width,
    height: quarter ? Math.floor(height / 2) : height,
  }
}

export function resizeBounds(
  bounds: Bounds,
  direction: ResizeDirection,
  dx: number,
  dy: number,
): Bounds {
  const screen = viewport()
  const maxWidth = screen.width - 16
  const maxHeight = screen.height - 98
  const minWidth = Math.min(340, maxWidth)
  const minHeight = Math.min(260, maxHeight)
  let left = bounds.x
  let top = bounds.y
  let right = bounds.x + bounds.width
  let bottom = bounds.y + bounds.height
  if (direction.includes('w'))
    left = Math.max(0, right - maxWidth, Math.min(left + dx, right - minWidth))
  if (direction.includes('e'))
    right = Math.min(screen.width, left + maxWidth, Math.max(right + dx, left + minWidth))
  if (direction.includes('n'))
    top = Math.max(34, bottom - maxHeight, Math.min(top + dy, bottom - minHeight))
  if (direction.includes('s'))
    bottom = Math.min(screen.height - 64, top + maxHeight, Math.max(bottom + dy, top + minHeight))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

interface WindowStore {
  readonly windows: readonly DesktopWindow[]
  readonly activeId: string | null
  readonly nextZ: number
  readonly open: (appId: AppId, resourceId?: string) => string
  readonly focus: (id: string) => void
  readonly close: (id: string) => void
  readonly minimize: (id: string) => void
  readonly toggleMode: (id: string, mode: 'maximized' | 'fullscreen') => void
  readonly setBounds: (id: string, bounds: Bounds) => void
  readonly fitViewport: () => void
  readonly snap: (id: string, position: SnapPosition) => void
  readonly restore: (id: string) => void
  readonly cycle: (direction?: 1 | -1) => void
}

export const useWindowStore = create<WindowStore>((set, get) => ({
  windows: [],
  activeId: null,
  nextZ: 10,
  open: (appId, resourceId) => {
    const state = get()
    const existing = state.windows.find(
      (entry) =>
        entry.appId === appId &&
        (appId === 'notes' || appId === 'editor' || entry.resourceId === (resourceId ?? null)),
    )
    if (existing) {
      if ((appId === 'notes' || appId === 'editor') && resourceId !== undefined) {
        set((current) => ({
          windows: current.windows.map((entry) =>
            entry.id === existing.id ? { ...entry, resourceId } : entry,
          ),
        }))
      }
      state.focus(existing.id)
      return existing.id
    }
    const id = crypto.randomUUID()
    const offset = (state.windows.length % 6) * 28
    const bounds = constrainBounds({
      ...initialBounds,
      x: initialBounds.x + offset,
      y: initialBounds.y + offset,
      ...(appId === 'terminal' ? { width: 740, height: 470 } : {}),
      ...(appId === 'settings' ? { width: 820, height: 580 } : {}),
      ...(appId === 'about' ? { width: 420, height: 460 } : {}),
    })
    set({
      windows: [
        ...state.windows,
        {
          id,
          appId,
          title: titles[appId],
          bounds,
          restoreBounds: null,
          mode: 'normal',
          snapPosition: null,
          minimized: false,
          zIndex: state.nextZ,
          resourceId: resourceId ?? null,
        },
      ],
      activeId: id,
      nextZ: state.nextZ + 1,
    })
    return id
  },
  focus: (id) =>
    set((state) => ({
      activeId: id,
      nextZ: state.nextZ + 1,
      windows: state.windows.map((entry) =>
        entry.id === id ? { ...entry, minimized: false, zIndex: state.nextZ } : entry,
      ),
    })),
  close: (id) =>
    set((state) => {
      const windows = state.windows.filter((entry) => entry.id !== id)
      return {
        windows,
        activeId:
          state.activeId === id
            ? ([...windows]
                .filter((entry) => !entry.minimized)
                .sort((left, right) => right.zIndex - left.zIndex)[0]?.id ?? null)
            : state.activeId,
      }
    }),
  minimize: (id) =>
    set((state) => ({
      windows: state.windows.map((entry) =>
        entry.id === id ? { ...entry, minimized: true } : entry,
      ),
      activeId:
        state.activeId === id
          ? ([...state.windows]
              .filter((entry) => entry.id !== id && !entry.minimized)
              .sort((left, right) => right.zIndex - left.zIndex)[0]?.id ?? null)
          : state.activeId,
    })),
  toggleMode: (id, mode) =>
    set((state) => ({
      windows: state.windows.map((entry) => {
        if (entry.id !== id) return entry
        if (entry.mode === mode)
          return {
            ...entry,
            mode: 'normal',
            snapPosition: null,
            bounds: constrainBounds(entry.restoreBounds ?? initialBounds),
            restoreBounds: null,
          }
        const screen = viewport()
        return {
          ...entry,
          mode,
          snapPosition: null,
          restoreBounds: entry.restoreBounds ?? entry.bounds,
          bounds: {
            x: 0,
            y: 32,
            width: screen.width,
            height: screen.height - (mode === 'fullscreen' ? 32 : 110),
          },
        }
      }),
    })),
  snap: (id, position) => {
    set((state) => ({
      windows: state.windows.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              mode: 'snapped',
              snapPosition: position,
              bounds: snappedBounds(position),
              restoreBounds: entry.restoreBounds ?? entry.bounds,
            }
          : entry,
      ),
    }))
    get().focus(id)
  },
  restore: (id) =>
    set((state) => ({
      windows: state.windows.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              mode: 'normal',
              snapPosition: null,
              bounds: constrainBounds(entry.restoreBounds ?? entry.bounds),
              restoreBounds: null,
            }
          : entry,
      ),
    })),
  cycle: (direction = 1) => {
    const state = get()
    if (state.windows.length === 0) return
    const index = state.windows.findIndex((entry) => entry.id === state.activeId)
    const next = state.windows[(index + direction + state.windows.length) % state.windows.length]
    if (next) state.focus(next.id)
  },
  setBounds: (id, bounds) =>
    set((state) => ({
      windows: state.windows.map((entry) =>
        entry.id === id && entry.mode === 'normal'
          ? { ...entry, bounds: constrainBounds(bounds) }
          : entry,
      ),
    })),
  fitViewport: () =>
    set((state) => ({
      windows: state.windows.map((entry) => {
        if (entry.mode === 'normal') return { ...entry, bounds: constrainBounds(entry.bounds) }
        if (entry.mode === 'snapped' && entry.snapPosition)
          return { ...entry, bounds: snappedBounds(entry.snapPosition) }
        const screen = viewport()
        return {
          ...entry,
          bounds: {
            x: 0,
            y: 32,
            width: screen.width,
            height: screen.height - (entry.mode === 'fullscreen' ? 32 : 110),
          },
        }
      }),
    })),
}))
