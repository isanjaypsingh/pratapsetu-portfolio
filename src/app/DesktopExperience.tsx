import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import Desktop from '../desktop/Desktop'
import Dock from '../dock/Dock'
import MenuBar from '../menubar/MenuBar'
import Spotlight from '../spotlight/Spotlight'
import Notifications from '../notifications/Notifications'
import WindowManager from './WindowManager'
import { apps } from './registry'
import { useWindowStore } from '../store/windows'
import { useSearchStore } from '../store/search'
import { useSettingsStore } from '../store/settings'
import { cn } from '../shared/utils'
import { useSystemAppearance } from '../hooks/useSystemAppearance'
import { monitorDeviceStatus } from '../store/device'
import { TextContextMenu } from '../shared/TextContextMenu'
import { initializePwa } from '../pwa/install'
import { assetUrl } from '../lib/assetUrl'

export default function DesktopExperience() {
  const { appId } = useParams()
  const settings = useSettingsStore()
  useEffect(() => monitorDeviceStatus(), [])
  useEffect(() => initializePwa(), [])
  const systemDark = useSystemAppearance()
  const dark = settings.appearance === 'dark' || (settings.appearance === 'auto' && systemDark)
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', dark)
    root.classList.toggle('reduce-motion', settings.reducedMotion)
    root.classList.toggle('high-contrast', settings.highContrast)
    root.style.setProperty('--accent', settings.accent)
    return () => {
      root.classList.remove('dark', 'reduce-motion', 'high-contrast')
      root.style.removeProperty('--accent')
    }
  }, [dark, settings.reducedMotion, settings.highContrast, settings.accent])
  const { data: wallpaper } = useQuery({
    queryKey: ['wallpaper', settings.wallpaper],
    queryFn: () =>
      new Promise<string>((resolve, reject) => {
        const image = new Image()
        const source = assetUrl(`/wallpapers/${settings.wallpaper}.avif`)
        image.onload = () => resolve(source)
        image.onerror = () => reject(new Error('Wallpaper unavailable'))
        image.src = source
      }),
    staleTime: Infinity,
    retry: 1,
  })
  useEffect(() => {
    const app = apps.find((entry) => entry.id === appId)
    if (app) useWindowStore.getState().open(app.id)
    else if (useWindowStore.getState().windows.length === 0)
      useWindowStore.getState().open('finder')
  }, [appId])
  useEffect(() => {
    const resize = (): void => useWindowStore.getState().fitViewport()
    const keydown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.altKey) && event.code === 'Backquote') {
        event.preventDefault()
        useWindowStore.getState().cycle(event.shiftKey ? -1 : 1)
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.altKey && event.key.startsWith('Arrow')) {
        const state = useWindowStore.getState()
        if (state.activeId) {
          event.preventDefault()
          if (event.key === 'ArrowLeft') state.snap(state.activeId, 'left')
          if (event.key === 'ArrowRight') state.snap(state.activeId, 'right')
          if (event.key === 'ArrowUp') state.toggleMode(state.activeId, 'maximized')
          if (event.key === 'ArrowDown') state.restore(state.activeId)
        }
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.code === 'Space') {
        event.preventDefault()
        const search = useSearchStore.getState()
        search.setOpen(!search.isOpen)
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === 'w' &&
        !useSearchStore.getState().isOpen
      ) {
        event.preventDefault()
        const state = useWindowStore.getState()
        if (state.activeId) state.close(state.activeId)
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'm') {
        event.preventDefault()
        const state = useWindowStore.getState()
        if (state.activeId) state.minimize(state.activeId)
      }
    }
    window.addEventListener('keydown', keydown)
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <main
        className={cn(
          'os-desktop',
          dark && 'dark',
          settings.highContrast && 'high-contrast',
          settings.reducedMotion && 'reduce-motion',
        )}
        style={{ '--accent': settings.accent }}
        aria-label="PratapSetu desktop"
      >
        <div
          className="wallpaper"
          style={{
            backgroundImage: `url(${assetUrl(wallpaper ?? `/wallpapers/${settings.wallpaper}.avif`)})`,
            filter: `brightness(${(settings.brightness / 100) * (settings.dynamicWallpaper && new Date().getHours() >= 18 ? 0.72 : 1)})`,
          }}
        />
        <div className="wallpaper-shade" />
        <Desktop />
        <WindowManager />
        <MenuBar />
        <Dock />
        <Notifications />
        <Spotlight />
        <TextContextMenu />
      </main>
    </MotionConfig>
  )
}
