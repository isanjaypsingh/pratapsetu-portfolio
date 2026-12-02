import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  batteryLabel,
  bluetoothLabel,
  chooseBluetoothDevice,
  monitorDeviceStatus,
  networkLabel,
  useDeviceStore,
} from './device'

beforeEach(() => useDeviceStore.setState(useDeviceStore.getInitialState(), true))

describe('real device capability adapter', () => {
  it('updates battery readings and removes subscriptions on cleanup', async () => {
    class Battery extends EventTarget {
      level = 0.63
      charging = false
      chargingTime = Infinity
      dischargingTime = 7200
    }
    const battery = new Battery()
    const stop = monitorDeviceStatus(
      { onLine: true, getBattery: () => Promise.resolve(battery) },
      new EventTarget(),
    )
    await vi.waitFor(() =>
      expect(batteryLabel(useDeviceStore.getState().battery)).toBe('63% · On battery'),
    )
    battery.level = 0.42
    battery.charging = true
    battery.dispatchEvent(new Event('levelchange'))
    expect(batteryLabel(useDeviceStore.getState().battery)).toBe('42% · Charging')
    stop()
    battery.level = 0.1
    battery.dispatchEvent(new Event('levelchange'))
    expect(batteryLabel(useDeviceStore.getState().battery)).toBe('42% · Charging')
  })
  it('uses network events and never invents a Wi-Fi connection', () => {
    const events = new EventTarget()
    const browser = { onLine: true }
    const stop = monitorDeviceStatus(browser, events)
    expect(networkLabel(useDeviceStore.getState().network)).toBe('Network available')
    browser.onLine = false
    events.dispatchEvent(new Event('offline'))
    expect(networkLabel(useDeviceStore.getState().network)).toBe('Offline')
    stop()
  })
  it('shows unsupported battery and Bluetooth honestly', () => {
    const stop = monitorDeviceStatus({ onLine: true }, new EventTarget())
    expect(batteryLabel(useDeviceStore.getState().battery)).toBe('Battery data unavailable')
    expect(bluetoothLabel(useDeviceStore.getState().bluetooth)).toBe('Not exposed by this browser')
    stop()
  })
  it('reads Bluetooth availability and opens the permission-based device picker', async () => {
    class Bluetooth extends EventTarget {
      available = true
      getAvailability = () => Promise.resolve(this.available)
      requestDevice = vi.fn(() => Promise.resolve({ id: 'device-1', name: 'Development board' }))
    }
    const bluetooth = new Bluetooth()
    const browser = { onLine: true, bluetooth }
    const stop = monitorDeviceStatus(browser, new EventTarget())
    await vi.waitFor(() =>
      expect(bluetoothLabel(useDeviceStore.getState().bluetooth)).toBe('Adapter available'),
    )
    await chooseBluetoothDevice(browser)
    expect(bluetooth.requestDevice).toHaveBeenCalledWith({ acceptAllDevices: true })
    expect(useDeviceStore.getState().bluetooth.devices).toEqual([
      { id: 'device-1', name: 'Development board' },
    ])
    bluetooth.available = false
    bluetooth.dispatchEvent(new Event('availabilitychanged'))
    await vi.waitFor(() =>
      expect(bluetoothLabel(useDeviceStore.getState().bluetooth)).toBe('Adapter unavailable'),
    )
    stop()
  })
  it('handles denied APIs and ignores async results after teardown', async () => {
    const stop = monitorDeviceStatus(
      { onLine: true, getBattery: () => Promise.reject(new Error('Denied')) },
      new EventTarget(),
    )
    await vi.waitFor(() => expect(useDeviceStore.getState().battery.status).toBe('unavailable'))
    stop()
    const dispose = monitorDeviceStatus(
      {
        onLine: true,
        getBattery: () =>
          Promise.resolve(
            Object.assign(new EventTarget(), {
              level: 1,
              charging: true,
              chargingTime: 0,
              dischargingTime: Infinity,
            }),
          ),
      },
      new EventTarget(),
    )
    dispose()
    await Promise.resolve()
    expect(useDeviceStore.getState().battery.status).toBe('checking')
  })
})
