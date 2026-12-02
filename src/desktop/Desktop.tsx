import { useState, type PointerEvent } from 'react'
import { Monitor, FolderPlus, Settings, Grid2X2, Image } from 'lucide-react'
import { useFilesystemStore } from '../store/filesystem'
import { useSettingsStore } from '../store/settings'
import { useWindowStore } from '../store/windows'
import { useNotificationStore } from '../store/notifications'
import { FileIcon } from '../shared/AppIcon'
import { openNode } from '../filesystem/actions'
import { cn } from '../shared/utils'
import { useClock } from '../hooks/useClock'

interface Position {
  readonly x: number
  readonly y: number
}
function DesktopClock() {
  const now = useClock()
  return (
    <div className="desktop-clock" aria-label="Desktop clock">
      <div className="workspace-label">
        <span />
        PERSONAL SPACE <b>01</b>
      </div>
      <span>
        {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
      </span>
      <time dateTime={now.toISOString()}>
        {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: false })}
      </time>
      <small>
        {Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ').split('/').at(-1)}
        <span>LOCAL TIME</span>
      </small>
    </div>
  )
}
export default function Desktop() {
  const nodes = useFilesystemStore((state) => state.nodes)
  const showIcons = useSettingsStore((state) => state.showDesktopIcons)
  const [selected, setSelected] = useState<readonly string[]>([])
  const [positions, setPositions] = useState<Readonly<Record<string, Position>>>({})
  const [context, setContext] = useState<Position | null>(null)
  const [selection, setSelection] = useState<{
    readonly start: Position
    readonly end: Position
  } | null>(null)
  const items = nodes.filter((entry) => entry.parentId === 'desktop')
  const startSelection = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 || event.target !== event.currentTarget) return
    setContext(null)
    setSelected([])
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelection({
      start: { x: event.clientX, y: event.clientY },
      end: { x: event.clientX, y: event.clientY },
    })
  }
  const endSelection = (): void => {
    if (!selection) return
    const left = Math.min(selection.start.x, selection.end.x)
    const top = Math.min(selection.start.y, selection.end.y)
    const right = Math.max(selection.start.x, selection.end.x)
    const bottom = Math.max(selection.start.y, selection.end.y)
    setSelected(
      items
        .filter((entry, index) => {
          const pos = positions[entry.id] ?? { x: window.innerWidth - 116, y: 60 + index * 112 }
          return pos.x + 80 > left && pos.x < right && pos.y + 95 > top && pos.y < bottom
        })
        .map((entry) => entry.id),
    )
    setSelection(null)
  }
  return (
    <div
      className="desktop-surface"
      aria-label="Desktop"
      onPointerDown={startSelection}
      onPointerMove={(event) => {
        if (selection) setSelection({ ...selection, end: { x: event.clientX, y: event.clientY } })
      }}
      onPointerUp={endSelection}
      onContextMenu={(event) => {
        event.preventDefault()
        setContext({
          x: Math.min(event.clientX, window.innerWidth - 240),
          y: Math.min(event.clientY, window.innerHeight - 255),
        })
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        const ids = event.dataTransfer.getData('text/plain').split(',').filter(Boolean)
        useFilesystemStore.getState().move(ids, 'desktop')
        setPositions((state) => {
          const updated = { ...state }
          ids.forEach((id, index) => {
            updated[id] = {
              x: Math.max(
                12,
                Math.min(
                  window.innerWidth - 100,
                  Math.round((event.clientX - 40 + index * 96) / 96) * 96,
                ),
              ),
              y: Math.max(
                44,
                Math.min(window.innerHeight - 180, Math.round((event.clientY - 40) / 106) * 106),
              ),
            }
          })
          return updated
        })
      }}
    >
      <DesktopClock />
      {showIcons && (
        <div role="group" aria-label="Desktop files">
          {items.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              className={cn('desktop-icon', selected.includes(entry.id) && 'selected')}
              style={{
                left: positions[entry.id]?.x,
                top: positions[entry.id]?.y ?? 60 + index * 112,
                right: positions[entry.id] ? 'auto' : 22,
              }}
              onClick={(event) => {
                event.stopPropagation()
                setContext(null)
                setSelected(
                  event.metaKey || event.ctrlKey || event.shiftKey
                    ? selected.includes(entry.id)
                      ? selected.filter((id) => id !== entry.id)
                      : [...selected, entry.id]
                    : [entry.id],
                )
              }}
              onDoubleClick={() => openNode(entry)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') openNode(entry)
                if (event.key === 'Delete' || event.key === 'Backspace') {
                  useFilesystemStore.getState().move(selected, 'trash')
                  useNotificationStore
                    .getState()
                    .push('Moved to Trash', `${selected.length} item(s) moved to Trash.`)
                }
              }}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  'text/plain',
                  selected.includes(entry.id) ? selected.join(',') : entry.id,
                )
              }}
            >
              <FileIcon node={entry} size={58} />
              <span>{entry.name}</span>
            </button>
          ))}
        </div>
      )}
      <div className="desktop-signature">
        <Monitor size={13} />
        <span>PratapSetu / OS</span>
        <span className="signature-dot" />
        LOCAL SESSION
      </div>
      {selection && (
        <div
          className="selection-marquee"
          style={{
            left: Math.min(selection.start.x, selection.end.x),
            top: Math.min(selection.start.y, selection.end.y),
            width: Math.abs(selection.end.x - selection.start.x),
            height: Math.abs(selection.end.y - selection.start.y),
          }}
        />
      )}
      {context && (
        <>
          <button
            className="context-backdrop"
            aria-label="Close desktop menu"
            onClick={() => setContext(null)}
          />
          <div
            role="menu"
            className="desktop-context dropdown glass"
            style={{ left: context.x, top: context.y }}
          >
            <button
              role="menuitem"
              onClick={() => {
                useFilesystemStore.getState().createFolder('desktop')
                setContext(null)
              }}
            >
              <FolderPlus size={15} />
              New Folder
            </button>
            <hr />
            <button
              role="menuitem"
              onClick={() => {
                setPositions({})
                setContext(null)
              }}
            >
              <Grid2X2 size={15} />
              Clean Up
            </button>
            <button
              role="menuitem"
              onClick={() => {
                useWindowStore.getState().open('settings', 'wallpapers')
                setContext(null)
              }}
            >
              <Image size={15} />
              Change Wallpaper...
            </button>
            <button
              role="menuitem"
              onClick={() => {
                useWindowStore.getState().open('settings')
                setContext(null)
              }}
            >
              <Settings size={15} />
              Desktop Settings...
            </button>
          </div>
        </>
      )}
    </div>
  )
}
