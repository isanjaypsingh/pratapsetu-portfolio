import { useMemo, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { openSearchPanel } from '@codemirror/search'
import { EditorView } from '@codemirror/view'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Code2, Download, History, Plus, RotateCcw, Save, Search, X } from 'lucide-react'
import { useFilesystemStore } from '../../store/filesystem'
import { useWindowStore } from '../../store/windows'
import { useNotificationStore } from '../../store/notifications'
import { useSettingsStore } from '../../store/settings'
import { checkpoint, listRevisions } from '../../persistence/revisions'
import { flushWrites, usePersistenceStatus } from '../../persistence/database'
import { saveToRealFile } from '../../filesystem/localFiles'
import { useSystemAppearance } from '../../hooks/useSystemAppearance'
import { IconButton } from '../../shared/ui'
import type { AppProps } from '../../types'

function language(name: string) {
  if (/\.[cm]?[jt]sx?$/i.test(name))
    return [javascript({ typescript: /\.tsx?$/i.test(name), jsx: /\.[jt]sx$/i.test(name) })]
  if (/\.json$/i.test(name)) return [json()]
  if (/\.css$/i.test(name)) return [css()]
  if (/\.html?$/i.test(name)) return [html()]
  if (/\.md$/i.test(name)) return [markdown()]
  if (/\.py$/i.test(name)) return [python()]
  return []
}

