import { describe, expect, it } from 'vitest'
import { seedFiles } from '../filesystem/seed'
import { migrateFilesystem } from './filesystem'
import type { FileNode } from '../types'

const legacyNote: FileNode = {
  id: 'ideas',
  name: 'Ideas & thoughts.txt',
  parentId: 'documents',
  modified: '2026-11-28T10:00:00Z',
  color: 'yellow',
  kind: 'file',
  format: 'text',
  size: '2 KB',
  content: 'Things worth making',
}

describe('developer reference library migration', () => {
  it('replaces unchanged starter notes and adds developer knowledge', () => {
    const { nodes } = migrateFilesystem({ nodes: [legacyNote] })
    expect(nodes.find((node) => node.id === 'ideas')?.name).toBe('TypeScript essentials.txt')
    expect(nodes.some((node) => node.name === 'Web security.txt')).toBe(true)
    expect(nodes.some((node) => node.name === 'Ideas & thoughts.txt')).toBe(false)
  })
  it('preserves customized and user-created notes', () => {
    const edited = {
      ...legacyNote,
      modified: '2026-12-01T10:00:00Z',
      content: 'My own implementation notes',
    }
    const custom = { ...edited, id: 'custom-note', name: 'Team decisions.txt' }
    const { nodes } = migrateFilesystem({ nodes: [edited, custom] })
    expect(nodes.find((node) => node.id === edited.id)).toEqual(edited)
    expect(nodes.find((node) => node.id === custom.id)).toEqual(custom)
  })
  it('validates stored nodes and falls back safely', () => {
    expect(migrateFilesystem(null).nodes).toEqual(seedFiles)
    expect(migrateFilesystem({ nodes: [null, { kind: 'file' }] }).nodes).toEqual(seedFiles)
  })
})
