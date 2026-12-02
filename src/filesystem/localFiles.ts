import { useFilesystemStore } from '../store/filesystem'
import { readRecord, writeRecord } from '../persistence/database'
import { downloadText } from '../persistence/backups'
import type { FileNode } from '../types'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const excludedDirectories = new Set(['.git', 'node_modules', 'dist', 'build', '.venv'])
const nativeTokens = new Map<string, string>()
export function isCodeFile(name: string): boolean {
  return /\.(?:[cm]?[jt]sx?|json|css|html?|py|ya?ml|sh|sql|rs|go|java|c|cpp|h|xml|toml)$/i.test(
    name,
  )
}
export async function nodeFromFile(file: File, parentId: string): Promise<FileNode> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} exceeds 10 MB`)
  if (!file.name || file.name.length > 240 || /[\\/\0]/.test(file.name))
    throw new Error('Unsupported file name')
  const image = /\.(png|jpe?g|webp|avif)$/i.test(file.name)
  let content: string
  if (image) {
    const mime = /\.png$/i.test(file.name)
      ? 'image/png'
      : /\.webp$/i.test(file.name)
        ? 'image/webp'
        : /\.avif$/i.test(file.name)
          ? 'image/avif'
          : 'image/jpeg'
    content = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Invalid image'))
      reader.onerror = () => reject(new Error(`Cannot read ${file.name}`))
      reader.readAsDataURL(new Blob([file], { type: mime }))
    })
  } else {
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    } catch {
      throw new Error(`${file.name} is not valid UTF-8 text`)
    }
    if (content.includes('\0'))
      throw new Error(`${file.name} appears to be binary; choose a text file or supported image`)
  }
  return {
    id: crypto.randomUUID(),
    name: file.name,
    kind: 'file',
    format: image ? 'image' : 'text',
    content,
    parentId,
    modified: new Date().toISOString(),
    color: 'blue',
    size: `${Math.max(1, Math.ceil(file.size / 1024))} KB`,
  }
}
export async function importBrowserFiles(
  files: readonly File[],
  parentId = 'documents',
): Promise<readonly string[]> {
  if (files.length > 500) throw new Error('Import at most 500 files at a time')
  const nodes: FileNode[] = []
  const folders = new Map<string, string>()
  for (const file of files) {
    const segments = (file.webkitRelativePath || file.name).split('/').filter(Boolean)
    if (segments.some((segment) => excludedDirectories.has(segment))) continue
    let parent = parentId
    let path = ''
    for (const segment of segments.slice(0, -1)) {
      path += `/${segment}`
      let id = folders.get(path)
      if (!id) {
        id = crypto.randomUUID()
        folders.set(path, id)
        nodes.push({
          id,
          name: segment,
          kind: 'folder',
          parentId: parent,
          color: 'blue',
          modified: new Date().toISOString(),
        })
      }
      parent = id
    }
    nodes.push(await nodeFromFile(file, parent))
  }
  useFilesystemStore.getState().addNodes(nodes)
  return nodes.map((node) => node.id)
}
export async function chooseLocalFiles(parentId = 'documents'): Promise<readonly string[]> {
  if (window.pratapsetuNative) {
    const files = await window.pratapsetuNative.openFiles()
    const nodes: FileNode[] = files.map((file) => {
      const id = crypto.randomUUID()
      nativeTokens.set(id, file.token)
      return {
        id,
        kind: 'file',
        format: 'text',
        name: file.name,
        content: file.content,
        size: `${Math.max(1, Math.ceil(new Blob([file.content]).size / 1024))} KB`,
        parentId,
        color: 'blue',
        modified: new Date().toISOString(),
      }
    })
    useFilesystemStore.getState().addNodes(nodes)
    return nodes.map((node) => node.id)
  }
  if (!('showOpenFilePicker' in window)) throw new Error('Use Import files in this browser')
  const handles = await window.showOpenFilePicker({ multiple: true })
  const nodes = await Promise.all(
    handles.map(async (handle) => {
      const node = await nodeFromFile(await handle.getFile(), parentId)
      await writeRecord(`handle:${node.id}`, handle)
      return node
    }),
  )
  useFilesystemStore.getState().addNodes(nodes)
  return nodes.map((node) => node.id)
}
export async function chooseLocalFolder(parentId = 'documents'): Promise<number> {
  if (!('showDirectoryPicker' in window)) throw new Error('Use Import folder in this browser')
  const directory = await window.showDirectoryPicker({ mode: 'read' })
  const nodes: FileNode[] = []
  const handles: { readonly id: string; readonly handle: FileSystemFileHandle }[] = []
  const visit = async (
    folder: FileSystemDirectoryHandle,
    parent: string,
    depth: number,
  ): Promise<void> => {
    if (depth > 12 || nodes.length > 500)
      throw new Error('Folder is too large; choose a smaller folder (500 items, 12 levels maximum)')
    const id = crypto.randomUUID()
    nodes.push({
      id,
      name: folder.name,
      kind: 'folder',
      parentId: parent,
      color: 'blue',
      modified: new Date().toISOString(),
    })
    for await (const entry of folder.values()) {
      if (nodes.length >= 500) throw new Error('Folder exceeds 500 items')
      if (entry.kind === 'directory') {
        if (!excludedDirectories.has(entry.name)) await visit(entry, id, depth + 1)
      } else {
        const node = await nodeFromFile(await entry.getFile(), id)
        nodes.push(node)
        handles.push({ id: node.id, handle: entry })
      }
    }
  }
  await visit(directory, parentId, 0)
  for (const { id, handle } of handles) await writeRecord(`handle:${id}`, handle)
  await writeRecord(`directory:${nodes[0]?.id ?? crypto.randomUUID()}`, directory)
  useFilesystemStore.getState().addNodes(nodes)
  return nodes.length
}
export async function saveToRealFile(node: FileNode, saveAs = false): Promise<void> {
  if (node.kind !== 'file' || node.format !== 'text')
    throw new Error('Only text and code files can be written back')
  const bridge = window.pratapsetuNative
  if (bridge) {
    const token = nativeTokens.get(node.id)
    const saved =
      token && !saveAs
        ? await bridge.saveFile(token, node.content)
        : await bridge.saveAs(node.name, node.content)
    if (!saved) throw new DOMException('Save cancelled', 'AbortError')
    return
  }
  let handle = saveAs ? undefined : await readRecord<FileSystemFileHandle>(`handle:${node.id}`)
  if (!handle && 'showSaveFilePicker' in window)
    handle = await window.showSaveFilePicker({ suggestedName: node.name })
  if (!handle) {
    downloadText(node.name, node.content, 'text/plain')
    return
  }
  const descriptor = { mode: 'readwrite' } satisfies FileSystemHandlePermissionDescriptor
  if (
    (await handle.queryPermission(descriptor)) !== 'granted' &&
    (await handle.requestPermission(descriptor)) !== 'granted'
  )
    throw new Error('Write permission was not granted')
  const writable = await handle.createWritable()
  try {
    await writable.write(node.content)
    await writable.close()
  } catch (error) {
    await writable.abort()
    throw error
  }
  await writeRecord(`handle:${node.id}`, handle)
}
