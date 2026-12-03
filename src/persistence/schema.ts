import { z } from 'zod'
import { assetUrl } from '../lib/assetUrl'

const base = {
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(240),
  parentId: z.string().nullable(),
  modified: z.string().datetime({ offset: true }),
  color: z.string().max(40),
}
export const fileNodeSchema = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('folder') }),
  z.object({
    ...base,
    kind: z.literal('file'),
    format: z.enum(['text', 'image', 'pdf', 'audio']),
    size: z.string().max(40),
    content: z.string().max(10_000_000),
  }),
])
export const preferencesSchema = z.object({
  appearance: z.enum(['light', 'dark', 'auto']),
  wallpaper: z.enum(['meadow', 'coast', 'mountains']),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  dockSize: z.number().min(36).max(64),
  magnification: z.boolean(),
  autoHideDock: z.boolean(),
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  showDesktopIcons: z.boolean(),
  dynamicWallpaper: z.boolean(),
  volume: z.number().min(0).max(100),
  brightness: z.number().min(30).max(100),
})
export const revisionSchema = z.object({
  id: z.string(),
  fileId: z.string(),
  name: z.string(),
  content: z.string().max(10_000_000),
  createdAt: z.string().datetime(),
  reason: z.enum(['edit', 'save', 'restore']),
})
export const backupSchema = z
  .object({
    product: z.literal('PratapSetu'),
    schemaVersion: z.literal(1),
    createdAt: z.string().datetime(),
    label: z.string().max(120),
    files: z.array(fileNodeSchema).max(10000),
    preferences: preferencesSchema,
    revisions: z.array(revisionSchema).max(10000),
  })
  .superRefine((backup, context) => {
    const nodes = new Map(backup.files.map((node) => [node.id, node]))
    if (nodes.size !== backup.files.length)
      context.addIssue({ code: 'custom', message: 'Duplicate file IDs' })
    for (const id of [
      'home',
      'desktop',
      'documents',
      'downloads',
      'pictures',
      'projects',
      'trash',
    ]) {
      if (nodes.get(id)?.kind !== 'folder')
        context.addIssue({ code: 'custom', message: `Missing required folder: ${id}` })
    }
    for (const node of backup.files) {
      if (node.parentId !== null && nodes.get(node.parentId)?.kind !== 'folder')
        context.addIssue({ code: 'custom', message: `Invalid parent for ${node.name}` })
      const visited = new Set<string>()
      let current: typeof node | undefined = node
      while (current) {
        if (visited.has(current.id)) {
          context.addIssue({ code: 'custom', message: 'Folder cycle detected' })
          break
        }
        visited.add(current.id)
        current = current.parentId === null ? undefined : nodes.get(current.parentId)
      }
      if (
        node.kind === 'file' &&
        (node.format === 'image' || node.format === 'audio') &&
        !assetUrl(node.content).startsWith(assetUrl('/wallpapers/')) &&
        !/^data:(image\/(png|jpeg|webp|avif)|audio\/(mpeg|wav|ogg));base64,/i.test(node.content)
      )
        context.addIssue({ code: 'custom', message: `Unsafe media URL for ${node.name}` })
    }
  })
export type WorkspaceBackup = z.infer<typeof backupSchema>
export type FileRevision = z.infer<typeof revisionSchema>

export function parseBackup(text: string): WorkspaceBackup {
  if (text.length > 50_000_000) throw new Error('Backup exceeds the 50 MB limit')
  const value: unknown = JSON.parse(text)
  return backupSchema.parse(value)
}