export default function CodeEditor({ resourceId }: AppProps) {
  const nodes = useFilesystemStore((state) => state.nodes)
  const file = nodes.find((node) => node.id === (resourceId ?? 'ideas'))
  const extensions = useMemo(
    () => [
      ...language(file?.name ?? ''),
      EditorView.contentAttributes.of({ 'aria-label': 'Code editor content' }),
      EditorView.domEventHandlers({
        'pratapsetu-replace-text': (event: Event, editor: EditorView) => {
          if (!(event instanceof CustomEvent) || typeof event.detail !== 'string') return false
          const { from, to } = editor.state.selection.main
          editor.dispatch({
            changes: { from, to, insert: event.detail },
            selection: { anchor: from + event.detail.length },
            userEvent: 'input.paste',
          })
          event.preventDefault()
          return true
        },
        'pratapsetu-select-all': (event: Event, editor: EditorView) => {
          editor.dispatch({ selection: { anchor: 0, head: editor.state.doc.length } })
          event.preventDefault()
          return true
        },
      }),
    ],
    [file?.name],
  )
  const files = nodes.filter(
    (node) => node.kind === 'file' && node.format === 'text' && node.parentId !== 'trash',
  )
  const [historyOpen, setHistoryOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [view, setView] = useState<EditorView | null>(null)
  const [busy, setBusy] = useState(false)
  const client = useQueryClient()
  const appearance = useSettingsStore((state) => state.appearance)
  const systemDark = useSystemAppearance()
  const error = usePersistenceStatus((state) => state.error)
  const revisions = useQuery({
    queryKey: ['revisions', file?.id, file?.modified],
    queryFn: () => listRevisions(file?.id ?? ''),
    enabled: historyOpen && file !== undefined,
  })
  const dark = appearance === 'dark' || (appearance === 'auto' && systemDark)
  const action = async (operation: () => Promise<void>): Promise<void> => {
    setBusy(true)
    try {
      await operation()
      await client.invalidateQueries({ queryKey: ['revisions'] })
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === 'AbortError'))
        useNotificationStore
          .getState()
          .push(
            'Editor action failed',
            failure instanceof Error ? failure.message : 'Action unavailable',
          )
    } finally {
      setBusy(false)
    }
  }
  const save = async (): Promise<void> => {
    if (!file) return
    await checkpoint(file, 'save')
    await flushWrites()
    if (usePersistenceStatus.getState().error) throw new Error('Workspace storage is unavailable')
    useNotificationStore.getState().push('Checkpoint saved', file.name)
  }
  return (
    <div
      className="code-editor-app"
      onKeyDownCapture={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault()
          event.stopPropagation()
          void action(save)
        }
      }}
    >
      <aside className="editor-files">
        <h3>
          <Code2 size={15} />
          Workspace files
        </h3>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            try {
              const id = useFilesystemStore.getState().createTextFile(newName)
              useWindowStore.getState().open('editor', id)
              setNewName('')
            } catch (failure) {
              useNotificationStore
                .getState()
                .push(
                  'File could not be created',
                  failure instanceof Error ? failure.message : 'Invalid name',
                )
            }
          }}
        >
          <input
            aria-label="New code file name"
            placeholder="new-file.ts"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
          <IconButton type="submit" label="Create code file" disabled={!newName.trim()}>
            <Plus size={15} />
          </IconButton>
        </form>
        {files.map((node) => (
          <button
            key={node.id}
            className={file?.id === node.id ? 'active' : ''}
            onClick={() => useWindowStore.getState().open('editor', node.id)}
          >
            <Code2 size={13} />
            <span>{node.name}</span>
          </button>
        ))}
      </aside>
      <section className="editor-workbench">
        <header className="editor-toolbar">
          <span>{file?.name ?? 'Code Editor'}</span>
          <IconButton
            label="Search in code"
            disabled={!view}
            onClick={() => {
              if (view) {
                openSearchPanel(view)
                view.focus()
              }
            }}
          >
            <Search size={16} />
          </IconButton>
          <IconButton
            label="Save checkpoint"
            disabled={!file || busy}
            onClick={() => {
              void action(save)
            }}
          >
            <Save size={16} />
          </IconButton>
          <IconButton
            label="Save code to disk"
            disabled={!file || busy}
            onClick={() => {
              if (file) void action(() => saveToRealFile(file))
            }}
          >
            <Download size={16} />
          </IconButton>
          <IconButton
            label="Revision history"
            aria-pressed={historyOpen}
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            <History size={16} />
          </IconButton>
        </header>
        <div className="editor-content">
          {file?.kind === 'file' && file.format === 'text' ? (
            <CodeMirror
              key={file.id}
              value={file.content}
              height="100%"
              theme={dark ? 'dark' : 'light'}
              extensions={extensions}
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
                searchKeymap: true,
              }}
              onCreateEditor={(editor) => setView(editor)}
              onChange={(value) => useFilesystemStore.getState().updateContent(file.id, value)}
              aria-label="Code editor"
            />
          ) : (
            <div className="empty-state">
              <Code2 size={35} />
              <h3>Select or create a text file</h3>
            </div>
          )}
          {historyOpen && (
            <aside className="revision-panel">
              <header>
                <b>Revision history</b>
                <IconButton label="Close revision history" onClick={() => setHistoryOpen(false)}>
                  <X size={14} />
                </IconButton>
              </header>
              {revisions.isPending ? (
                <p>Loading revisions...</p>
              ) : revisions.isError ? (
                <p role="alert">Revision history is unavailable.</p>
              ) : revisions.data.length === 0 ? (
                <p>No checkpoints yet.</p>
              ) : (
                revisions.data.map((revision) => (
                  <article key={revision.id}>
                    <time>{new Date(revision.createdAt).toLocaleString()}</time>
                    <pre>{revision.content.slice(0, 160) || '(empty file)'}</pre>
                    <button
                      className="secondary-button"
                      disabled={busy || !file}
                      onClick={() => {
                        if (file)
                          void action(async () => {
                            await checkpoint(file, 'restore')
                            useFilesystemStore.getState().updateContent(file.id, revision.content)
                            await flushWrites()
                          })
                      }}
                    >
                      <RotateCcw size={12} />
                      Restore revision
                    </button>
                  </article>
                ))
              )}
            </aside>
          )}
        </div>
        <footer className="editor-status">
          <span>{error ? 'Storage error: changes are in memory' : 'Autosave · IndexedDB'}</span>
          <span>
            {file?.kind === 'file'
              ? `${file.content.split('\n').length} lines · ${new Blob([file.content]).size} bytes`
              : ''}
          </span>
          <span>UTF-8</span>
        </footer>
      </section>
    </div>
  )
}
