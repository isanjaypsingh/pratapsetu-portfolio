import { useDeferredValue, useRef, useState, type DragEvent } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Cloud,
  Columns3,
  Download,
  Ellipsis,
  Folder,
  Grid2X2,
  HardDrive,
  Heart,
  House,
  LayoutList,
  Monitor,
  Search,
  Share,
  Trash2,
  FileText,
  Image,
  X,
} from 'lucide-react'
import { useFilesystemStore, ancestors } from '../store/filesystem'
import { useWindowStore } from '../store/windows'
import { useNotificationStore } from '../store/notifications'
import { FileIcon } from '../shared/AppIcon'
import { IconButton, Menu } from '../shared/ui'
import { cn } from '../shared/utils'
import { openNode } from '../filesystem/actions'
import type { AppProps, FileNode } from '../types'
import { useDeviceStore } from '../store/device'

type ViewMode = 'grid' | 'list' | 'columns'
const favorites = [
  { id: 'recents', label: 'Recents', icon: Clock3 },
  { id: 'home', label: 'sanjay', icon: House },
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'pictures', label: 'Pictures', icon: Image },
]

function VirtualList({
  items,
  selected,
  select,
  open,
  onDrop,
}: {
  readonly items: readonly FileNode[]
  readonly selected: readonly string[]
  readonly select: (id: string, multiple: boolean) => void
  readonly open: (node: FileNode) => void
  readonly onDrop: (event: DragEvent, id: string) => void
}) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => ref.current,
    estimateSize: () => 40,
    overscan: 8,
  })
  return (
    <div className="file-list-wrap" ref={ref} role="group" aria-label="Files list">
      <div className="list-header">
        <span>Name</span>
        <span>Date Modified</span>
        <span>Size</span>
        <span>Kind</span>
      </div>
      <div style={{ height: virtual.getTotalSize(), position: 'relative' }}>
        {virtual.getVirtualItems().map((row) => {
          const node = items[row.index]
          if (!node) return null
          return (
            <button
              type="button"
              className={cn('file-list-row', selected.includes(node.id) && 'selected')}
              key={node.id}
              style={{ transform: `translateY(${row.start}px)`, height: row.size }}
              onClick={(event) => select(node.id, event.metaKey || event.ctrlKey || event.shiftKey)}
              onDoubleClick={() => open(node)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') open(node)
              }}
              draggable
              onDragStart={(event) =>
                event.dataTransfer.setData(
                  'text/plain',
                  selected.includes(node.id) ? selected.join(',') : node.id,
                )
              }
              onDragOver={(event) => {
                if (node.kind === 'folder') event.preventDefault()
              }}
              onDrop={(event) => onDrop(event, node.id)}
            >
              <span>
                <FileIcon node={node} size={25} />
                {node.name}
              </span>
              <span>{new Date(node.modified).toLocaleDateString()}</span>
              <span>{node.kind === 'file' ? node.size : '--'}</span>
              <span>{node.kind === 'folder' ? 'Folder' : node.format.toUpperCase()}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function Finder({ resourceId }: AppProps) {
  const nodes = useFilesystemStore((state) => state.nodes)
  const storage = useDeviceStore((state) => state.storage)
  const storageLabel =
    storage.quotaBytes !== null && storage.usedBytes !== null
      ? `${(Math.max(0, storage.quotaBytes - storage.usedBytes) / 1024 ** 3).toFixed(1)} GB origin quota remaining`
      : 'Storage estimate unavailable'
  const storagePercent =
    storage.quotaBytes !== null && storage.quotaBytes > 0 && storage.usedBytes !== null
      ? Math.min(100, (storage.usedBytes / storage.quotaBytes) * 100)
      : 0
  const [history, setHistory] = useState<readonly string[]>([resourceId ?? 'documents'])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [view, setView] = useState<ViewMode>('grid')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [selected, setSelected] = useState<readonly string[]>([])
  const [sort, setSort] = useState<'name' | 'modified'>('name')
  const [preview, setPreview] = useState(false)
  const currentId = history[historyIndex] ?? 'documents'
  const folder = nodes.find((entry) => entry.id === currentId)
  const currentName = currentId === 'recents' ? 'Recents' : (folder?.name ?? 'Documents')
  const items = nodes
    .filter((entry) =>
      deferredQuery
        ? entry.name.toLowerCase().includes(deferredQuery.toLowerCase()) &&
          entry.parentId !== null &&
          entry.parentId !== 'trash'
        : currentId === 'recents'
          ? entry.kind === 'file' && entry.parentId !== 'trash'
          : entry.parentId === currentId,
    )
    .sort((left, right) =>
      left.kind !== right.kind
        ? left.kind === 'folder'
          ? -1
          : 1
        : sort === 'name'
          ? left.name.localeCompare(right.name)
          : right.modified.localeCompare(left.modified),
    )
  const navigate = (id: string): void => {
    setHistory([...history.slice(0, historyIndex + 1), id])
    setHistoryIndex(historyIndex + 1)
    setSelected([])
    setQuery('')
  }
  const select = (id: string, multiple: boolean): void =>
    setSelected((state) =>
      multiple
        ? state.includes(id)
          ? state.filter((entry) => entry !== id)
          : [...state, id]
        : [id],
    )
  const open = (node: FileNode): void => {
    if (node.kind === 'folder') navigate(node.id)
    else openNode(node)
  }
  const drop = (event: DragEvent, id: string): void => {
    event.preventDefault()
    event.stopPropagation()
    const success = useFilesystemStore
      .getState()
      .move(event.dataTransfer.getData('text/plain').split(','), id)
    if (success)
      useNotificationStore
        .getState()
        .push('Files moved', 'Your files are right where you need them.')
  }
  const selectedNode = nodes.find((entry) => entry.id === selected[0])
  const newFolder = (): void => {
    const id = useFilesystemStore
      .getState()
      .createFolder(currentId === 'recents' ? 'documents' : currentId)
    setSelected([id])
  }

  return (
    <div className="finder-app">
      <aside className="finder-sidebar">
        <div className="sidebar-group-label">Favorites</div>
        {favorites.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={cn('sidebar-item', currentId === id && 'active')}
            onClick={() => navigate(id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => drop(event, id)}
          >
            <Icon size={16} />
            <span>{label}</span>
            {id === 'downloads' && <span className="sidebar-count">1</span>}
          </button>
        ))}
        <div className="sidebar-group-label">iCloud</div>
        <button className="sidebar-item" onClick={() => navigate('home')}>
          <Cloud size={16} />
          iCloud Drive
        </button>
        <div className="sidebar-group-label">Locations</div>
        <button className="sidebar-item" onClick={() => navigate('home')}>
          <HardDrive size={16} />
          PratapSetu Drive
        </button>
        <button
          className={cn('sidebar-item', currentId === 'trash' && 'active')}
          onClick={() => navigate('trash')}
        >
          <Trash2 size={16} />
          Trash
        </button>
        <div className="sidebar-group-label">Tags</div>
        {[
          { label: 'Work', color: '#f3695e', id: 'projects' },
          { label: 'Personal', color: '#b986df', id: 'personal' },
          { label: 'Inspiration', color: '#eab85b', id: 'inspiration' },
        ].map((tag) => (
          <button
            key={tag.label}
            className="sidebar-item tag-item"
            onClick={() => navigate(tag.id)}
          >
            <span style={{ background: tag.color }} />
            {tag.label}
          </button>
        ))}
        <div className="sidebar-bottom">
          <span className="storage-meter">
            <i style={{ width: `${storagePercent}%` }} />
          </span>
          <span title="Browser origin storage estimate, not device disk space">{storageLabel}</span>
        </div>
      </aside>
      <section className="finder-main" aria-label="File browser">
        <div className="finder-toolbar">
          <div className="toolbar-navigation">
            <IconButton
              label="Go back"
              disabled={historyIndex === 0}
              onClick={() => {
                setHistoryIndex(historyIndex - 1)
                setSelected([])
              }}
            >
              <ChevronLeft size={19} />
            </IconButton>
            <IconButton
              label="Go forward"
              disabled={historyIndex === history.length - 1}
              onClick={() => {
                setHistoryIndex(historyIndex + 1)
                setSelected([])
              }}
            >
              <ChevronRight size={19} />
            </IconButton>
          </div>
          <h2>{currentName}</h2>
          <div className="toolbar-spacer" />
          <div className="view-segment" role="group" aria-label="File view">
            {(
              [
                { mode: 'grid', icon: Grid2X2 },
                { mode: 'list', icon: LayoutList },
                { mode: 'columns', icon: Columns3 },
              ] satisfies readonly { readonly mode: ViewMode; readonly icon: typeof Grid2X2 }[]
            ).map(({ mode, icon: Icon }) => (
              <IconButton
                key={mode}
                label={`${mode[0]?.toUpperCase()}${mode.slice(1)} view`}
                aria-pressed={view === mode}
                className={view === mode ? 'active' : ''}
                onClick={() => setView(mode)}
              >
                <Icon size={16} />
              </IconButton>
            ))}
          </div>
          <span className="toolbar-separator" />
          <Menu
            label="Sort files"
            items={[
              { label: 'Name', checked: sort === 'name', action: () => setSort('name') },
              {
                label: 'Date Modified',
                checked: sort === 'modified',
                action: () => setSort('modified'),
              },
            ]}
          >
            <ArrowUpDown size={16} />
          </Menu>
          <IconButton
            label="Share selected file"
            disabled={selected.length === 0}
            onClick={() => {
              if (selectedNode) {
                void navigator.clipboard
                  ?.writeText(selectedNode.name)
                  .then(() =>
                    useNotificationStore.getState().push('Copied to clipboard', selectedNode.name),
                  )
                  .catch(() =>
                    useNotificationStore
                      .getState()
                      .push('Sharing unavailable', 'Clipboard access was not allowed.'),
                  )
              }
            }}
          >
            <Share size={16} />
          </IconButton>
          <Menu
            label="More file actions"
            align="end"
            items={[
              { label: 'New Folder', action: newFolder },
              {
                label: 'Open in Code Editor',
                disabled: selectedNode?.kind !== 'file' || selectedNode.format !== 'text',
                action: () => {
                  if (selectedNode) useWindowStore.getState().open('editor', selectedNode.id)
                },
              },
              {
                label: 'Import files and backups...',
                action: () => {
                  useWindowStore.getState().open('settings', 'workspace')
                },
              },
              { label: 'Show Preview', checked: preview, action: () => setPreview(!preview) },
              {
                label: 'Move to Trash',
                disabled: selected.length === 0,
                action: () => {
                  useFilesystemStore.getState().move(selected, 'trash')
                  setSelected([])
                },
              },
            ]}
          >
            <Ellipsis size={18} />
          </Menu>
        </div>
        <div className="finder-search-row">
          <div className="folder-description">
            <Folder size={13} />
            <span>
              {currentId === 'documents'
                ? 'A place for your next big thing.'
                : `${items.length} items in ${currentName}`}
            </span>
          </div>
          <label className="finder-search">
            <Search size={14} />
            <input
              aria-label="Search files"
              placeholder="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={12} />
              </button>
            )}
          </label>
        </div>
        <div
          className="finder-body"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => drop(event, currentId)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'a') {
              event.preventDefault()
              setSelected(items.map((entry) => entry.id))
            }
            if (event.key === 'Backspace' && (event.metaKey || event.ctrlKey)) {
              useFilesystemStore.getState().move(selected, 'trash')
              setSelected([])
            }
            if (event.key === ' ' && selectedNode) {
              event.preventDefault()
              setPreview(!preview)
            }
          }}
        >
          {view === 'list' ? (
            <VirtualList
              items={items}
              selected={selected}
              select={select}
              open={open}
              onDrop={drop}
            />
          ) : view === 'columns' ? (
            <div className="finder-columns">
              <div className="finder-column">
                {nodes
                  .filter((entry) => entry.parentId === folder?.parentId && entry.kind === 'folder')
                  .map((entry) => (
                    <button
                      key={entry.id}
                      className={cn(entry.id === currentId && 'selected')}
                      onClick={() => navigate(entry.id)}
                    >
                      <FileIcon node={entry} size={22} />
                      {entry.name}
                      <ChevronRight size={13} />
                    </button>
                  ))}
              </div>
              <div className="finder-column">
                {items.map((entry) => (
                  <button
                    key={entry.id}
                    className={cn(selected.includes(entry.id) && 'selected')}
                    onClick={() => select(entry.id, false)}
                    onDoubleClick={() => open(entry)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') open(entry)
                    }}
                  >
                    <FileIcon node={entry} size={24} />
                    {entry.name}
                    {entry.kind === 'folder' && <ChevronRight size={13} />}
                  </button>
                ))}
              </div>
              <div className="column-preview">
                {selectedNode ? (
                  <>
                    <FileIcon node={selectedNode} size={90} />
                    <b>{selectedNode.name}</b>
                    <span>{selectedNode.kind === 'folder' ? 'Folder' : selectedNode.size}</span>
                    <button className="secondary-button" onClick={() => open(selectedNode)}>
                      Open
                    </button>
                  </>
                ) : (
                  <span>Select a file</span>
                )}
              </div>
            </div>
          ) : (
            <div className="file-grid">
              {items.map((entry) => (
                <button
                  type="button"
                  className={cn('file-grid-item', selected.includes(entry.id) && 'selected')}
                  key={entry.id}
                  onClick={(event) =>
                    select(entry.id, event.metaKey || event.ctrlKey || event.shiftKey)
                  }
                  onDoubleClick={() => open(entry)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') open(entry)
                  }}
                  draggable
                  onDragStart={(event) =>
                    event.dataTransfer.setData(
                      'text/plain',
                      selected.includes(entry.id) ? selected.join(',') : entry.id,
                    )
                  }
                  onDragOver={(event) => {
                    if (entry.kind === 'folder') event.preventDefault()
                  }}
                  onDrop={(event) => drop(event, entry.id)}
                >
                  <span className="file-icon-wrap">
                    <FileIcon node={entry} size={66} />
                  </span>
                  <span className="file-name">{entry.name}</span>
                  <span className="file-meta">
                    {entry.kind === 'folder'
                      ? `${nodes.filter((child) => child.parentId === entry.id).length} items`
                      : entry.size}
                  </span>
                </button>
              ))}
            </div>
          )}
          {items.length === 0 && (
            <div className="empty-state">
              <Folder size={42} strokeWidth={1} />
              <h3>{query ? 'No matching files' : 'A little room for something new'}</h3>
              <span>{query ? 'Try a different search.' : 'This folder is empty.'}</span>
            </div>
          )}
          {preview && selectedNode && (
            <aside className="quick-preview">
              <IconButton label="Close preview" onClick={() => setPreview(false)}>
                <X size={15} />
              </IconButton>
              <FileIcon node={selectedNode} size={100} />
              <h3>{selectedNode.name}</h3>
              {selectedNode.kind === 'file' && selectedNode.format === 'text' && (
                <p>{selectedNode.content}</p>
              )}
              <button className="secondary-button" onClick={() => open(selectedNode)}>
                Open {selectedNode.kind === 'folder' ? 'Folder' : 'File'}
              </button>
            </aside>
          )}
        </div>
        <footer className="finder-footer">
          <div className="breadcrumbs">
            <HardDrive size={12} />
            {ancestors(nodes, currentId).map((entry) => (
              <span key={entry.id}>
                <ChevronRight size={11} />
                <button onClick={() => navigate(entry.id)}>{entry.name}</button>
              </span>
            ))}
          </div>
          <span>
            {selected.length > 0 ? `${selected.length} of ` : ''}
            {items.length} items<span className="footer-space"> · {storageLabel}</span>
          </span>
          <Heart size={12} />
        </footer>
      </section>
    </div>
  )
}
