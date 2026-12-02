import { createJSONStorage } from 'zustand/middleware'
import {
  deleteRecord,
  queueWrite,
  readRecord,
  reportStorageError,
  writeRecord,
} from '../persistence/database'

export function createMigratingStorage<Value>(legacySuffix: string) {
  return createJSONStorage<Value>(() => {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is unavailable')
    const storage = window.localStorage
    return {
      getItem: async (name: string): Promise<string | null> => {
        const durable = await readRecord<string>(name).catch((error: unknown) => {
          reportStorageError(error)
          throw error
        })
        if (durable !== undefined) return durable
        const current = storage.getItem(name)
        const previousKey = Object.keys(storage).find((key) => key.endsWith(legacySuffix))
        const previous = current ?? (previousKey ? storage.getItem(previousKey) : null)
        if (previous !== null) await writeRecord(name, previous)
        return previous
      },
      setItem: (name: string, value: string): Promise<void> =>
        queueWrite(() => writeRecord(name, value)).catch(reportStorageError),
      removeItem: (name: string): Promise<void> =>
        queueWrite(() => deleteRecord(name)).catch(reportStorageError),
    }
  })
}
