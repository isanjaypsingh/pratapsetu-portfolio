import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { PanelsTopLeft, Trash2, Download } from 'lucide-react'
import { useDockStore } from '../store/dock'
import { useWindowStore } from '../store/windows'
import { useSearchStore } from '../store/search'
import { useSettingsStore } from '../store/settings'
import { getApp } from '../app/registry'
import { DockIcon } from './DockIcon'
import { cn } from '../shared/utils'
import { Menu } from '../shared/ui'
import type { AppId } from '../types'

const motionQuery = '(prefers-reduced-motion: reduce)'
const subscribeToReducedMotion = (notify: () => void): (() => void) => {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const getReducedMotion = (): boolean => window.matchMedia(motionQuery).matches

interface DockApplicationProps {
  readonly id: AppId
  readonly size: number
  readonly cursor: MotionValue<number>
  readonly magnify: boolean
  readonly reducedMotion: boolean
  readonly running: boolean
  readonly active: boolean
  readonly open: (id: AppId) => string
}

function DockApplication({
  id,
  size,
  cursor,
  magnify,
  reducedMotion,
  running,
  active,
  open,
}: DockApplicationProps) {
  const button = useRef<HTMLButtonElement>(null)
  const [focused, setFocused] = useState(false)
  const launch = useAnimationControls()
  const distance = useTransform(cursor, (position) => {
    const bounds = button.current?.getBoundingClientRect()
    return bounds ? position - bounds.x - bounds.width / 2 : Infinity
  })
  const targetScale = useTransform(distance, [-120, 0, 120], [1, 1.2, 1])
  const targetLift = useTransform(distance, [-120, 0, 120], [0, -9, 0])
  const scale = useSpring(targetScale, { stiffness: 340, damping: 24, mass: 0.55 })
  const lift = useSpring(targetLift, { stiffness: 340, damping: 24, mass: 0.55 })
  useEffect(() => {
    if (reducedMotion) {
      launch.stop()
      launch.set({ y: 0, rotate: 0 })
      scale.jump(1)
      lift.jump(0)
    }
  }, [reducedMotion, launch, scale, lift])
  return (
    <motion.button
      ref={button}
      type="button"
      className="dock-item dock-application"
      aria-label={`Open ${getApp(id).name}`}
      aria-current={active ? 'true' : undefined}
      data-running={running}
      data-active={active}
      style={{
        width: size,
        height: size,
        scale: reducedMotion || !magnify ? 1 : focused ? 1.12 : scale,
        y: reducedMotion || !magnify ? 0 : focused ? -7 : lift,
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={() => {
        open(id)
        if (!reducedMotion)
          void launch.start({
            y: [0, -15, 0, -5, 0],
            rotate: [0, -4, 2, 0, 0],
            transition: { duration: 0.5, ease: 'easeOut' },
          })
      }}
      whileTap={{ scale: reducedMotion ? 1 : 0.94 }}
    >
      <motion.span className="dock-icon-motion" animate={launch}>
        <DockIcon id={id} size={size} />
      </motion.span>
      <span className="dock-tooltip">{getApp(id).name}</span>
      <AnimatePresence>
        {running && (
          <motion.span
            className="running-dot"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: active ? 13 : 4 }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          />
        )}
      </AnimatePresence>
    </motion.button>
  )
}

export default function Dock() {
  const pinned = useDockStore((state) => state.pinned)
  const windows = useWindowStore((state) => state.windows)
  const activeId = useWindowStore((state) => state.activeId)
  const open = useWindowStore((state) => state.open)
  const size = useSettingsStore((state) => state.dockSize)
  const magnify = useSettingsStore((state) => state.magnification)
  const autoHide = useSettingsStore((state) => state.autoHideDock)
  const preferReducedMotion = useSettingsStore((state) => state.reducedMotion)
  const systemReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotion,
    () => true,
  )
  const reducedMotion = preferReducedMotion || systemReducedMotion === true
  const cursor = useMotionValue(Infinity)
  const running = [...new Set(windows.map((entry) => entry.appId))].filter(
    (id) => !pinned.includes(id),
  )
  const entries = [...pinned, ...running]

  return (
    <div className={cn('dock-zone', autoHide && 'dock-autohide')}>
      <nav
        className="dock glass"
        aria-label="Application dock"
        onMouseMove={(event) => cursor.set(reducedMotion || !magnify ? Infinity : event.clientX)}
        onMouseLeave={() => cursor.set(Infinity)}
      >
        <button
          className="dock-item launchpad"
          aria-label="Launchpad"
          onClick={() => useSearchStore.getState().setOpen(true)}
          style={{ width: size, height: size }}
        >
          <PanelsTopLeft size={size * 0.6} />
          <span className="dock-tooltip">Launchpad</span>
        </button>
        {entries.map((id) => (
          <DockApplication
            key={id}
            id={id}
            size={size}
            cursor={cursor}
            magnify={magnify}
            reducedMotion={reducedMotion}
            running={windows.some((entry) => entry.appId === id)}
            active={windows.some((entry) => entry.id === activeId && entry.appId === id)}
            open={open}
          />
        ))}
        <span className="dock-divider" />
        <button
          className="dock-item downloads-icon"
          aria-label="Open Downloads"
          onClick={() => open('finder', 'downloads')}
          style={{ width: size, height: size }}
        >
          <Download size={size * 0.8} strokeWidth={1.6} />
          <span className="dock-tooltip">Downloads</span>
        </button>
        <Menu
          label="Trash"
          align="end"
          items={[{ label: 'Open Trash', action: () => open('finder', 'trash') }]}
        >
          <span className="dock-item trash-icon" style={{ width: size, height: size }}>
            <Trash2 size={size * 0.72} strokeWidth={1.6} />
            <span className="dock-tooltip">Trash</span>
          </span>
        </Menu>
      </nav>
    </div>
  )
}
