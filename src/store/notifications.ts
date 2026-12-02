import { create } from 'zustand'

export interface DesktopNotification {
  readonly id: string
  readonly title: string
  readonly message: string
  readonly timestamp: number
  readonly read: boolean
}
interface NotificationStore {
  readonly items: readonly DesktopNotification[]
  readonly toasts: readonly string[]
  readonly panelOpen: boolean
  readonly push: (title: string, message: string) => void
  readonly dismissToast: (id: string) => void
  readonly remove: (id: string) => void
  readonly clear: () => void
  readonly togglePanel: () => void
}
export const useNotificationStore = create<NotificationStore>((set) => ({
  items: [
    {
      id: 'welcome',
      title: 'Welcome home',
      message: 'A fresh desktop. A little room for possibility.',
      timestamp: Date.now(),
      read: false,
    },
  ],
  toasts: [],
  panelOpen: false,
  push: (title, message) => {
    const id = crypto.randomUUID()
    set((state) => ({
      items: [{ id, title, message, timestamp: Date.now(), read: false }, ...state.items].slice(
        0,
        50,
      ),
      toasts: [...state.toasts, id].slice(-3),
    }))
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((entry) => entry !== id) })),
  remove: (id) =>
    set((state) => ({
      items: state.items.filter((entry) => entry.id !== id),
      toasts: state.toasts.filter((entry) => entry !== id),
    })),
  clear: () => set({ items: [], toasts: [] }),
  togglePanel: () =>
    set((state) => ({
      panelOpen: !state.panelOpen,
      toasts: [],
      items: state.items.map((entry) => ({ ...entry, read: true })),
    })),
}))
