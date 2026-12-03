import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('workspace backups export, import, and restore durable files', async ({ page }, testInfo) => {
  await page.goto('./app/settings')
  await page.getByRole('button', { name: 'Workspace & data', exact: true }).click()
  await page.getByRole('button', { name: 'Create backup', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Restore Manual backup', exact: true }),
  ).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export workspace', exact: true }).click()
  const file = await download
  const path = await file.path()
  if (!path) throw new Error('Missing backup download')
  const content = await readFile(path, 'utf8')
  expect(content).toContain('"product": "PratapSetu"')
  await page.getByLabel('Import workspace backup', { exact: true }).setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(content),
  })
  await expect(
    page.getByRole('dialog', { name: 'Restore workspace backup?', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Restore backup', exact: true }).click()
  await expect(
    page.getByRole('dialog', { name: 'Restore workspace backup?', exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Restore Before restore', exact: true }),
  ).toBeVisible()
  await page.screenshot({
    path: testInfo.outputPath('workspace-tools.png'),
    animations: 'disabled',
  })
})

test('local upload imports user-selected source files and opens the syntax editor', async ({
  page,
}) => {
  await page.goto('./app/settings')
  await page.getByRole('button', { name: 'Workspace & data', exact: true }).click()
  await page.getByLabel('Import local files', { exact: true }).setInputFiles({
    name: 'example.ts',
    mimeType: 'text/plain',
    buffer: Buffer.from('export const answer: number = 42\n'),
  })
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  await finder.getByRole('button', { name: 'example.ts 1 KB', exact: true }).dblclick()
  await expect(page.getByRole('dialog', { name: 'Code Editor', exact: true })).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: 'Code editor content', exact: true }),
  ).toContainText('export const answer')
  await expect(page.locator('.cm-content span').first()).toBeVisible()
})

test('code search and revision restoration preserve checkpoints', async ({ page }, testInfo) => {
  await page.goto('./app/editor')
  await page.getByRole('textbox', { name: 'New code file name', exact: true }).fill('demo.ts')
  await page.getByRole('button', { name: 'Create code file', exact: true }).click()
  const editor = page.getByRole('textbox', { name: 'Code editor content', exact: true })
  await editor.fill('export const total: number = 42')
  await page.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Checkpoint saved')
  await editor.fill('export const total: number = 99')
  await page.getByRole('button', { name: 'Search in code', exact: true }).click()
  await page.locator('.cm-search input[name="search"]').fill('total')
  await page.getByRole('button', { name: 'Revision history', exact: true }).click()
  const checkpoint = page
    .locator('.revision-panel article')
    .filter({ hasText: 'export const total: number = 42' })
  await checkpoint.getByRole('button', { name: 'Restore revision', exact: true }).click()
  await page.getByRole('button', { name: 'Close revision history', exact: true }).click()
  await expect(editor).toContainText('export const total: number = 42')
  await page.screenshot({ path: testInfo.outputPath('code-editor.png'), animations: 'disabled' })
})

test('snapped windows switch with the keyboard and restore from IndexedDB', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await page.getByRole('heading', { name: 'Documents', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Open Spotlight', exact: true }).click()
  await page.getByRole('combobox', { name: 'Spotlight Search' }).fill('Terminal')
  await page.getByRole('combobox', { name: 'Spotlight Search' }).press('Enter')
  const terminal = page.getByRole('dialog', { name: 'Terminal', exact: true })
  await expect(terminal).toBeVisible()
  await page.keyboard.press('Control+Alt+ArrowRight')
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Missing viewport')
  await expect(terminal).toHaveCSS(
    'left',
    `${viewport.width < 700 ? 0 : Math.floor(viewport.width / 2)}px`,
  )
  await page.keyboard.press('Control+Backquote')
  await expect(page.getByRole('dialog', { name: 'Finder', exact: true })).toHaveClass(
    /window-active/,
  )
  await page.keyboard.press('Control+Shift+Backquote')
  await expect(terminal).toHaveClass(/window-active/)
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve, reject) => {
            const request = indexedDB.open('pratapsetu-workspace')
            request.onerror = () => reject(new Error('Cannot read session'))
            request.onsuccess = () => {
              const database = request.result
              const read = database
                .transaction('records')
                .objectStore('records')
                .get('window-session')
              read.onsuccess = () => {
                const text = JSON.stringify(read.result)
                database.close()
                resolve(text.includes('"appId":"terminal"') && text.includes('"mode":"snapped"'))
              }
              read.onerror = () => reject(new Error('Session read failed'))
            }
          }),
      ),
    )
    .toBe(true)
  await page.reload()
  await expect(terminal).toBeVisible()
  await expect(terminal).toHaveCSS(
    'left',
    `${viewport.width < 700 ? 0 : Math.floor(viewport.width / 2)}px`,
  )
  await expect(page.getByRole('dialog', { name: 'Finder', exact: true })).toHaveCount(1)
  await terminal.getByRole('button', { name: 'Window options', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Restore Window', exact: true }).click()
  await expect(terminal.getByRole('separator')).toHaveCount(8)
  const titlebar = await terminal.locator('.window-titlebar').boundingBox()
  if (!titlebar) throw new Error('Missing draggable title bar')
  await page.mouse.move(titlebar.x + titlebar.width / 2, titlebar.y + titlebar.height / 2)
  await page.mouse.down()
  await page.mouse.move(8, titlebar.y + titlebar.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(terminal).toHaveCSS('left', '0px')
  await expect(terminal.getByRole('separator')).toHaveCount(0)
})

test('user-approved browser handles import folders and save code back to the selected file', async ({
  page,
}) => {
  await page.goto('./app/settings')
  await page.getByRole('button', { name: 'Workspace & data', exact: true }).click()
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const directory = await root.getDirectoryHandle('selected-project', { create: true })
    const handle = await directory.getFileHandle('permission.ts', { create: true })
    const writable = await handle.createWritable()
    await writable.write('export const permission = true')
    await writable.close()
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: () => {
        document.documentElement.setAttribute('data-file-picker', 'opened')
        return Promise.resolve([handle])
      },
    })
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: () => {
        document.documentElement.setAttribute('data-folder-picker', 'opened')
        return Promise.resolve(directory)
      },
    })
  })
  await page.getByRole('button', { name: 'Open local files', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-file-picker', 'opened')
  await page
    .getByRole('dialog', { name: 'Finder', exact: true })
    .getByRole('button', { name: 'permission.ts 1 KB', exact: true })
    .dblclick()
  const content = page.getByRole('textbox', { name: 'Code editor content', exact: true })
  await content.fill('export const permission = "saved"')
  await page.getByRole('button', { name: 'Save code to disk', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const root = await navigator.storage.getDirectory()
        const folder = await root.getDirectoryHandle('selected-project')
        return (await (await folder.getFileHandle('permission.ts')).getFile()).text()
      }),
    )
    .toBe('export const permission = "saved"')
  await page
    .getByRole('dialog', { name: 'Code Editor', exact: true })
    .getByRole('button', { name: 'Close Code Editor', exact: true })
    .click()
  await page
    .getByRole('dialog', { name: 'Finder', exact: true })
    .getByRole('button', { name: 'Close Finder', exact: true })
    .click()
  await page.getByRole('button', { name: 'Open local folder', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-folder-picker', 'opened')
  await expect(
    page
      .getByRole('dialog', { name: 'Finder', exact: true })
      .getByRole('button', { name: 'selected-project 1 items', exact: true }),
  ).toBeVisible()
})

test('PWA installs through the browser event and opens uncached app routes offline', async ({
  page,
  context,
  baseURL,
}) => {
  if (!baseURL) throw new Error('Missing deployment base URL')
  await page.goto('./app/settings')
  await page.getByRole('button', { name: 'Workspace & data', exact: true }).click()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.defineProperty(event, 'prompt', {
      value: () => {
        document.documentElement.setAttribute('data-install-requested', 'true')
        return Promise.resolve()
      },
    })
    Object.defineProperty(event, 'userChoice', { value: Promise.resolve({ outcome: 'accepted' }) })
    window.dispatchEvent(event)
  })
  await page.getByRole('button', { name: 'Install PratapSetu', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-install-requested', 'true')
  await expect(page.getByRole('button', { name: 'Installed', exact: true })).toBeDisabled()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'System Settings', exact: true })).toBeVisible()
  await page.goto('./app/editor')
  await expect(
    page.getByRole('textbox', { name: 'Code editor content', exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(async (source) => {
      const image = new Image()
      image.src = source
      await image.decode()
      return image.naturalWidth > 0
    }, new URL('wallpapers/meadow.avif', baseURL).href),
  ).toBe(true)
  await context.setOffline(false)
})

test('code editor context-menu edits use transactions and persist', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./app/editor')
  const editor = page.getByRole('textbox', { name: 'Code editor content', exact: true })
  await editor.fill('const clipboard = true')
  await editor.press('ControlOrMeta+a')
  await editor.click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Text actions', exact: true })
  await menu.getByRole('menuitem', { name: /^Cut/ }).click()
  await expect(editor).toHaveText('')
  await editor.click({ button: 'right' })
  await menu.getByRole('menuitem', { name: /^Paste/ }).click()
  await expect(editor).toContainText('const clipboard = true')
})
