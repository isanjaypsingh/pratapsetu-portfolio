import { z } from 'zod'
import { constrainBounds, useWindowStore } from '../store/windows'
import { useFilesystemStore } from '../store/filesystem'
import { queueWrite, readRecord, reportStorageError, writeRecord } from './database'

const bounds = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().min(1).max(20000),
  height: z.number().min(1).max(20000),
})
const windowSchema = z.object({
  id: z.string().min(1),
  appId: z.enum([
    'finder',
    'terminal',
    'settings',
    'safari',
    'notes',
    'photos',
    'music',
    'calendar',
    'about',
    'editor',
  ]),
  title: z.string().max(100),
  bounds,
  restoreBounds: bounds.nullable(),
  mode: z.enum(['normal', 'maximized', 'fullscreen', 'snapped']),
  snapPosition: z
    .enum(['left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'])
    .nullable()
    .default(null),
  minimized: z.boolean(),
  zIndex: z.number().finite(),
  resourceId: z.string().nullable(),
})
export const sessionSchema = z.object({
  schemaVersion: z.literal(1),
  windows: z.array(windowSchema).max(50),
  activeId: z.string().nullable(),
})

export function applyWindowSession(value: unknown): boolean {
  const result = sessionSchema.safeParse(value)
  if (!result.success) return false
  const seen = new Set<string>()
  const singleton = new Set<string>()
  const fileIds = new Set(useFilesystemStore.getState().nodes.map((node) => node.id))
  const windows = result.data.windows
    .filter((entry) => {
      if (
        seen.has(entry.id) ||
        ((entry.appId === 'notes' || entry.appId === 'editor') && singleton.has(entry.appId))
      )
        return false
      seen.add(entry.id)
      singleton.add(entry.appId)
      return true
    })
    .map((entry, index) => ({
      ...entry,
      bounds: constrainBounds(entry.bounds),
      zIndex: index + 10,
      resourceId:
        ['finder', 'notes', 'editor', 'photos'].includes(entry.appId) &&
        entry.resourceId !== null &&
        !fileIds.has(entry.resourceId)
          ? null
          : entry.resourceId,
    }))
  const activeId = windows.some((entry) => entry.id === result.data.activeId && !entry.minimized)
    ? result.data.activeId
    : (windows.filter((entry) => !entry.minimized).at(-1)?.id ?? null)
  useWindowStore.setState({ windows, activeId, nextZ: windows.length + 11 })
  useWindowStore.getState().fitViewport()
  return true
}
export async function restoreWindowSession(): Promise<void> {
  const stored = await readRecord<unknown>('window-session')
  if (stored !== undefined) applyWindowSession(stored)
}
export function saveWindowSession(): Promise<void> {
  const { windows, activeId } = useWindowStore.getState()
  const snapshot = sessionSchema.parse({
    schemaVersion: 1,
    windows: [...windows].sort((left, right) => left.zIndex - right.zIndex),
    activeId,
  })
  return queueWrite(() => writeRecord('window-session', snapshot))
}
export function persistWindowSession(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const save = (): void => {
    if (timer) clearTimeout(timer)
    timer = null
    void saveWindowSession().catch(reportStorageError)
  }
  const unsubscribe = useWindowStore.subscribe(() => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(save, 200)
  })
  const visibility = (): void => {
    if (document.visibilityState === 'hidden') save()
  }
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', visibility)
  save()
  return () => {
    unsubscribe()
    if (timer) clearTimeout(timer)
    window.removeEventListener('pagehide', save)
    document.removeEventListener('visibilitychange', visibility)
    save()
  }
}
