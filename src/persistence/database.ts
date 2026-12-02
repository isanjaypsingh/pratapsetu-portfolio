import { clear, createStore, del, entries, get, set, setMany } from 'idb-keyval'
import { create } from 'zustand'

const database = createStore('pratapsetu-workspace', 'records')
export const usePersistenceStatus = create<{ readonly error: string | null }>(() => ({
  error: null,
}))
export function reportStorageError(error: unknown): void {
  usePersistenceStatus.setState({
    error: error instanceof Error ? error.message : 'Browser storage failed',
  })
}
export const readRecord = <Value>(key: string): Promise<Value | undefined> =>
  get<Value>(key, database)
export const writeRecord = <Value>(key: string, value: Value): Promise<void> =>
  set(key, value, database)
export const deleteRecord = (key: string): Promise<void> => del(key, database)
export const clearRecords = (): Promise<void> => clear(database)
export const writeRecords = (records: readonly (readonly [string, unknown])[]): Promise<void> =>
  setMany(
    records.map(([key, value]) => [key, value]),
    database,
  )
export const allRecords = <Value>(): Promise<[IDBValidKey, Value][]> =>
  entries<IDBValidKey, Value>(database)
let pending: Promise<void> = Promise.resolve()
export function queueWrite(action: () => Promise<void>): Promise<void> {
  const task = pending.then(action)
  pending = task.catch(reportStorageError)
  return task
}
export const flushWrites = (): Promise<void> => pending
