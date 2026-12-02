import { create } from 'zustand'

export interface BrowserBattery extends EventTarget {
  readonly level: number
  readonly charging: boolean
  readonly chargingTime: number
  readonly dischargingTime: number
}
export interface BrowserConnection extends EventTarget {
  readonly type?: string
  readonly effectiveType?: string
  readonly downlink?: number
  readonly rtt?: number
  readonly saveData?: boolean
}
export interface AuthorizedBluetoothDevice {
  readonly id: string
  readonly name?: string
}
export interface BrowserBluetooth extends EventTarget {
  readonly getAvailability?: () => Promise<boolean>
  readonly getDevices?: () => Promise<readonly AuthorizedBluetoothDevice[]>
  readonly requestDevice?: (options: {
    readonly acceptAllDevices: true
  }) => Promise<AuthorizedBluetoothDevice>
}
export interface BrowserDevices {
  readonly onLine: boolean
  readonly hardwareConcurrency?: number
  readonly deviceMemory?: number
  readonly connection?: BrowserConnection
  readonly bluetooth?: BrowserBluetooth
  readonly storage?: {
    readonly estimate: () => Promise<{ readonly usage?: number; readonly quota?: number }>
  }
  readonly getBattery?: () => Promise<BrowserBattery>
}

export type BatteryStatus =
  | { readonly status: 'checking' | 'unsupported' | 'unavailable' }
  | {
      readonly status: 'ready'
      readonly percent: number
      readonly charging: boolean
      readonly secondsRemaining: number | null
    }

interface DeviceStore {
  readonly battery: BatteryStatus
  readonly network: {
    readonly online: boolean | null
    readonly transport: string | null
    readonly effectiveType: string | null
    readonly downlink: number | null
    readonly rtt: number | null
    readonly saveData: boolean | null
  }
  readonly bluetooth: {
    readonly status: 'checking' | 'unsupported' | 'available' | 'unavailable' | 'unknown'
    readonly canChoose: boolean
    readonly choosing: boolean
    readonly devices: readonly AuthorizedBluetoothDevice[]
    readonly error: string | null
  }
  readonly hardware: {
    readonly logicalProcessors: number | null
    readonly reportedMemoryGB: number | null
  }
  readonly storage: { readonly usedBytes: number | null; readonly quotaBytes: number | null }
}

export const useDeviceStore = create<DeviceStore>(() => ({
  battery: { status: 'checking' },
  network: {
    online: null,
    transport: null,
    effectiveType: null,
    downlink: null,
    rtt: null,
    saveData: null,
  },
  bluetooth: { status: 'checking', canChoose: false, choosing: false, devices: [], error: null },
  hardware: { logicalProcessors: null, reportedMemoryGB: null },
  storage: { usedBytes: null, quotaBytes: null },
}))

export function batteryLabel(battery: BatteryStatus): string {
  if (battery.status !== 'ready')
    return battery.status === 'checking' ? 'Checking battery' : 'Battery data unavailable'
  return `${battery.percent}% · ${battery.charging ? 'Charging' : 'On battery'}`
}

export function networkLabel(network: DeviceStore['network']): string {
  if (network.online === null) return 'Checking connection'
  if (!network.online) return 'Offline'
  if (network.transport === 'wifi') return 'Wi-Fi connected'
  if (network.transport === 'ethernet') return 'Ethernet connected'
  if (network.transport === 'cellular') return 'Cellular connected'
  return 'Network available'
}

export function bluetoothLabel(bluetooth: DeviceStore['bluetooth']): string {
  switch (bluetooth.status) {
    case 'available':
      return 'Adapter available'
    case 'unavailable':
      return 'Adapter unavailable'
    case 'unsupported':
      return 'Not exposed by this browser'
    case 'unknown':
      return 'Availability unavailable'
    case 'checking':
      return 'Checking availability'
  }
}

