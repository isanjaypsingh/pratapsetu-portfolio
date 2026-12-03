const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  net,
  powerMonitor,
  protocol,
  session,
  shell,
} = require('electron')
const fs = require('node:fs/promises')
const { constants } = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { randomUUID } = require('node:crypto')
const {
  MAX_FILE_BYTES,
  safeAssetPath,
  suggestedName,
  textContent,
  trustedURL,
} = require('./policy.cjs')

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'pratapsetu',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      allowServiceWorkers: true,
      stream: true,
    },
  },
])
let mainWindow = null
let assetBase = '/'
let systemApproved = false
const files = new Map()
function assertSender(event) {
  if (
    !mainWindow ||
    mainWindow.isDestroyed() ||
    event.sender !== mainWindow.webContents ||
    event.senderFrame !== mainWindow.webContents.mainFrame ||
    !trustedURL(event.senderFrame.url)
  )
    throw new Error('Native access denied')
}
ipcMain.handle('pratapsetu:system', async (event) => {
  assertSender(event)
  if (!systemApproved) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Deny', 'Allow this session'],
      defaultId: 0,
      cancelId: 0,
      title: 'Native system information',
      message: 'Allow PratapSetu to read system information?',
      detail:
        'Shares the operating-system platform, CPU count, memory totals, and battery/external-power state. This does not grant shell access or control over system settings.',
    })
    if (result.response !== 1) return null
    systemApproved = true
  }
  return {
    platform: process.platform,
    cpuCount: os.cpus().length,
    totalMemory: os.totalmem(),
    freeMemory: os.freemem(),
    onBattery: powerMonitor.isOnBatteryPower(),
  }
})
ipcMain.handle('pratapsetu:open-files', async (event) => {
  assertSender(event)
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose files for PratapSetu',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Text and source code',
        extensions: [
          'txt',
          'md',
          'ts',
          'tsx',
          'js',
          'jsx',
          'json',
          'css',
          'html',
          'py',
          'rs',
          'go',
          'java',
          'sql',
          'yaml',
          'yml',
          'toml',
        ],
      },
    ],
  })
  if (result.canceled) return []
  if (result.filePaths.length > 50) throw new Error('Choose at most 50 files')
  const selected = []
  for (const chosen of result.filePaths) {
    const canonical = await fs.realpath(chosen)
    const stat = await fs.stat(canonical)
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES)
      throw new Error('Only regular text files up to 10 MB are allowed')
    const content = textContent(
      new TextDecoder('utf-8', { fatal: true }).decode(await fs.readFile(canonical)),
    )
    const token = randomUUID()
    files.set(token, { path: canonical, modified: stat.mtimeMs, size: stat.size })
    selected.push({ token, name: path.basename(canonical), content })
  }
  return selected
})
ipcMain.handle('pratapsetu:save-file', async (event, token, value) => {
  assertSender(event)
  const content = textContent(value)
  const selected = typeof token === 'string' ? files.get(token) : null
  if (!selected) throw new Error('Select this file again to grant access')
  const handle = await fs.open(selected.path, constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const current = await handle.stat()
    if (
      !current.isFile() ||
      current.mtimeMs !== selected.modified ||
      current.size !== selected.size
    )
      throw new Error('The file changed on disk; reopen it before saving')
    await handle.truncate(0)
    await handle.writeFile(content, 'utf8')
    const updated = await handle.stat()
    files.set(token, { ...selected, modified: updated.mtimeMs, size: updated.size })
  } finally {
    await handle.close()
  }
  return true
})
ipcMain.handle('pratapsetu:save-as', async (event, name, value) => {
  assertSender(event)
  const content = textContent(value)
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save a text file from PratapSetu',
    defaultPath: suggestedName(name),
  })
  if (result.canceled || !result.filePath) return false
  await fs.writeFile(result.filePath, content, { encoding: 'utf8', mode: 0o600 })
  return true
})
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 390,
    minHeight: 500,
    title: 'PratapSetu',
    backgroundColor: '#f1f5f2',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (['https:', 'http:'].includes(new URL(url).protocol)) void shell.openExternal(url)
    } catch {}
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!trustedURL(url)) event.preventDefault()
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    systemApproved = false
    files.clear()
  })
  void mainWindow.loadURL(`pratapsetu://app${assetBase}`)
}
void app.whenReady().then(async () => {
  const root = path.join(__dirname, '..', 'dist')
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.webmanifest'), 'utf8'))
  if (
    typeof manifest.scope === 'string' &&
    manifest.scope.startsWith('/') &&
    !manifest.scope.startsWith('//') &&
    manifest.scope.endsWith('/')
  )
    assetBase = manifest.scope
  protocol.handle('pratapsetu', async (request) => {
    try {
      if (!trustedURL(request.url)) return new Response('Forbidden', { status: 403 })
      const url = new URL(request.url)
      if (!url.pathname.startsWith(assetBase)) return new Response('Not found', { status: 404 })
      let file = safeAssetPath(root, `/${url.pathname.slice(assetBase.length)}`)
      const stat = await fs.stat(file).catch(() => null)
      if (!stat?.isFile()) {
        if (path.extname(url.pathname)) return new Response('Not found', { status: 404 })
        file = path.join(root, 'index.html')
      }
      const response = await net.fetch(pathToFileURL(file).href)
      const headers = new Headers(response.headers)
      headers.set(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      )
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false),
  )
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
