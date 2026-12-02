import type { NativeBridge } from '../native/contract'
declare global {
  interface Window {
    readonly pratapsetuNative?: NativeBridge
  }
}
