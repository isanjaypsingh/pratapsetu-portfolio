import {
  CalendarRange,
  Globe2,
  Images,
  Folders,
  Waypoints,
  AudioLines,
  StickyNote,
  SlidersHorizontal,
  SquareTerminal,
  Code2,
  type LucideIcon,
} from 'lucide-react'
import type { AppId } from '../types'

export interface AppDefinition {
  readonly id: AppId
  readonly name: string
  readonly icon: LucideIcon
  readonly description: string
}
export const apps: readonly AppDefinition[] = [
  {
    id: 'editor',
    name: 'Code Editor',
    icon: Code2,
    description: 'Code, search, and revision history',
  },
  { id: 'finder', name: 'Finder', icon: Folders, description: 'Your files, all together' },
  { id: 'safari', name: 'Safari', icon: Globe2, description: 'A window to the web' },
  { id: 'photos', name: 'Photos', icon: Images, description: 'Your favorite moments' },
  { id: 'notes', name: 'Notes', icon: StickyNote, description: 'Make room for an idea' },
  {
    id: 'calendar',
    name: 'Calendar',
    icon: CalendarRange,
    description: 'A little time for everything',
  },
  { id: 'music', name: 'Music', icon: AudioLines, description: 'Find your focus' },
  {
    id: 'terminal',
    name: 'Terminal',
    icon: SquareTerminal,
    description: 'A different kind of command',
  },
  {
    id: 'settings',
    name: 'System Settings',
    icon: SlidersHorizontal,
    description: 'Make yourself at home',
  },
  { id: 'about', name: 'About PratapSetu', icon: Waypoints, description: 'PratapSetu for the web' },
]
export const getApp = (id: AppId): AppDefinition =>
  apps.find((entry) => entry.id === id) ??
  apps[0] ?? { id: 'finder', name: 'Finder', icon: Folders, description: '' }
