import { useSyncExternalStore } from 'react'

const query = '(prefers-color-scheme: dark)'
const subscribe = (callback: () => void): (() => void) => {
  const media = window.matchMedia(query)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const snapshot = (): boolean => window.matchMedia(query).matches
export const useSystemAppearance = (): boolean =>
  useSyncExternalStore(subscribe, snapshot, () => false)
