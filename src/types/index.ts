export type AppId =
  | 'finder'
  | 'terminal'
  | 'settings'
  | 'safari'
  | 'notes'
  | 'photos'
  | 'music'
  | 'calendar'
  | 'about'
  | 'editor'

export interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type SnapPosition =
  'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export interface DesktopWindow {
  readonly id: string
  readonly appId: AppId
  readonly title: string
  readonly bounds: Bounds
  readonly restoreBounds: Bounds | null
  readonly mode: 'normal' | 'maximized' | 'fullscreen' | 'snapped'
  readonly snapPosition: SnapPosition | null
  readonly minimized: boolean
  readonly zIndex: number
  readonly resourceId: string | null
}

interface NodeBase {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly modified: string
  readonly color: string
}

export type FileNode =
  | (NodeBase & { readonly kind: 'folder' })
  | (NodeBase & {
      readonly kind: 'file'
      readonly format: 'text' | 'image' | 'pdf' | 'audio'
      readonly size: string
      readonly content: string
    })

export interface AppProps {
  readonly windowId: string
  readonly resourceId: string | null
}
