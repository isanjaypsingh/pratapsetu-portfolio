import { beforeEach, describe, expect, it } from 'vitest'
import { constrainBounds, resizeBounds, useWindowStore, type ResizeDirection } from './windows'
import { ancestors, useFilesystemStore } from './filesystem'
import { seedFiles } from '../filesystem/seed'
import { migratePreferences, useSettingsStore } from './settings'

beforeEach(() => {
  useWindowStore.setState({ windows: [], activeId: null, nextZ: 10 })
  useFilesystemStore.setState({ nodes: seedFiles })
})

describe('window lifecycle', () => {
  it('snaps, restores original geometry, and cycles through minimized windows', () => {
    const store = useWindowStore.getState()
    const first = store.open('finder')
    const bounds = useWindowStore.getState().windows[0]?.bounds
    store.snap(first, 'left')
    expect(useWindowStore.getState().windows[0]).toMatchObject({
      mode: 'snapped',
      snapPosition: 'left',
      bounds: { x: 0, width: 720 },
    })
    store.snap(first, 'top-right')
    expect(useWindowStore.getState().windows[0]?.bounds.x).toBe(720)
    store.restore(first)
    expect(useWindowStore.getState().windows[0]?.bounds).toEqual(bounds)
    const second = store.open('terminal')
    store.minimize(second)
    store.cycle()
    expect(useWindowStore.getState().activeId).toBe(second)
    expect(useWindowStore.getState().windows.find((entry) => entry.id === second)?.minimized).toBe(
      false,
    )
  })
  it('switches documents in a single Notes window and preserves its geometry', () => {
    const store = useWindowStore.getState()
    const id = store.open('notes', 'ideas')
    store.setBounds(id, { x: 120, y: 80, width: 720, height: 480 })
    store.minimize(id)
    expect(store.open('notes', 'security')).toBe(id)
    expect(store.open('notes')).toBe(id)
    const state = useWindowStore.getState()
    expect(state.windows.filter((entry) => entry.appId === 'notes')).toHaveLength(1)
    expect(state.windows[0]).toMatchObject({
      resourceId: 'security',
      minimized: false,
      bounds: { x: 120, y: 80, width: 720, height: 480 },
    })
    expect(state.activeId).toBe(id)
  })
  it('reuses an app window, restores minimized windows, and manages focus', () => {
    const store = useWindowStore.getState()
    const finder = store.open('finder')
    const terminal = store.open('terminal')
    store.minimize(terminal)
    expect(useWindowStore.getState().activeId).toBe(finder)
    expect(store.open('terminal')).toBe(terminal)
    expect(useWindowStore.getState().windows).toHaveLength(2)
    expect(
      useWindowStore.getState().windows.find((entry) => entry.id === terminal)?.minimized,
    ).toBe(false)
    store.close(terminal)
    expect(useWindowStore.getState().activeId).toBe(finder)
  })
  it('preserves normal bounds across maximize and fullscreen', () => {
    const id = useWindowStore.getState().open('finder')
    const original = useWindowStore.getState().windows[0]?.bounds
    useWindowStore.getState().toggleMode(id, 'maximized')
    useWindowStore.getState().toggleMode(id, 'fullscreen')
    useWindowStore.getState().toggleMode(id, 'fullscreen')
    expect(useWindowStore.getState().windows[0]?.bounds).toEqual(original)
  })
  it('keeps dragged windows inside the usable screen', () => {
    const bounds = constrainBounds({ x: -300, y: -400, width: 9000, height: 8000 })
    expect(bounds.x).toBe(0)
    expect(bounds.y).toBe(34)
    expect(bounds.width).toBeLessThan(1440)
  })
})

describe('filesystem integrity', () => {
  it('rejects moving folders into their descendants', () => {
    expect(useFilesystemStore.getState().move(['documents'], 'projects')).toBe(false)
    expect(
      ancestors(useFilesystemStore.getState().nodes, 'projects').map((entry) => entry.id),
    ).toEqual(['home', 'documents', 'projects'])
  })
  it('creates uniquely named folders and moves files', () => {
    const store = useFilesystemStore.getState()
    store.createFolder('documents')
    store.createFolder('documents')
    expect(
      useFilesystemStore.getState().nodes.some((entry) => entry.name === 'Untitled folder 2'),
    ).toBe(true)
    expect(store.move(['ideas'], 'desktop')).toBe(true)
    expect(
      useFilesystemStore.getState().nodes.find((entry) => entry.id === 'ideas')?.parentId,
    ).toBe('desktop')
  })
})

describe('window resizing', () => {
  const bounds = { x: 200, y: 120, width: 700, height: 500 }
  it('resizes every edge and corner without moving the opposite edge', () => {
    const directions: readonly ResizeDirection[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
    for (const direction of directions) {
      const resized = resizeBounds(bounds, direction, 20, 15)
      expect(resized.x).toBe(direction.includes('w') ? 220 : 200)
      expect(resized.y).toBe(direction.includes('n') ? 135 : 120)
      expect(resized.width).toBe(
        direction.includes('e') ? 720 : direction.includes('w') ? 680 : 700,
      )
      expect(resized.height).toBe(
        direction.includes('s') ? 515 : direction.includes('n') ? 485 : 500,
      )
    }
  })
  it('clamps at minimum size while preserving the bottom-right anchor', () => {
    const resized = resizeBounds(bounds, 'nw', 9000, 9000)
    expect(resized).toEqual({ x: 560, y: 360, width: 340, height: 260 })
    expect(resized.x + resized.width).toBe(bounds.x + bounds.width)
    expect(resized.y + resized.height).toBe(bounds.y + bounds.height)
  })
  it('keeps resizing inside the usable screen', () => {
    const topLeft = resizeBounds(bounds, 'nw', -9000, -9000)
    const bottomRight = resizeBounds(bounds, 'se', 9000, 9000)
    expect(topLeft.x).toBe(0)
    expect(topLeft.y).toBe(34)
    expect(bottomRight.x + bottomRight.width).toBeLessThanOrEqual(1440)
    expect(bottomRight.y + bottomRight.height).toBeLessThanOrEqual(836)
  })
  it('ignores geometry changes while a window is maximized', () => {
    const store = useWindowStore.getState()
    const id = store.open('finder')
    store.toggleMode(id, 'maximized')
    const previous = useWindowStore.getState().windows[0]?.bounds
    store.setBounds(id, bounds)
    expect(useWindowStore.getState().windows[0]?.bounds).toEqual(previous)
  })
})

describe('dock preferences', () => {
  it('updates previous wallpaper IDs while preserving later dock customization', () => {
    expect(
      migratePreferences(
        { wallpaper: 'previous-landscape', autoHideDock: false, appearance: 'dark' },
        1,
      ),
    ).toMatchObject({ wallpaper: 'meadow', autoHideDock: false, appearance: 'dark' })
  })
  it('auto-hides by default and migrates existing preferences without losing customization', () => {
    expect(useSettingsStore.getState().autoHideDock).toBe(true)
    expect(
      migratePreferences({ appearance: 'dark', volume: 42, autoHideDock: false }),
    ).toMatchObject({
      appearance: 'dark',
      volume: 42,
      autoHideDock: true,
    })
  })
})
