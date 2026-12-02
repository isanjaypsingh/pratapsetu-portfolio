import { allRecords, queueWrite, readRecord, reportStorageError, writeRecord } from './database'
import { revisionSchema, type FileRevision } from './schema'
import type { FileNode } from '../types'

export async function listRevisions(fileId: string): Promise<readonly FileRevision[]> {
  const stored = await readRecord<unknown>(`revisions:${fileId}`)
  const parsed = revisionSchema.array().safeParse(stored ?? [])
  return parsed.success ? parsed.data : []
}
export function checkpoint(node: FileNode, reason: FileRevision['reason'] = 'edit'): Promise<void> {
  if (node.kind !== 'file' || (node.format !== 'text' && node.format !== 'pdf'))
    return Promise.resolve()
  return queueWrite(async () => {
    const revisions = await listRevisions(node.id)
    const latest = revisions[0]
    if (
      latest?.content === node.content ||
      (reason === 'edit' && latest && Date.now() - Date.parse(latest.createdAt) < 30000)
    )
      return
    const revision: FileRevision = {
      id: crypto.randomUUID(),
      fileId: node.id,
      name: node.name,
      content: node.content,
      createdAt: new Date().toISOString(),
      reason,
    }
    await writeRecord(`revisions:${node.id}`, [revision, ...revisions].slice(0, 40))
  }).catch(reportStorageError)
}
export async function allRevisions(): Promise<readonly FileRevision[]> {
  const records = await allRecords<unknown>()
  return records
    .filter(([key]) => typeof key === 'string' && key.startsWith('revisions:'))
    .flatMap(([, value]) => {
      const result = revisionSchema.array().safeParse(value)
      return result.success ? result.data : []
    })
}
