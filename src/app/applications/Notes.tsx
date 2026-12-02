import { FileText, SquarePen } from 'lucide-react'
import { useFilesystemStore } from '../../store/filesystem'
import { useWindowStore } from '../../store/windows'
import type { AppProps } from '../../types'

export default function Notes({ resourceId }: AppProps) {
  const nodes = useFilesystemStore((state) => state.nodes)
  const updateContent = useFilesystemStore((state) => state.updateContent)
  const notes = nodes.filter(
    (entry) =>
      entry.kind === 'file' &&
      (entry.format === 'text' || entry.format === 'pdf') &&
      entry.parentId !== 'trash',
  )
  const selected = resourceId ?? 'ideas'
  const note = notes.find((entry) => entry.id === selected)
  return (
    <div className="notes-app">
      <aside>
        <h3>
          <SquarePen size={17} />
          All Notes<span>{notes.length}</span>
        </h3>
        {notes.map((entry) => (
          <button
            className={selected === entry.id ? 'active' : ''}
            key={entry.id}
            onClick={() => useWindowStore.getState().open('notes', entry.id)}
          >
            <b>
              <FileText size={13} />
              {entry.name}
            </b>
            <span>
              {new Date(entry.modified).toLocaleDateString()}
              <small>{entry.kind === 'file' ? entry.content.slice(0, 36) : ''}</small>
            </span>
          </button>
        ))}
      </aside>
      <section>
        {note?.kind === 'file' ? (
          <>
            <div className="note-date">
              {new Date(note.modified).toLocaleString('en-US', {
                dateStyle: 'long',
                timeStyle: 'short',
              })}
              <span>{note.format === 'pdf' ? 'Preview' : 'Saved locally'}</span>
            </div>
            <textarea
              key={note.id}
              aria-label="Note content"
              readOnly={note.format === 'pdf'}
              value={note.content}
              onChange={(event) => updateContent(note.id, event.target.value)}
              spellCheck={false}
            />
          </>
        ) : (
          <div className="empty-state">Select a note</div>
        )}
      </section>
    </div>
  )
}