export function monitorDeviceStatus(
  browser: BrowserDevices = navigator,
  events: EventTarget = window,
): () => void {
  let disposed = false
  const cleanups: (() => void)[] = []
  const listen = (target: EventTarget, name: string, handler: () => void): void => {
    target.addEventListener(name, handler)
    cleanups.push(() => target.removeEventListener(name, handler))
  }
  const readNetwork = (): void => {
    if (disposed) return
    const connection = browser.connection
    useDeviceStore.setState({
      network: {
        online: browser.onLine,
        transport: connection?.type ?? null,
        effectiveType: connection?.effectiveType ?? null,
        downlink: connection?.downlink ?? null,
        rtt: connection?.rtt ?? null,
        saveData: connection?.saveData ?? null,
      },
    })
  }
  readNetwork()
  listen(events, 'online', readNetwork)
  listen(events, 'offline', readNetwork)
  if (browser.connection) listen(browser.connection, 'change', readNetwork)
  useDeviceStore.setState({
    hardware: {
      logicalProcessors: browser.hardwareConcurrency ?? null,
      reportedMemoryGB: browser.deviceMemory ?? null,
    },
    battery: { status: browser.getBattery ? 'checking' : 'unsupported' },
  })

  if (browser.getBattery) {
    void browser
      .getBattery()
      .then((battery) => {
        if (disposed) return
        const readBattery = (): void => {
          if (disposed) return
          const remaining = battery.charging ? battery.chargingTime : battery.dischargingTime
          useDeviceStore.setState({
            battery: {
              status: 'ready',
              percent: Math.round(Math.max(0, Math.min(1, battery.level)) * 100),
              charging: battery.charging,
              secondsRemaining: Number.isFinite(remaining) && remaining > 0 ? remaining : null,
            },
          })
        }
        readBattery()
        for (const event of [
          'levelchange',
          'chargingchange',
          'chargingtimechange',
          'dischargingtimechange',
        ])
          listen(battery, event, readBattery)
      })
      .catch(() => {
        if (!disposed) useDeviceStore.setState({ battery: { status: 'unavailable' } })
      })
  }

  const bluetooth = browser.bluetooth
  useDeviceStore.setState({
    bluetooth: {
      status: bluetooth ? 'checking' : 'unsupported',
      canChoose: typeof bluetooth?.requestDevice === 'function',
      choosing: false,
      devices: [],
      error: null,
    },
  })
  if (bluetooth) {
    const readAvailability = (): void => {
      if (!bluetooth.getAvailability) {
        useDeviceStore.setState((state) => ({
          bluetooth: { ...state.bluetooth, status: 'unknown' },
        }))
        return
      }
      void bluetooth
        .getAvailability()
        .then((available) => {
          if (!disposed)
            useDeviceStore.setState((state) => ({
              bluetooth: { ...state.bluetooth, status: available ? 'available' : 'unavailable' },
            }))
        })
        .catch(() => {
          if (!disposed)
            useDeviceStore.setState((state) => ({
              bluetooth: { ...state.bluetooth, status: 'unknown' },
            }))
        })
    }
    readAvailability()
    listen(bluetooth, 'availabilitychanged', readAvailability)
    if (bluetooth.getDevices) {
      void bluetooth
        .getDevices()
        .then((devices) => {
          if (!disposed)
            useDeviceStore.setState((state) => ({
              bluetooth: {
                ...state.bluetooth,
                devices: devices.map((device) => ({
                  id: device.id,
                  name: device.name ?? 'Unnamed device',
                })),
              },
            }))
        })
        .catch(() => {})
    }
  }
  const readStorage = (): void => {
    if (typeof browser.storage?.estimate !== 'function') return
    void browser.storage
      .estimate()
      .then((estimate) => {
        if (!disposed)
          useDeviceStore.setState({
            storage: { usedBytes: estimate.usage ?? null, quotaBytes: estimate.quota ?? null },
          })
      })
      .catch(() => {})
  }
  readStorage()
  listen(events, 'focus', readStorage)
  listen(events, 'storage', readStorage)
  return () => {
    disposed = true
    cleanups.forEach((cleanup) => cleanup())
  }
}

export async function chooseBluetoothDevice(browser: BrowserDevices = navigator): Promise<void> {
  const bluetooth = browser.bluetooth
  if (!bluetooth?.requestDevice || useDeviceStore.getState().bluetooth.choosing) return
  useDeviceStore.setState((state) => ({
    bluetooth: { ...state.bluetooth, choosing: true, error: null },
  }))
  try {
    const device = await bluetooth.requestDevice({ acceptAllDevices: true })
    useDeviceStore.setState((state) => ({
      bluetooth: {
        ...state.bluetooth,
        devices: [
          ...state.bluetooth.devices.filter((entry) => entry.id !== device.id),
          { id: device.id, name: device.name ?? 'Unnamed device' },
        ],
      },
    }))
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError'))
      useDeviceStore.setState((state) => ({
        bluetooth: {
          ...state.bluetooth,
          error: error instanceof Error ? error.message : 'Device selection failed',
        },
      }))
  } finally {
    useDeviceStore.setState((state) => ({ bluetooth: { ...state.bluetooth, choosing: false } }))
  }
}
