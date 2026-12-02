import { beforeEach, expect, it } from 'vitest'
import { useNotificationStore } from './notifications'

beforeEach(() => useNotificationStore.setState({ items: [], toasts: [], panelOpen: false }))
it('bounds the toast queue, keeps history and marks notifications read', () => {
  const store = useNotificationStore.getState()
  for (let index = 0; index < 6; index += 1) store.push(`Item ${index}`, 'A notification')
  expect(useNotificationStore.getState().toasts).toHaveLength(3)
  expect(useNotificationStore.getState().items).toHaveLength(6)
  store.togglePanel()
  expect(useNotificationStore.getState().toasts).toHaveLength(0)
  expect(useNotificationStore.getState().items.every((entry) => entry.read)).toBe(true)
  store.clear()
  expect(useNotificationStore.getState().items).toHaveLength(0)
})
