import { useFilesystemStore } from '../store/filesystem'
import { useSettingsStore } from '../store/settings'
import {
  allRecords,
  deleteRecord,
  flushWrites,
  queueWrite,
  readRecord,
  writeRecord,
  writeRecords,
} from './database'
import { allRevisions } from './revisions'
import { backupSchema, parseBackup, type WorkspaceBackup } from './schema'

export interface SavedBackup {
  readonly id: string
  readonly backup: WorkspaceBackup
}
export async function snapshot(label: string): Promise<WorkspaceBackup> {
  await flushWrites()
  return backupSchema.parse({
    product: 'PratapSetu',
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    label,
    files: useFilesystemStore.getState().nodes,
    preferences: useSettingsStore.getState(),
    revisions: await allRevisions(),
  })
}
export async function listBackups(): Promise<readonly SavedBackup[]> {
  const records = await allRecords<unknown>()
  return records
    .flatMap(([key, value]) => {
      const result = backupSchema.safeParse(value)
      return typeof key === 'string' && key.startsWith('backup:') && result.success
        ? [{ id: key, backup: result.data }]
        : []
    })
    .sort((left, right) => right.backup.createdAt.localeCompare(left.backup.createdAt))
}
export async function createBackup(label = 'Manual backup'): Promise<string> {
  const backup = await snapshot(label)
  const id = `backup:${crypto.randomUUID()}`
  await queueWrite(() => writeRecord(id, backup))
  const backups = await listBackups()
  await Promise.all(backups.slice(10).map((entry) => deleteRecord(entry.id)))
  return id
}
export async function restoreBackup(text: string): Promise<void> {
  const backup = parseBackup(text)
  await createBackup('Before restore')
  await queueWrite(async () => {
    const grouped = new Map<string, WorkspaceBackup['revisions']>()
    for (const revision of backup.revisions)
      grouped.set(revision.fileId, [...(grouped.get(revision.fileId) ?? []), revision])
    const records: [string, unknown][] = [
      ['pratapsetu-files-v2', JSON.stringify({ state: { nodes: backup.files }, version: 2 })],
      ['pratapsetu-preferences-v2', JSON.stringify({ state: backup.preferences, version: 2 })],
    ]
    for (const [fileId, revisions] of grouped)
      records.push([`revisions:${fileId}`, revisions.slice(0, 40)])
    await writeRecords(records)
  })
  useFilesystemStore.getState().replaceNodes(backup.files)
  useSettingsStore.getState().update(backup.preferences)
  await flushWrites()
}
export async function automaticBackup(): Promise<void> {
  const previous = await readRecord<string>('last-auto-backup')
  if (previous && Date.now() - Date.parse(previous) < 86400000) return
  await createBackup('Automatic daily backup')
  await writeRecord('last-auto-backup', new Date().toISOString())
}
export function downloadText(name: string, content: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
