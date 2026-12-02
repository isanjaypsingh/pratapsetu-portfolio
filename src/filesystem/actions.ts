import { useWindowStore } from '../store/windows'
import { useFilesystemStore } from '../store/filesystem'
import type { FileNode } from '../types'
import { isCodeFile } from './localFiles'

export function openNode(node: FileNode): void {
  const open = useWindowStore.getState().open
  if (node.kind === 'folder') {
    open('finder', node.id)
    return
  }
  open(node.format === 'image' ? 'photos' : isCodeFile(node.name) ? 'editor' : 'notes', node.id)
}

export function resolvePath(path: string, cwd: string): FileNode | undefined {
  const { nodes } = useFilesystemStore.getState()
  if (path === '~' || path === '/Users/sanjay' || path === '/')
    return nodes.find((entry) => entry.id === 'home')
  const normalized = path.replace(/^\/Users\/sanjay\/?/, '~/')
  let current = normalized.startsWith('/') || normalized.startsWith('~') ? 'home' : cwd
  for (const part of normalized
    .split('/')
    .filter((segment) => segment && segment !== '~' && segment !== '.')) {
    if (part === '..') {
      current = nodes.find((entry) => entry.id === current)?.parentId ?? 'home'
      continue
    }
    const next = nodes.find(
      (entry) => entry.parentId === current && entry.name.toLowerCase() === part.toLowerCase(),
    )
    if (!next) return undefined
    current = next.id
  }
  return nodes.find((entry) => entry.id === current)
}
