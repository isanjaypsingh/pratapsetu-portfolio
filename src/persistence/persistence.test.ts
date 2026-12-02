import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { seedFiles } from '../filesystem/seed'
import { useSettingsStore } from '../store/settings'
import { checkpoint, listRevisions } from './revisions'
import { clearRecords, readRecord, writeRecord } from './database'
import { backupSchema, parseBackup } from './schema'

beforeEach(async () => {
  await clearRecords()
})
describe('durable storage and backup contracts', () => {
  it('round-trips records in IndexedDB', async () => {
    await writeRecord('test-record', { value: 'durable' })
    expect(await readRecord('test-record')).toEqual({ value: 'durable' })
  })
  it('validates backup data and rejects cycles and duplicates', () => {
    const backup = {
      product: 'PratapSetu',
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      label: 'Test',
      files: seedFiles,
      preferences: useSettingsStore.getState(),
      revisions: [],
    }
    expect(parseBackup(JSON.stringify(backup)).files).toHaveLength(seedFiles.length)
    expect(backupSchema.safeParse({ ...backup, files: [...seedFiles, seedFiles[0]] }).success).toBe(
      false,
    )
    expect(
      backupSchema.safeParse({
        ...backup,
        files: seedFiles.map((node) =>
          node.id === 'documents' ? { ...node, parentId: 'projects' } : node,
        ),
      }).success,
    ).toBe(false)
    expect(() => parseBackup('{broken')).toThrow()
  })
  it('stores recoverable checkpoints and deduplicates unchanged contents', async () => {
    const node = seedFiles.find((entry) => entry.id === 'ideas')
    if (!node) throw new Error('Missing fixture')
    await checkpoint(node, 'save')
    await checkpoint(node, 'save')
    expect(await listRevisions(node.id)).toHaveLength(1)
    expect((await listRevisions(node.id))[0]?.content).toContain('TypeScript essentials')
  })
})
