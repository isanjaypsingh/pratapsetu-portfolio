import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { IconButton } from '../../shared/ui'
import { cn } from '../../shared/utils'

interface CalendarEvent {
  readonly id: string
  readonly date: string
  readonly title: string
}
export default function Calendar() {
  const [date, setDate] = useState(() => new Date())
  const [selected, setSelected] = useState(() => new Date().toDateString())
  const [events, setEvents] = useState<readonly CalendarEvent[]>([])
  const [draft, setDraft] = useState('')
  const first = new Date(date.getFullYear(), date.getMonth(), 1)
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const changeMonth = (amount: number): void =>
    setDate(new Date(date.getFullYear(), date.getMonth() + amount, 1))
  return (
    <div className="calendar-app">
      <div className="calendar-toolbar">
        <h2>
          {date.toLocaleDateString('en-US', { month: 'long' })}
          <span>{date.getFullYear()}</span>
        </h2>
        <IconButton label="Previous month" onClick={() => changeMonth(-1)}>
          <ChevronLeft size={18} />
        </IconButton>
        <button className="secondary-button" onClick={() => setDate(new Date())}>
          Today
        </button>
        <IconButton label="Next month" onClick={() => changeMonth(1)}>
          <ChevronRight size={18} />
        </IconButton>
      </div>
      <div className="calendar-week">
        {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {Array.from({ length: Math.ceil((first.getDay() + days) / 7) * 7 }, (_, index) => {
          const day = index - first.getDay() + 1
          const value = new Date(date.getFullYear(), date.getMonth(), day).toDateString()
          return (
            <button
              key={index}
              disabled={day < 1 || day > days}
              className={cn(
                value === selected && 'selected',
                value === new Date().toDateString() && 'today',
              )}
              onClick={() => setSelected(value)}
            >
              <span>{day > 0 && day <= days ? day : ''}</span>
              {events
                .filter((entry) => entry.date === value)
                .map((entry) => (
                  <small key={entry.id}>{entry.title}</small>
                ))}
            </button>
          )
        })}
      </div>
      <form
        className="calendar-event-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) {
            setEvents([...events, { id: crypto.randomUUID(), date: selected, title: draft.trim() }])
            setDraft('')
          }
        }}
      >
        <span>{selected}</span>
        <input
          aria-label="New calendar event"
          placeholder="Make a little time for..."
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <IconButton type="submit" label="Add event">
          <Plus size={18} />
        </IconButton>
      </form>
    </div>
  )
}
