import { useEffect, useState, type ReactNode } from 'react'
import { useFilesystemStore } from '../store/filesystem'
import { useSettingsStore } from '../store/settings'
import { automaticBackup } from '../persistence/backups'
import { reportStorageError, usePersistenceStatus } from '../persistence/database'
import { persistWindowSession, restoreWindowSession } from '../persistence/session'

let initialization: Promise<void> | null = null
function initialize(): Promise<void> {
  initialization ??= (async () => {
    await Promise.all([
      useFilesystemStore.persist.rehydrate(),
      useSettingsStore.persist.rehydrate(),
    ])
    const error = usePersistenceStatus.getState().error
    if (error) throw new Error(error)
    await restoreWindowSession()
    await automaticBackup()
  })()
  return initialization
}
export function PersistenceGate({ children }: { readonly children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const error = usePersistenceStatus((state) => state.error)
  useEffect(() => {
    if (ready) return persistWindowSession()
    return undefined
  }, [ready])
  useEffect(() => {
    let disposed = false
    void initialize()
      .then(() => {
        if (!disposed) setReady(true)
      })
      .catch((failure: unknown) => {
        reportStorageError(failure)
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
    }
  }, [])
  if (failed)
    return (
      <div className="fatal-error">
        <h1>Storage needs attention</h1>
        <p>{error}</p>
        <p>
          Allow site storage or close other workspace tabs, then retry. Existing data has not been
          cleared.
        </p>
        <button className="primary-button" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    )
  if (!ready)
    return (
      <div className="boot-screen">
        <span className="boot-mark">P.</span>
        <span className="spinner" />
        <span>Restoring workspace</span>
      </div>
    )
  return (
    <>
      {children}
      {error && (
        <div role="alert" className="storage-warning">
          Changes are in memory but could not be saved: {error}
        </div>
      )}
    </>
  )
}
