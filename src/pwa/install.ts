import { create } from 'zustand'
import { flushWrites, usePersistenceStatus } from '../persistence/database'

interface InstallEvent extends Event {
  readonly prompt: () => Promise<void>
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>
}
function isInstallEvent(event: Event): event is InstallEvent {
  return (
    'prompt' in event &&
    typeof event.prompt === 'function' &&
    'userChoice' in event &&
    event.userChoice instanceof Promise
  )
}
interface InstallState {
  readonly prompt: InstallEvent | null
  readonly installed: boolean
  readonly offlineReady: boolean
  readonly updateAvailable: boolean
  readonly update: (() => Promise<void>) | null
  readonly error: string | null
}
export const useInstallStore = create<InstallState>(() => ({
  prompt: null,
  installed: false,
  offlineReady: false,
  updateAvailable: false,
  update: null,
  error: null,
}))
let registered = false
export function initializePwa(): () => void {
  const media = window.matchMedia('(display-mode: standalone)')
  const updateInstalled = (): void => useInstallStore.setState({ installed: media.matches })
  const installPrompt = (event: Event): void => {
    if (isInstallEvent(event)) {
      event.preventDefault()
      useInstallStore.setState({ prompt: event })
    }
  }
  const installed = (): void => useInstallStore.setState({ prompt: null, installed: true })
  updateInstalled()
  const controlled = (): void => {
    if (navigator.serviceWorker?.controller) useInstallStore.setState({ offlineReady: true })
  }
  if ('serviceWorker' in navigator) {
    controlled()
    navigator.serviceWorker.addEventListener('controllerchange', controlled)
  }
  window.addEventListener('beforeinstallprompt', installPrompt)
  window.addEventListener('appinstalled', installed)
  media.addEventListener('change', updateInstalled)
  if (
    import.meta.env.PROD &&
    'serviceWorker' in navigator &&
    !window.pratapsetuNative &&
    !registered
  ) {
    registered = true
    void import('workbox-window')
      .then(({ Workbox }) => {
        const worker = new Workbox(`${import.meta.env.BASE_URL}sw.js`, {
          scope: import.meta.env.BASE_URL,
        })
        let reloadAfterActivation = false
        worker.addEventListener('installed', (event) => {
          if (!event.isUpdate) useInstallStore.setState({ offlineReady: true })
        })
        worker.addEventListener('waiting', () =>
          useInstallStore.setState({ updateAvailable: true }),
        )
        worker.addEventListener('controlling', () => {
          useInstallStore.setState({ offlineReady: true })
          if (reloadAfterActivation) window.location.reload()
        })
        useInstallStore.setState({
          update: async () => {
            await flushWrites()
            if (usePersistenceStatus.getState().error)
              throw new Error('Save or export your changes before updating')
            const registration = await navigator.serviceWorker.getRegistration(
              import.meta.env.BASE_URL,
            )
            if (!registration?.waiting) throw new Error('No update is currently waiting')
            reloadAfterActivation = true
            worker.messageSkipWaiting()
          },
        })
        return worker.register()
      })
      .catch((error: unknown) => {
        registered = false
        useInstallStore.setState({
          error: error instanceof Error ? error.message : 'Offline support unavailable',
        })
      })
  }
  return () => {
    window.removeEventListener('beforeinstallprompt', installPrompt)
    window.removeEventListener('appinstalled', installed)
    media.removeEventListener('change', updateInstalled)
    if ('serviceWorker' in navigator)
      navigator.serviceWorker.removeEventListener('controllerchange', controlled)
  }
}
export async function installApplication(): Promise<void> {
  const event = useInstallStore.getState().prompt
  if (!event) return
  await event.prompt()
  const choice = await event.userChoice
  useInstallStore.setState({ prompt: null, installed: choice.outcome === 'accepted' })
}
