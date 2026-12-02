import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, Check, X } from 'lucide-react'
import { useNotificationStore, type DesktopNotification } from '../store/notifications'
import { IconButton } from '../shared/ui'
import { useClock } from '../hooks/useClock'

function NotificationCard({
  item,
  toast = false,
}: {
  readonly item: DesktopNotification
  readonly toast?: boolean
}) {
  const dismiss = useNotificationStore((state) => state.dismissToast)
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => dismiss(item.id), 5000)
    return () => window.clearTimeout(timer)
  }, [item.id, toast, dismiss])
  return (
    <motion.article
      className="notification-card glass"
      layout
      initial={{ opacity: 0, x: 35 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
    >
      <span className="notification-icon">
        <Bell size={18} />
      </span>
      <div>
        <div className="notification-source">
          PratapSetu
          <span>
            {new Date(item.timestamp).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </span>
        </div>
        <h3>{item.title}</h3>
        <p>{item.message}</p>
      </div>
      <IconButton
        label={`Dismiss ${item.title}`}
        onClick={() => (toast ? dismiss(item.id) : useNotificationStore.getState().remove(item.id))}
      >
        <X size={12} />
      </IconButton>
    </motion.article>
  )
}
export default function Notifications() {
  const items = useNotificationStore((state) => state.items)
  const toasts = useNotificationStore((state) => state.toasts)
  const open = useNotificationStore((state) => state.panelOpen)
  const now = useClock()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getDay()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return (
    <>
      <div className="toast-stack" role="status" aria-live="polite">
        <AnimatePresence>
          {!open &&
            items
              .filter((item) => toasts.includes(item.id))
              .map((item) => <NotificationCard key={item.id} item={item} toast />)}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {open && (
          <>
            <motion.button
              className="panel-backdrop"
              aria-label="Close Notification Center"
              onClick={() => useNotificationStore.getState().togglePanel()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.aside
              className="notification-center"
              aria-label="Notification Center"
              initial={{ x: 380, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 380, opacity: 0 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            >
              <div className="notification-date">
                <span>{now.toLocaleDateString('en-US', { weekday: 'long' })}</span>
                <h2>{now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</h2>
              </div>
              <div className="calendar-widget glass">
                <header>
                  <span>{now.toLocaleDateString('en-US', { month: 'long' }).toUpperCase()}</span>
                  <b>{now.getFullYear()}</b>
                </header>
                <div className="widget-calendar-grid">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                    <b key={`day-${index}`}>{day}</b>
                  ))}
                  {Array.from({ length: start }, (_, index) => (
                    <span key={`empty-${index}`} />
                  ))}
                  {Array.from({ length: days }, (_, index) => (
                    <span key={index} className={index + 1 === now.getDate() ? 'today' : ''}>
                      {index + 1}
                    </span>
                  ))}
                </div>
              </div>
              <div className="notification-heading">
                <h3>Notifications</h3>
                {items.length > 0 && (
                  <button onClick={() => useNotificationStore.getState().clear()}>Clear all</button>
                )}
              </div>
              <div className="notification-items">
                <AnimatePresence>
                  {items.map((item) => (
                    <NotificationCard key={item.id} item={item} />
                  ))}
                </AnimatePresence>
                {items.length === 0 && (
                  <div className="no-notifications glass">
                    <Check size={24} />
                    <span>You’re all caught up.</span>
                  </div>
                )}
              </div>
              <span className="notification-footer">A little more present.</span>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
