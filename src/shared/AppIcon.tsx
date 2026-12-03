import type { AppId, FileNode } from '../types'
import { FileText, FileImage, FileAudio, File, Folder } from 'lucide-react'
import { getApp } from '../app/registry'
import { cn } from './utils'
import { assetUrl } from '../lib/assetUrl'

export function AppIcon({ id, size = 48 }: { readonly id: AppId; readonly size?: number }) {
  const { icon: Icon } = getApp(id)
  return (
    <span
      aria-hidden="true"
      className={cn('app-icon', `app-${id}`)}
      style={{ width: size, height: size }}
    >
      <Icon size={size * 0.48} strokeWidth={1.6} />
    </span>
  )
}

export function FolderIcon({
  color = 'blue',
  size = 60,
}: {
  readonly color?: string
  readonly size?: number
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('folder-icon', `folder-${color}`)}
      style={{ width: size, height: size * 0.76 }}
    >
      <Folder size={size} strokeWidth={0.9} fill="currentColor" />
    </span>
  )
}

export function FileIcon({ node, size = 60 }: { readonly node: FileNode; readonly size?: number }) {
  if (node.kind === 'folder') return <FolderIcon color={node.color} size={size} />
  if (node.format === 'image')
    return (
      <span className="image-file" style={{ width: size, height: size * 0.8 }}>
        <img src={assetUrl(node.content)} alt="" draggable={false} loading="lazy" />
      </span>
    )
  const Icon =
    node.format === 'text'
      ? FileText
      : node.format === 'audio'
        ? FileAudio
        : node.format === 'pdf'
          ? File
          : FileImage
  return (
    <span
      aria-hidden="true"
      className={cn('document-icon', `document-${node.format}`)}
      style={{ width: size * 0.72, height: size * 0.88 }}
    >
      <Icon size={size * 0.4} strokeWidth={1.3} />
      <b>{node.format === 'pdf' ? 'PDF' : 'TXT'}</b>
    </span>
  )
}
