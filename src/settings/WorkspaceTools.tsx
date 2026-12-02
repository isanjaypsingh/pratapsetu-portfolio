import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import {
  Archive,
  Download,
  FolderOpen,
  HardDriveDownload,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react'
import {
  createBackup,
  downloadText,
  listBackups,
  restoreBackup,
  snapshot,
} from '../persistence/backups'
import { parseBackup } from '../persistence/schema'
import { chooseLocalFiles, chooseLocalFolder, importBrowserFiles } from '../filesystem/localFiles'
import { useNotificationStore } from '../store/notifications'
import { useWindowStore } from '../store/windows'
import type { NativeSystemInfo } from '../native/contract'
import { saveWindowSession } from '../persistence/session'
import { InstallControls } from '../pwa/InstallControls'

export function WorkspaceTools() {
  const client = useQueryClient()
  const backups = useQuery({ queryKey: ['workspace-backups'], queryFn: listBackups })
  const filesInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [pendingRestore, setPendingRestore] = useState<string | null>(null)
  const [nativeInfo, setNativeInfo] = useState<NativeSystemInfo | null>(null)
  const run = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true)
    try {
      await action()
      await client.invalidateQueries({ queryKey: ['workspace-backups'] })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        useNotificationStore
          .getState()
          .push(
            'Workspace action failed',
            error instanceof Error ? error.message : 'Action unavailable',
          )
    } finally {
      setBusy(false)
    }
  }
  const imported = (count: number): void => {
    useNotificationStore.getState().push('Files imported', `${count} items added to Documents.`)
    useWindowStore.getState().open('finder', 'documents')
  }
  return (
    <div className="workspace-tools">
      <InstallControls />
      <h3>Window session</h3>
      <button
        className="secondary-button"
        disabled={busy}
        onClick={() => {
          void run(async () => {
            await saveWindowSession()
            useNotificationStore
              .getState()
              .push(
                'Session saved',
                'Open windows, layout, and active documents will return on reload.',
              )
          })
        }}
      >
        Save window session
      </button>
      <h3>
        <Archive size={17} />
        Workspace backups
      </h3>
      <div className="tools-actions">
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => {
            void run(async () => {
              await createBackup()
              useNotificationStore
                .getState()
                .push('Backup created', 'A recoverable snapshot was saved in IndexedDB.')
            })
          }}
        >
          <Plus size={14} />
          Create backup
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => {
            void run(async () =>
              downloadText(
                `pratapsetu-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(await snapshot('Exported workspace'), null, 2),
              ),
            )
          }}
        >
          <Download size={14} />
          Export workspace
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => backupInput.current?.click()}
        >
          <Upload size={14} />
          Import backup
        </button>
      </div>
      <input
        hidden
        ref={backupInput}
        type="file"
        accept="application/json,.json"
        aria-label="Import workspace backup"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file)
            void run(async () => {
              const text = await file.text()
              parseBackup(text)
              setPendingRestore(text)
            })
        }}
      />
      <div className="backup-list">
        {backups.isPending ? (
          <p>Loading backups...</p>
        ) : backups.isError ? (
          <p role="alert">Backups could not be loaded.</p>
        ) : backups.data.length === 0 ? (
          <p>No saved backups.</p>
        ) : (
          backups.data.map(({ id, backup }) => (
            <div key={id}>
              <Archive size={16} />
              <span>
                <b>{backup.label}</b>
                <small>
                  {new Date(backup.createdAt).toLocaleString()} · {backup.files.length} items
                </small>
              </span>
              <button
                aria-label={`Export ${backup.label}`}
                onClick={() =>
                  downloadText(
                    `pratapsetu-backup-${backup.createdAt.slice(0, 10)}.json`,
                    JSON.stringify(backup, null, 2),
                  )
                }
              >
                <Download size={15} />
              </button>
              <button
                aria-label={`Restore ${backup.label}`}
                onClick={() => setPendingRestore(JSON.stringify(backup))}
              >
                <RotateCcw size={15} />
              </button>
            </div>
          ))
        )}
      </div>
      <h3>
        <FolderOpen size={17} />
        Local files and folders
      </h3>
      <div className="tools-actions">
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => {
            if (window.pratapsetuNative || 'showOpenFilePicker' in window)
              void run(async () => imported((await chooseLocalFiles()).length))
            else filesInput.current?.click()
          }}
        >
          <FolderOpen size={14} />
          Open local files
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => {
            if ('showDirectoryPicker' in window)
              void run(async () => imported(await chooseLocalFolder()))
            else folderInput.current?.click()
          }}
        >
          <HardDriveDownload size={14} />
          Open local folder
        </button>
      </div>
      <input
        ref={filesInput}
        hidden
        multiple
        type="file"
        aria-label="Import local files"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          void run(async () => imported((await importBrowserFiles(files)).length))
        }}
      />
      <input
        ref={(element) => {
          folderInput.current = element
          element?.setAttribute('webkitdirectory', '')
        }}
        hidden
        multiple
        type="file"
        aria-label="Import local folder"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          void run(async () => imported((await importBrowserFiles(files)).length))
        }}
      />
      <p className="device-note">
        Files are copied into this workspace. The editor writes back only when you choose Save to
        disk. Backups exclude file permissions and native access tokens. The ten newest snapshots
        are retained; revisions are capped at forty per file. Keep an exported copy outside browser
        storage.
      </p>
      <h3>Native integration</h3>
      {window.pratapsetuNative ? (
        <>
          <button
            className="secondary-button"
            onClick={() => {
              void run(async () =>
                setNativeInfo((await window.pratapsetuNative?.requestSystemAccess()) ?? null),
              )
            }}
          >
            Request native system access
          </button>
          {nativeInfo && (
            <dl className="native-information">
              <div>
                <dt>Platform</dt>
                <dd>{nativeInfo.platform}</dd>
              </div>
              <div>
                <dt>Logical processors</dt>
                <dd>{nativeInfo.cpuCount}</dd>
              </div>
              <div>
                <dt>Memory</dt>
                <dd>
                  {(nativeInfo.freeMemory / 1024 ** 3).toFixed(1)} /{' '}
                  {(nativeInfo.totalMemory / 1024 ** 3).toFixed(1)} GB free
                </dd>
              </div>
              <div>
                <dt>Power</dt>
                <dd>{nativeInfo.onBattery ? 'Battery' : 'External power'}</dd>
              </div>
            </dl>
          )}
        </>
      ) : (
        <p className="device-note">
          Browser mode. The optional Electron build provides consent-gated system information and
          user-picked file access; no native bridge is exposed on the website.
        </p>
      )}
      <Dialog.Root
        open={pendingRestore !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRestore(null)
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="confirmation-overlay" />
          <Dialog.Content className="confirmation-dialog glass">
            <Dialog.Title>Restore workspace backup?</Dialog.Title>
            <Dialog.Description>
              This replaces virtual files and preferences. A snapshot of the current workspace will
              be kept before restoration. External files will not be modified.
            </Dialog.Description>
            <div className="tools-actions">
              <Dialog.Close className="secondary-button">Cancel</Dialog.Close>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => {
                  const text = pendingRestore
                  if (text)
                    void run(async () => {
                      await restoreBackup(text)
                      setPendingRestore(null)
                      useNotificationStore
                        .getState()
                        .push(
                          'Workspace restored',
                          'Files and preferences were restored from the validated backup.',
                        )
                    })
                }}
              >
                Restore backup
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
