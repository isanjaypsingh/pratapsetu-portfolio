export interface NativeSystemInfo {
  readonly platform: string
  readonly cpuCount: number
  readonly totalMemory: number
  readonly freeMemory: number
  readonly onBattery: boolean
}
export interface NativeOpenedFile {
  readonly token: string
  readonly name: string
  readonly content: string
}
export interface NativeBridge {
  readonly platform: 'electron'
  readonly requestSystemAccess: () => Promise<NativeSystemInfo | null>
  readonly openFiles: () => Promise<readonly NativeOpenedFile[]>
  readonly saveFile: (token: string, content: string) => Promise<boolean>
  readonly saveAs: (name: string, content: string) => Promise<boolean>
}
