import { lazy, Suspense, useEffect, useRef, type PointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Maximize2, Minus, X, Expand } from 'lucide-react'
import { resizeBounds, useWindowStore, type ResizeDirection } from '../store/windows'
import type { AppId, AppProps, Bounds, DesktopWindow } from '../types'
import type { ComponentType, LazyExoticComponent } from 'react'
import { cn } from '../shared/utils'
import { Menu } from '../shared/ui'
import { AppIcon } from '../shared/AppIcon'

const applicationViews: Record<AppId, LazyExoticComponent<ComponentType<AppProps>>> = {
  finder: lazy(() => import('../finder/Finder')),
  terminal: lazy(() => import('../terminal/Terminal')),
  settings: lazy(() => import('../settings/Settings')),
  safari: lazy(() => import('./applications/Safari')),
  notes: lazy(() => import('./applications/Notes')),
  photos: lazy(() => import('./applications/Photos')),
  calendar: lazy(() => import('./applications/Calendar')),
  music: lazy(() => import('./applications/Music')),
  about: lazy(() => import('./applications/About')),
  editor: lazy(() => import('./applications/CodeEditor')),
}

const resizeHandles: readonly { readonly direction: ResizeDirection; readonly label: string }[] = [
  { direction: 'n', label: 'top edge' },
  { direction: 'ne', label: 'top right corner' },
  { direction: 'e', label: 'right edge' },
  { direction: 'se', label: 'bottom right corner' },
  { direction: 's', label: 'bottom edge' },
  { direction: 'sw', label: 'bottom left corner' },
  { direction: 'w', label: 'left edge' },
  { direction: 'nw', label: 'top left corner' },
]

