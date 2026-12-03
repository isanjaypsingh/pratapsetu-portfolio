import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { seedFiles } from '../filesystem/seed'
import type { FileNode } from '../types'
import { createMigratingStorage } from './storage'
import { checkpoint } from '../persistence/revisions'
import { reportStorageError } from '../persistence/database'
import { assetUrl } from '../lib/assetUrl'

interface FilesystemStore {
  readonly nodes: readonly FileNode[]
  readonly move: (ids: readonly string[], targetId: string) => boolean
  readonly createFolder: (parentId: string) => string
  readonly updateContent: (id: string, content: string) => void
  readonly rename: (id: string, name: string) => void
  readonly addNodes: (nodes: readonly FileNode[]) => void
  readonly replaceNodes: (nodes: readonly FileNode[]) => void
  readonly createTextFile: (name: string, parentId?: string) => string
}

function isFileNode(value: unknown): value is FileNode {
  if (typeof value !== 'object' || value === null) return false
  if (
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !('name' in value) ||
    typeof value.name !== 'string' ||
    !('parentId' in value) ||
    (value.parentId !== null && typeof value.parentId !== 'string') ||
    !('modified' in value) ||
    typeof value.modified !== 'string' ||
    !('color' in value) ||
    typeof value.color !== 'string' ||
    !('kind' in value)
  )
    return false
  if (value.kind === 'folder') return true
  return (
    value.kind === 'file' &&
    'format' in value &&
    (value.format === 'text' ||
      value.format === 'image' ||
      value.format === 'pdf' ||
      value.format === 'audio') &&
    'size' in value &&
    typeof value.size === 'string' &&
    'content' in value &&
    typeof value.content === 'string'
  )
}

const starterNames: Readonly<Record<string, string>> = {
  readme: 'Read me.txt',
  ideas: 'Ideas & thoughts.txt',
  design: 'Design system.txt',
  weekend: 'Weekend plans.txt',
  'welcome-download': 'Getting started.txt',
}

export function migrateFilesystem(persisted: unknown): { readonly nodes: readonly FileNode[] } {
  if (
    typeof persisted !== 'object' ||
    persisted === null ||
    !('nodes' in persisted) ||
    !Array.isArray(persisted.nodes)
  )
    return { nodes: seedFiles }
  const candidates: readonly unknown[] = persisted.nodes
  const nodes = candidates.filter(isFileNode).map((node) => {
    const replacement = seedFiles.find((entry) => entry.id === node.id)
    if (!replacement) return node
    if (
      node.kind === 'file' &&
      node.modified === replacement.modified &&
      node.name === starterNames[node.id]
    )
      return replacement
    if (
      node.kind === 'file' &&
      node.format === 'image' &&
      node.id === 'landscape' &&
      replacement.kind === 'file' &&
      assetUrl(node.content).startsWith(assetUrl('/wallpapers/'))
    )
      return { ...node, name: replacement.name, content: replacement.content }
    return node
  })
  const existing = new Set(nodes.map((node) => node.id))
  return { nodes: [...nodes, ...seedFiles.filter((node) => !existing.has(node.id))] }
}

export function ancestors(nodes: readonly FileNode[], id: string): readonly FileNode[] {
  const path: FileNode[] = []
  let node = nodes.find((entry) => entry.id === id)
  const visited = new Set<string>()
  while (node && !visited.has(node.id)) {
    visited.add(node.id)
    path.unshift(node)
    node = nodes.find((entry) => entry.id === node?.parentId)
  }
  return path
}

export const useFilesystemStore = create<FilesystemStore>()(
  persist(
    (set, get) => ({
      nodes: seedFiles,
      createTextFile: (name, parentId = 'projects') => {
        const cleaned = name.trim()
        if (!cleaned || cleaned.length > 240 || /[\\/\0]/.test(cleaned))
          throw new Error('Choose a valid file name without path separators')
        const id = crypto.randomUUID()
        set((state) => ({
          nodes: [
            ...state.nodes,
            {
              id,
              name: cleaned,
              parentId,
              kind: 'file',
              format: 'text',
              content: '',
              size: '0 KB',
              color: 'blue',
              modified: new Date().toISOString(),
            },
          ],
        }))
        return id
      },
      move: (ids, targetId) => {
        const { nodes } = get()
        const target = nodes.find((entry) => entry.id === targetId)
        if (
          target?.kind !== 'folder' ||
          ancestors(nodes, targetId).some((entry) => ids.includes(entry.id))
        )
          return false
        set({
          nodes: nodes.map((entry) =>
            ids.includes(entry.id) && entry.parentId !== null
              ? { ...entry, parentId: targetId }
              : entry,
          ),
        })
        return true
      },
      createFolder: (parentId) => {
        const id = crypto.randomUUID()
        const siblings = get().nodes.filter((entry) => entry.parentId === parentId)
        let name = 'Untitled folder'
        let suffix = 2
        while (siblings.some((entry) => entry.name === name)) {
          name = `Untitled folder ${suffix}`
          suffix += 1
        }
        set((state) => ({
          nodes: [
            ...state.nodes,
            {
              id,
              name,
              parentId,
              kind: 'folder',
              color: 'blue',
              modified: new Date().toISOString(),
            },
          ],
        }))
        return id
      },
      updateContent: (id, content) => {
        const previous = get().nodes.find((node) => node.id === id)
        if (previous && typeof indexedDB !== 'undefined') void checkpoint(previous)
        set((state) => ({
          nodes: state.nodes.map((entry) =>
            entry.id === id && entry.kind === 'file'
              ? { ...entry, content, modified: new Date().toISOString() }
              : entry,
          ),
        }))
      },
      addNodes: (nodes) => set((state) => ({ nodes: [...state.nodes, ...nodes] })),
      replaceNodes: (nodes) => set({ nodes }),
      rename: (id, name) =>
        set((state) => ({
          nodes: state.nodes.map((entry) =>
            entry.id === id && name.trim() ? { ...entry, name: name.trim() } : entry,
          ),
        })),
    }),
    {
      name: 'pratapsetu-files-v2',
      version: 2,
      skipHydration: true,
      onRehydrateStorage: () => (_state, error) => {
        if (error) reportStorageError(error)
      },
      storage: createMigratingStorage<{ readonly nodes: readonly FileNode[] }>('-files-v1'),
      partialize: (state) => ({ nodes: state.nodes }),
      migrate: migrateFilesystem,
    },
  ),
)
