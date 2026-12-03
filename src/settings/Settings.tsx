import { useState, type ReactNode } from 'react'
import {
  Accessibility,
  AppWindow,
  Bluetooth,
  ChevronRight,
  CircleUserRound,
  Contrast,
  Dock,
  Globe,
  Image,
  Laptop,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Settings2,
  Sun,
  Volume2,
  Wifi,
  Database,
} from 'lucide-react'
import { useSettingsStore, type WallpaperId } from '../store/settings'
import { useNotificationStore } from '../store/notifications'
import { Toggle } from '../shared/ui'
import { cn } from '../shared/utils'
import type { AppProps } from '../types'
import {
  bluetoothLabel,
  chooseBluetoothDevice,
  networkLabel,
  useDeviceStore,
} from '../store/device'
import { DeviceDetails } from '../shared/DeviceDetails'
import { WorkspaceTools } from './WorkspaceTools'
import { assetUrl } from '../lib/assetUrl'

const sections = [
  { id: 'appearance', name: 'Appearance', icon: Palette, color: '#3386ee' },
  { id: 'desktop', name: 'Desktop', icon: Monitor, color: '#6086b7' },
  { id: 'wallpapers', name: 'Wallpapers', icon: Image, color: '#40b0aa' },
  { id: 'accessibility', name: 'Accessibility', icon: Accessibility, color: '#448beb' },
  { id: 'dock', name: 'Desktop & Dock', icon: Dock, color: '#526b8b' },
  { id: 'system', name: 'General', icon: Settings2, color: '#8b9099' },
  { id: 'workspace', name: 'Workspace & data', icon: Database, color: '#4d806a' },
]
const wallpapers: readonly {
  readonly id: WallpaperId
  readonly name: string
  readonly location: string
}[] = [
  { id: 'meadow', name: 'Meadow', location: 'Open landscape' },
  { id: 'coast', name: 'Pacific', location: 'The coast' },
  { id: 'mountains', name: 'Alpine', location: 'Higher ground' },
]
function SettingRow({
  label,
  detail,
  children,
}: {
  readonly label: string
  readonly detail?: string
  readonly children: ReactNode
}) {
  return (
    <div className="setting-row">
      <div>
        <span>{label}</span>
        {detail && <small>{detail}</small>}
      </div>
      {children}
    </div>
  )
}

