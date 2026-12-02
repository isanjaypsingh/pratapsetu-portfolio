import 'react'

declare module 'react' {
  interface CSSProperties {
    readonly '--accent'?: string
  }
}