function WindowFrame({ entry }: { readonly entry: DesktopWindow }) {
  const active = useWindowStore((state) => state.activeId === entry.id)
  const focus = useWindowStore((state) => state.focus)
  const close = useWindowStore((state) => state.close)
  const minimize = useWindowStore((state) => state.minimize)
  const toggleMode = useWindowStore((state) => state.toggleMode)
  const setBounds = useWindowStore((state) => state.setBounds)
  const snap = useWindowStore((state) => state.snap)
  const restore = useWindowStore((state) => state.restore)
  const frame = useRef<HTMLElement>(null)
  const gesture = useRef<{
    readonly x: number
    readonly y: number
    readonly bounds: Bounds
    readonly type: 'move' | ResizeDirection
  } | null>(null)
  const View = applicationViews[entry.appId]

  useEffect(() => {
    if (active && !entry.minimized) frame.current?.focus({ preventScroll: true })
  }, [active, entry.minimized])

  const start = (event: PointerEvent<HTMLElement>, type: 'move' | ResizeDirection): void => {
    if (
      event.button !== 0 ||
      entry.mode !== 'normal' ||
      (event.target instanceof Element && event.target.closest('button,input'))
    )
      return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { x: event.clientX, y: event.clientY, bounds: entry.bounds, type }
  }
  const move = (event: PointerEvent<HTMLElement>): void => {
    const current = gesture.current
    if (!current) return
    const dx = event.clientX - current.x
    const dy = event.clientY - current.y
    setBounds(
      entry.id,
      current.type === 'move'
        ? { ...current.bounds, x: current.bounds.x + dx, y: current.bounds.y + dy }
        : resizeBounds(current.bounds, current.type, dx, dy),
    )
  }

  return (
    <motion.section
      ref={frame}
      role="dialog"
      aria-label={entry.title}
      tabIndex={-1}
      className={cn(
        'desktop-window',
        active && 'window-active',
        `window-${entry.appId}`,
        entry.mode === 'fullscreen' && 'window-fullscreen',
      )}
      style={{
        left: entry.bounds.x,
        top: entry.bounds.y,
        width: entry.bounds.width,
        height: entry.bounds.height,
        zIndex: entry.mode === 'fullscreen' ? 800 : entry.zIndex,
        display: entry.minimized ? 'none' : 'flex',
      }}
      initial={{ opacity: 0, scale: 0.98, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: 16 }}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      onPointerDownCapture={() => {
        if (!active) focus(entry.id)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && entry.mode === 'fullscreen')
          toggleMode(entry.id, 'fullscreen')
      }}
    >
      <header
        className="window-titlebar"
        onPointerDown={(event) => start(event, 'move')}
        onPointerMove={move}
        onPointerUp={(event) => {
          const dragging = gesture.current?.type === 'move'
          gesture.current = null
          if (dragging) {
            if (event.clientY <= 48) toggleMode(entry.id, 'maximized')
            else if (event.clientX <= 16) snap(entry.id, 'left')
            else if (event.clientX >= window.innerWidth - 16) snap(entry.id, 'right')
          }
        }}
        onPointerCancel={() => {
          gesture.current = null
        }}
        onDoubleClick={(event) => {
          if (event.target instanceof Element && !event.target.closest('button'))
            toggleMode(entry.id, 'maximized')
        }}
      >
        <div className="traffic-lights">
          <button
            className="traffic close"
            aria-label={`Close ${entry.title}`}
            onClick={() => close(entry.id)}
          >
            <X size={9} strokeWidth={3} />
          </button>
          <button
            className="traffic minimize"
            aria-label={`Minimize ${entry.title}`}
            onClick={() => minimize(entry.id)}
          >
            <Minus size={9} strokeWidth={3} />
          </button>
          <button
            className="traffic maximize"
            aria-label={`Maximize ${entry.title}`}
            onClick={() => toggleMode(entry.id, 'maximized')}
          >
            <Maximize2 size={8} strokeWidth={2.5} />
          </button>
        </div>
        <span className="window-title">
          <AppIcon id={entry.appId} size={22} />
          {entry.title}
          <span className="window-session">WORKSPACE</span>
        </span>
        <Menu
          label="Window options"
          align="end"
          items={[
            {
              label: 'Restore Window',
              disabled: entry.mode === 'normal',
              action: () => restore(entry.id),
            },
            { label: 'Snap Left', action: () => snap(entry.id, 'left') },
            { label: 'Snap Right', action: () => snap(entry.id, 'right') },
            { label: 'Snap Top Left', action: () => snap(entry.id, 'top-left') },
            { label: 'Snap Top Right', action: () => snap(entry.id, 'top-right') },
            { label: 'Snap Bottom Left', action: () => snap(entry.id, 'bottom-left') },
            { label: 'Snap Bottom Right', action: () => snap(entry.id, 'bottom-right') },
            { label: 'Enter Full Screen', action: () => toggleMode(entry.id, 'fullscreen') },
            { label: 'Minimize', action: () => minimize(entry.id) },
            { label: 'Close Window', action: () => close(entry.id) },
          ]}
        >
          <Expand size={13} />
        </Menu>
      </header>
      <div className="window-content">
        <Suspense
          fallback={
            <div className="app-loading">
              <span className="spinner" />
              Opening {entry.title}...
            </div>
          }
        >
          <View windowId={entry.id} resourceId={entry.resourceId} />
        </Suspense>
      </div>
      {entry.mode === 'normal' &&
        resizeHandles.map(({ direction, label }) => (
          <div
            key={direction}
            role="separator"
            aria-label={
              direction === 'se' ? `Resize ${entry.title}` : `Resize ${entry.title} ${label}`
            }
            aria-orientation={direction === 'e' || direction === 'w' ? 'vertical' : 'horizontal'}
            tabIndex={direction === 'se' ? 0 : -1}
            className={`resize-handle resize-${direction}`}
            data-direction={direction}
            onPointerDown={(event) => start(event, direction)}
            onPointerMove={move}
            onPointerUp={() => {
              gesture.current = null
            }}
            onPointerCancel={() => {
              gesture.current = null
            }}
            onLostPointerCapture={() => {
              gesture.current = null
            }}
            onKeyDown={(event) => {
              const amount = event.shiftKey ? 40 : 10
              const dx =
                event.key === 'ArrowRight' ? amount : event.key === 'ArrowLeft' ? -amount : 0
              const dy = event.key === 'ArrowDown' ? amount : event.key === 'ArrowUp' ? -amount : 0
              if (dx !== 0 || dy !== 0) {
                event.preventDefault()
                setBounds(entry.id, resizeBounds(entry.bounds, direction, dx, dy))
              }
            }}
          />
        ))}
    </motion.section>
  )
}

export default function WindowManager() {
  const windows = useWindowStore((state) => state.windows)
  return (
    <div className="window-layer">
      <AnimatePresence>
        {windows.map((entry) => (
          <WindowFrame key={entry.id} entry={entry} />
        ))}
      </AnimatePresence>
    </div>
  )
}
