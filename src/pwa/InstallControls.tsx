import { Download, RefreshCw, WifiOff } from 'lucide-react'
import { installApplication, useInstallStore } from './install'
import { useNotificationStore } from '../store/notifications'

export function InstallControls() {
  const state = useInstallStore()
  return (
    <section className="install-controls" aria-label="Installation and offline support">
      <h3>
        <Download size={17} />
        Install & offline
      </h3>
      <div className="tools-actions">
        <button
          className="secondary-button"
          disabled={!state.prompt || state.installed}
          onClick={() => {
            void installApplication().catch((error: unknown) =>
              useNotificationStore
                .getState()
                .push(
                  'Installation unavailable',
                  error instanceof Error ? error.message : 'Browser declined installation',
                ),
            )
          }}
        >
          <Download size={14} />
          {state.installed ? 'Installed' : 'Install PratapSetu'}
        </button>
        {state.updateAvailable && (
          <button
            className="secondary-button"
            onClick={() => {
              void state
                .update?.()
                .catch((error: unknown) =>
                  useNotificationStore
                    .getState()
                    .push(
                      'Update postponed',
                      error instanceof Error ? error.message : 'Update unavailable',
                    ),
                )
            }}
          >
            <RefreshCw size={14} />
            Update & reload
          </button>
        )}
      </div>
      <p className="device-note">
        <WifiOff size={12} />{' '}
        {state.offlineReady
          ? 'Offline workspace ready on this device.'
          : import.meta.env.DEV
            ? 'Offline support is available in production builds.'
            : 'Offline files become available after the service worker finishes caching.'}
      </p>
      {!state.prompt && !state.installed && (
        <p className="device-note">
          Installation depends on browser support. Use the browser installation action or Add to
          Home Screen when available.
        </p>
      )}
      {state.error && (
        <p role="alert" className="device-error">
          {state.error}
        </p>
      )}
    </section>
  )
}
