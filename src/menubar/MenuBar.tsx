import { useState } from 'react'
import {
  Command,
  BatteryFull,
  BatteryCharging,
  BatteryMedium,
  BatteryLow,
  BatteryWarning,
  Bluetooth,
  ChevronRight,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  Volume2,
  Wifi,
  WifiOff,
  Globe,
} from 'lucide-react'
import { useClock } from '../hooks/useClock'
import { useWindowStore } from '../store/windows'
import { useSearchStore } from '../store/search'
import { useSettingsStore } from '../store/settings'
import { useNotificationStore } from '../store/notifications'
import { useFilesystemStore } from '../store/filesystem'
import { Menu } from '../shared/ui'
import { cn, formatDate } from '../shared/utils'
import {
  batteryLabel,
  bluetoothLabel,
  chooseBluetoothDevice,
  networkLabel,
  useDeviceStore,
} from '../store/device'
import { DeviceDetails } from '../shared/DeviceDetails'

export default function MenuBar() {
  const now = useClock()
  const active = useWindowStore((state) =>
    state.windows.find((entry) => entry.id === state.activeId),
  )
  const open = useWindowStore((state) => state.open)
  const settings = useSettingsStore()
  const { battery, network, bluetooth } = useDeviceStore()
  const BatteryIcon =
    battery.status !== 'ready'
      ? BatteryWarning
      : battery.charging
        ? BatteryCharging
        : battery.percent > 60
          ? BatteryFull
          : battery.percent > 20
            ? BatteryMedium
            : BatteryLow
  const NetworkIcon =
    network.online === false ? WifiOff : network.transport === 'wifi' ? Wifi : Globe
  const [controls, setControls] = useState(false)
  const toggleSearch = (): void => useSearchStore.getState().setOpen(true)
  return (
    <>
      <header className="menu-bar">
        <div className="menubar-left">
          <Menu
            label="PratapSetu workspace menu"
            items={[
              {
                label: 'About PratapSetu',
                action: () => {
                  open('about')
                },
              },
              {
                label: 'System Settings...',
                action: () => {
                  open('settings')
                },
              },
              {
                label: 'Workspace backups & install...',
                action: () => {
                  open('settings', 'workspace')
                },
              },
              {
                label: 'Code Editor',
                action: () => {
                  open('editor')
                },
              },
              {
                label: 'Explore the web...',
                action: () => {
                  open('safari')
                },
              },
              {
                label: 'Device information',
                action: () => {
                  open('settings', 'system')
                },
              },
            ]}
          >
            <span className="workspace-brand">
              <Command size={15} strokeWidth={1.8} />
              <span>
                PratapSetu<span className="brand-divider">/</span>
                <small>OS</small>
              </span>
            </span>
          </Menu>
          <Menu
            label={`${active?.title ?? 'Finder'} Application menu`}
            items={[
              {
                label: `About ${active?.title ?? 'Finder'}`,
                action: () => {
                  open('about')
                },
              },
              {
                label: 'Settings...',
                action: () => {
                  open('settings')
                },
              },
              {
                label: `Quit ${active?.title ?? 'Finder'}`,
                disabled: !active,
                action: () => {
                  if (active) useWindowStore.getState().close(active.id)
                },
              },
            ]}
          >
            <b>{active?.title ?? 'Finder'}</b>
          </Menu>
          <div className="desktop-menus">
            <Menu
              label="File menu"
              items={[
                {
                  label: 'New Finder Window',
                  action: () => {
                    open('finder', 'home')
                  },
                  shortcut: '⌘N',
                },
                {
                  label: 'New Folder',
                  action: () => {
                    useFilesystemStore.getState().createFolder('desktop')
                  },
                },
                {
                  label: 'Open Terminal',
                  action: () => {
                    open('terminal')
                  },
                },
                {
                  label: 'Close Window',
                  disabled: !active,
                  action: () => {
                    if (active) useWindowStore.getState().close(active.id)
                  },
                  shortcut: '⌘W',
                },
              ]}
            >
              File
            </Menu>
            <Menu
              label="Edit menu"
              items={[
                { label: 'Find...', action: toggleSearch, shortcut: '⌘ Space' },
                {
                  label: 'Edit Notes',
                  action: () => {
                    open('notes')
                  },
                },
              ]}
            >
              Edit
            </Menu>
            <Menu
              label="View menu"
              items={[
                {
                  label: 'Show Desktop Icons',
                  checked: settings.showDesktopIcons,
                  action: () => settings.update({ showDesktopIcons: !settings.showDesktopIcons }),
                },
                {
                  label: 'Change Wallpaper...',
                  action: () => {
                    open('settings', 'wallpapers')
                  },
                },
                {
                  label: 'Enter Full Screen',
                  disabled: !active,
                  action: () => {
                    if (active) useWindowStore.getState().toggleMode(active.id, 'fullscreen')
                  },
                },
              ]}
            >
              View
            </Menu>
            <Menu
              label="Go menu"
              items={[
                {
                  label: 'Home',
                  action: () => {
                    open('finder', 'home')
                  },
                },
                {
                  label: 'Documents',
                  action: () => {
                    open('finder', 'documents')
                  },
                },
                {
                  label: 'Downloads',
                  action: () => {
                    open('finder', 'downloads')
                  },
                },
              ]}
            >
              Go
            </Menu>
            <Menu
              label="Window menu"
              items={[
                {
                  label: 'Minimize',
                  disabled: !active,
                  action: () => {
                    if (active) useWindowStore.getState().minimize(active.id)
                  },
                },
                ...useWindowStore.getState().windows.map((entry) => ({
                  label: entry.title,
                  checked: entry.id === active?.id,
                  action: () => useWindowStore.getState().focus(entry.id),
                })),
              ]}
            >
              Window
            </Menu>
            <Menu
              label="Help menu"
              items={[
                {
                  label: 'Welcome to PratapSetu',
                  action: () => {
                    open('notes', 'readme')
                  },
                },
                {
                  label: 'Terminal Help',
                  action: () => {
                    open('terminal')
                  },
                },
              ]}
            >
              Help
            </Menu>
          </div>
        </div>
        <div className="menubar-right">
          <button
            className="menubar-status focus-status"
            aria-label="Toggle dark appearance"
            onClick={() =>
              settings.update({ appearance: settings.appearance === 'dark' ? 'light' : 'dark' })
            }
          >
            <Moon size={14} fill="currentColor" />
          </button>
          <span
            className="menubar-battery"
            role="img"
            aria-label={`Battery: ${batteryLabel(battery)}`}
            title={batteryLabel(battery)}
          >
            <span aria-hidden="true">
              {battery.status === 'ready' ? `${battery.percent}%` : '—'}
            </span>
            <BatteryIcon size={23} strokeWidth={1.5} />
          </span>
          <button
            className="menubar-status"
            aria-label={`Network status: ${networkLabel(network)}`}
            title={networkLabel(network)}
            onClick={() => setControls(!controls)}
          >
            <NetworkIcon size={17} strokeWidth={2} />
          </button>
          <button
            className="menubar-status menubar-bluetooth"
            aria-label={`Bluetooth status: ${bluetoothLabel(bluetooth)}`}
            title={bluetoothLabel(bluetooth)}
            onClick={() => setControls(!controls)}
          >
            <Bluetooth size={16} />
          </button>
          <button className="menubar-status" aria-label="Open Spotlight" onClick={toggleSearch}>
            <Search size={16} strokeWidth={2.3} />
          </button>
          <button
            className={cn('menubar-status', controls && 'active')}
            aria-label="Control Center"
            aria-expanded={controls}
            onClick={() => setControls(!controls)}
          >
            <SlidersHorizontal size={17} />
          </button>
          <button
            className="menubar-date"
            aria-label={`Open Notification Center: ${formatDate(now)} ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}
            onClick={() => useNotificationStore.getState().togglePanel()}
          >
            <span>{formatDate(now)}</span>{' '}
            <span>{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
          </button>
        </div>
      </header>
      {controls && (
        <>
          <button
            className="panel-backdrop"
            aria-label="Close Control Center"
            onClick={() => setControls(false)}
          />
          <section className="control-center glass" aria-label="Control Center">
            <div className="connectivity-panel">
              <button
                className={network.online ? 'enabled' : ''}
                onClick={() => {
                  open('settings', 'system')
                  setControls(false)
                }}
              >
                <span>
                  <NetworkIcon size={19} />
                </span>
                <div>
                  <b>Network</b>
                  <small>{networkLabel(network)}</small>
                </div>
              </button>
              <button
                className={bluetooth.status === 'available' ? 'enabled' : ''}
                disabled={!bluetooth.canChoose || bluetooth.choosing}
                aria-label="Choose Bluetooth device"
                onClick={() => {
                  void chooseBluetoothDevice()
                }}
              >
                <span>
                  <Bluetooth size={19} />
                </span>
                <div>
                  <b>Bluetooth</b>
                  <small>{bluetoothLabel(bluetooth)}</small>
                </div>
              </button>
            </div>
            <div className="control-appearance">
              <button
                onClick={() =>
                  settings.update({ appearance: settings.appearance === 'dark' ? 'light' : 'dark' })
                }
              >
                <Moon size={22} />
                <b>{settings.appearance === 'dark' ? 'Dark' : 'Light'}</b>
              </button>
              <button
                onClick={() => {
                  open('settings', 'desktop')
                  setControls(false)
                }}
              >
                <SlidersHorizontal size={22} />
                <b>Display</b>
              </button>
            </div>
            <label className="control-slider">
              <b>Wallpaper brightness</b>
              <span>
                <Sun size={18} />
                <input
                  aria-label="Control Center brightness"
                  type="range"
                  min={30}
                  max={100}
                  value={settings.brightness}
                  onChange={(event) => settings.update({ brightness: Number(event.target.value) })}
                />
              </span>
            </label>
            <label className="control-slider">
              <b>App volume</b>
              <span>
                <Volume2 size={18} />
                <input
                  aria-label="Control Center volume"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.volume}
                  onChange={(event) => settings.update({ volume: Number(event.target.value) })}
                />
              </span>
            </label>
            <DeviceDetails compact />
            <button
              className="control-settings"
              onClick={() => {
                open('settings')
                setControls(false)
              }}
            >
              System Settings
              <ChevronRight size={13} />
            </button>
          </section>
        </>
      )}
    </>
  )
}