export default function Settings({ resourceId }: AppProps) {
  const [section, setSection] = useState(resourceId ?? 'appearance')
  const [search, setSearch] = useState('')
  const prefs = useSettingsStore()
  const { network, bluetooth } = useDeviceStore()
  const title = sections.find((entry) => entry.id === section)?.name ?? 'Appearance'
  return (
    <div className="settings-app">
      <aside className="settings-sidebar">
        <div className="user-profile">
          <span className="avatar">S</span>
          <div>
            <b>Sanjay</b>
            <small>Local Account</small>
          </div>
          <ChevronRight size={13} />
        </div>
        <label className="settings-search">
          <Search size={13} />
          <input
            aria-label="Search settings"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <div className="settings-connections">
          <button onClick={() => setSection('system')}>
            <span className="settings-mini-icon blue">
              <Wifi size={14} />
            </span>
            Network
            <small>
              {network.online === null ? 'Checking' : network.online ? 'Available' : 'Offline'}
            </small>
          </button>
          <button onClick={() => setSection('system')}>
            <span className="settings-mini-icon blue">
              <Bluetooth size={14} />
            </span>
            Bluetooth<small>{bluetooth.status === 'available' ? 'Available' : 'Unavailable'}</small>
          </button>
        </div>
        {sections
          .filter((entry) => entry.name.toLowerCase().includes(search.toLowerCase()))
          .map(({ id, name, icon: Icon, color }) => (
            <button
              key={id}
              className={cn('settings-nav-item', section === id && 'active')}
              onClick={() => setSection(id)}
            >
              <span style={{ background: color }}>
                <Icon size={15} />
              </span>
              {name}
            </button>
          ))}
      </aside>
      <section className="settings-main">
        <h2>{title}</h2>
        {section === 'workspace' && <WorkspaceTools />}
        {section === 'appearance' && (
          <>
            <p className="settings-intro">A look that feels like you.</p>
            <div className="appearance-options">
              {(
                [
                  { id: 'light', name: 'Light', icon: Sun },
                  { id: 'dark', name: 'Dark', icon: Moon },
                  { id: 'auto', name: 'Auto', icon: Contrast },
                ] as const
              ).map(({ id, name, icon: Icon }) => (
                <button
                  key={id}
                  className={cn('appearance-option', prefs.appearance === id && 'selected')}
                  onClick={() => prefs.update({ appearance: id })}
                >
                  <span
                    className={cn('appearance-preview', `preview-${id}`)}
                    style={{ backgroundImage: `url(${assetUrl('/wallpapers/meadow.avif')})` }}
                  >
                    <i />
                    <b />
                    <em />
                  </span>
                  <span>
                    <Icon size={13} />
                    {name}
                  </span>
                </button>
              ))}
            </div>
            <div className="settings-group">
              <SettingRow label="Accent color">
                <div className="accent-swatches">
                  {[
                    '#087df0',
                    '#9d64d5',
                    '#e05e93',
                    '#e65e55',
                    '#e89732',
                    '#67a56a',
                    '#8a8e94',
                  ].map((color) => (
                    <button
                      key={color}
                      aria-label={`Accent ${color}`}
                      aria-pressed={prefs.accent === color}
                      className={cn(prefs.accent === color && 'selected')}
                      style={{ background: color }}
                      onClick={() => prefs.update({ accent: color })}
                    />
                  ))}
                </div>
              </SettingRow>
              <SettingRow label="Increase contrast">
                <Toggle
                  label="Increase contrast"
                  checked={prefs.highContrast}
                  onChange={(value) => prefs.update({ highContrast: value })}
                />
              </SettingRow>
            </div>
          </>
        )}
        {section === 'wallpapers' && (
          <>
            <div
              className="wallpaper-current"
              style={{ backgroundImage: `url(${assetUrl(`/wallpapers/${prefs.wallpaper}.avif`)})` }}
            >
              <span>
                {wallpapers.find((entry) => entry.id === prefs.wallpaper)?.name}
                <small>Still landscape</small>
              </span>
            </div>
            <h3>Landscape collection</h3>
            <div className="wallpaper-options">
              {wallpapers.map((wallpaper) => (
                <button
                  key={wallpaper.id}
                  className={cn(prefs.wallpaper === wallpaper.id && 'selected')}
                  onClick={() => prefs.update({ wallpaper: wallpaper.id })}
                >
                  <img
                    src={assetUrl(`/wallpapers/${wallpaper.id}.avif`)}
                    alt={wallpaper.location}
                  />
                  <span>{wallpaper.name}</span>
                </button>
              ))}
            </div>
            <div className="settings-group">
              <SettingRow label="Dynamic wallpaper" detail="A softer light as the day goes by.">
                <Toggle
                  label="Dynamic wallpaper"
                  checked={prefs.dynamicWallpaper}
                  onChange={(value) => prefs.update({ dynamicWallpaper: value })}
                />
              </SettingRow>
            </div>
          </>
        )}
        {section === 'desktop' && (
          <>
            <div className="settings-feature-icon">
              <Monitor size={40} />
            </div>
            <h3 className="text-center">A space of your own.</h3>
            <div className="settings-group">
              <SettingRow label="Show desktop items">
                <Toggle
                  label="Show desktop items"
                  checked={prefs.showDesktopIcons}
                  onChange={(value) => prefs.update({ showDesktopIcons: value })}
                />
              </SettingRow>
              <SettingRow label="Wallpaper brightness">
                <Sun size={16} />
                <input
                  aria-label="Wallpaper brightness"
                  type="range"
                  min={30}
                  max={100}
                  value={prefs.brightness}
                  onChange={(event) => prefs.update({ brightness: Number(event.target.value) })}
                />
              </SettingRow>
              <SettingRow label="Wallpaper">
                <button className="settings-link" onClick={() => setSection('wallpapers')}>
                  Change
                  <ChevronRight size={14} />
                </button>
              </SettingRow>
            </div>
          </>
        )}
        {section === 'accessibility' && (
          <>
            <div className="settings-feature-icon">
              <Accessibility size={44} />
            </div>
            <h3 className="text-center">Made for everyone.</h3>
            <div className="settings-group">
              <SettingRow
                label="Reduce motion"
                detail="Minimize animation throughout your desktop."
              >
                <Toggle
                  label="Reduce motion"
                  checked={prefs.reducedMotion}
                  onChange={(value) => prefs.update({ reducedMotion: value })}
                />
              </SettingRow>
              <SettingRow label="Increase contrast">
                <Toggle
                  label="Increase contrast"
                  checked={prefs.highContrast}
                  onChange={(value) => prefs.update({ highContrast: value })}
                />
              </SettingRow>
            </div>
          </>
        )}
        {section === 'dock' && (
          <>
            <div className="settings-feature-icon">
              <AppWindow size={42} />
            </div>
            <h3 className="text-center">Your favorites, within reach.</h3>
            <div className="settings-group">
              <SettingRow label="Dock size">
                <input
                  aria-label="Dock size"
                  type="range"
                  min={36}
                  max={64}
                  value={prefs.dockSize}
                  onChange={(event) => prefs.update({ dockSize: Number(event.target.value) })}
                />
              </SettingRow>
              <SettingRow label="Magnification">
                <Toggle
                  label="Dock magnification"
                  checked={prefs.magnification}
                  onChange={(value) => prefs.update({ magnification: value })}
                />
              </SettingRow>
              <SettingRow label="Automatically hide the Dock">
                <Toggle
                  label="Automatically hide the Dock"
                  checked={prefs.autoHideDock}
                  onChange={(value) => prefs.update({ autoHideDock: value })}
                />
              </SettingRow>
            </div>
          </>
        )}
        {section === 'system' && (
          <>
            <div className="system-about">
              <Laptop size={70} strokeWidth={1.2} />
              <h3>PratapSetu</h3>
              <p>Your connected developer workspace.</p>
              <span>Version 1.0.0</span>
            </div>
            <div className="settings-group">
              <SettingRow label="App volume">
                <Volume2 size={16} />
                <input
                  aria-label="App volume"
                  type="range"
                  min={0}
                  max={100}
                  value={prefs.volume}
                  onChange={(event) => prefs.update({ volume: Number(event.target.value) })}
                />
              </SettingRow>
              <SettingRow label="Network">
                <Globe size={15} />
                <span>{networkLabel(network)}</span>
              </SettingRow>
              <SettingRow label="Bluetooth" detail={bluetoothLabel(bluetooth)}>
                <button
                  className="secondary-button"
                  disabled={!bluetooth.canChoose || bluetooth.choosing}
                  onClick={() => {
                    void chooseBluetoothDevice()
                  }}
                >
                  Choose device
                </button>
              </SettingRow>
              <SettingRow label="Account">
                <CircleUserRound size={15} />
                <span>Browser-local session</span>
              </SettingRow>
            </div>
            <DeviceDetails />
            <button
              className="secondary-button reset-settings"
              onClick={() => {
                prefs.reset()
                useNotificationStore
                  .getState()
                  .push('Settings restored', 'Your preferences are back to their defaults.')
              }}
            >
              <RotateCcw size={14} />
              Restore default settings
            </button>
          </>
        )}
        <div className="settings-footnote">PratapSetu · Made for the web</div>
      </section>
    </div>
  )
}
