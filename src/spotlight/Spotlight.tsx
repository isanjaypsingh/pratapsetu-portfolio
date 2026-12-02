import { useDeferredValue, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, Search } from 'lucide-react'
import { useSearchStore } from '../store/search'
import { useFilesystemStore } from '../store/filesystem'
import { useWindowStore } from '../store/windows'
import { apps, type AppDefinition } from '../app/registry'
import { AppIcon, FileIcon } from '../shared/AppIcon'
import { openNode } from '../filesystem/actions'
import { cn } from '../shared/utils'
import type { FileNode } from '../types'

type SearchResult =
  | { readonly kind: 'app'; readonly app: AppDefinition }
  | { readonly kind: 'file'; readonly node: FileNode }
export default function Spotlight() {
  const isOpen = useSearchStore((state) => state.isOpen)
  const query = useSearchStore((state) => state.query)
  const setOpen = useSearchStore((state) => state.setOpen)
  const nodes = useFilesystemStore((state) => state.nodes)
  const [index, setIndex] = useState(0)
  const deferred = useDeferredValue(query).toLowerCase()
  const results: readonly SearchResult[] = [
    ...apps
      .filter(
        (entry) =>
          entry.id !== 'about' &&
          (entry.name.toLowerCase().includes(deferred) ||
            entry.description.toLowerCase().includes(deferred)),
      )
      .map((app): SearchResult => ({ kind: 'app', app })),
    ...nodes
      .filter(
        (entry) =>
          entry.parentId !== null &&
          entry.parentId !== 'trash' &&
          (deferred
            ? entry.name.toLowerCase().includes(deferred)
            : entry.id === 'readme' || entry.id === 'documents'),
      )
      .map((node): SearchResult => ({ kind: 'file', node })),
  ].slice(0, 12)
  const choose = (result: SearchResult | undefined): void => {
    if (!result) return
    if (result.kind === 'app') useWindowStore.getState().open(result.app.id)
    else openNode(result.node)
    setOpen(false)
  }
  return (
    <Dialog.Root open={isOpen} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="spotlight-overlay" />
        <Dialog.Content
          className="spotlight-panel glass"
          aria-describedby="spotlight-description"
          onOpenAutoFocus={() => setIndex(0)}
        >
          <Dialog.Title className="sr-only">Spotlight Search</Dialog.Title>
          <Dialog.Description id="spotlight-description" className="sr-only">
            Search applications, files, and folders.
          </Dialog.Description>
          <div className="spotlight-input">
            <Search size={26} strokeWidth={1.8} />
            <input
              role="combobox"
              aria-label="Spotlight Search"
              aria-autocomplete="list"
              aria-controls="spotlight-results"
              aria-expanded="true"
              aria-activedescendant={results[index] ? `spotlight-result-${index}` : undefined}
              placeholder="Spotlight Search"
              value={query}
              onChange={(event) => {
                useSearchStore.getState().setQuery(event.target.value)
                setIndex(0)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setIndex(Math.min(results.length - 1, index + 1))
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setIndex(Math.max(0, index - 1))
                }
                if (event.key === 'Enter') {
                  event.preventDefault()
                  choose(results[index])
                }
              }}
            />
            <span className="spotlight-command">⌘</span>
          </div>
          <div
            className="spotlight-results"
            role="listbox"
            id="spotlight-results"
            aria-label="Search results"
          >
            {results.length === 0 && (
              <div className="empty-state">
                <Search size={28} />
                <h3>No results for “{query}”</h3>
              </div>
            )}
            {results.map((result, resultIndex) => (
              <button
                key={result.kind === 'app' ? result.app.id : result.node.id}
                id={`spotlight-result-${resultIndex}`}
                role="option"
                aria-selected={index === resultIndex}
                className={cn('spotlight-result', index === resultIndex && 'selected')}
                onMouseMove={() => setIndex(resultIndex)}
                onClick={() => choose(result)}
              >
                {result.kind === 'app' ? (
                  <AppIcon id={result.app.id} size={34} />
                ) : (
                  <FileIcon node={result.node} size={32} />
                )}
                <span>
                  <b>{result.kind === 'app' ? result.app.name : result.node.name}</b>
                  <small>
                    {result.kind === 'app'
                      ? result.app.description
                      : result.node.kind === 'folder'
                        ? 'Folder'
                        : 'Document'}
                  </small>
                </span>
                <span className="result-kind">
                  {result.kind === 'app'
                    ? 'Application'
                    : result.node.kind === 'folder'
                      ? 'Folder'
                      : 'File'}
                </span>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
          <footer>
            <span>PratapSetu</span>
            <span>{results.length} results</span>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
