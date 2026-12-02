import {
  CalendarDays,
  Compass,
  Disc3,
  FolderKanban,
  Image,
  Network,
  NotebookText,
  Settings2,
  SquareChevronRight,
  Code2,
  type LucideIcon,
} from 'lucide-react'
import type { AppId } from '../types'

const icons: Readonly<Record<AppId, LucideIcon>> = {
  finder: FolderKanban,
  safari: Compass,
  photos: Image,
  notes: NotebookText,
  calendar: CalendarDays,
  music: Disc3,
  terminal: SquareChevronRight,
  settings: Settings2,
  about: Network,
  editor: Code2,
}

export function DockIcon({ id, size }: { readonly id: AppId; readonly size: number }) {
  const Icon = icons[id]
  return (
    <span
      aria-hidden="true"
      className={`app-icon dock-app-icon app-${id}`}
      style={{ width: size, height: size }}
    >
      <span className="dock-icon-inset" />
      <Icon size={size * 0.53} strokeWidth={1.7} />
    </span>
  )
}
