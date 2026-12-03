import { expect, test, type Page } from '@playwright/test'

async function revealDock(page: Page): Promise<void> {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Missing viewport')
  await page.mouse.move(viewport.width / 2, viewport.height - 2)
  await expect
    .poll(async () => {
      const bounds = await page.getByRole('navigation', { name: 'Application dock' }).boundingBox()
      return bounds !== null && bounds.y + bounds.height <= viewport.height
    })
    .toBe(true)
}

async function openDockApp(page: Page, name: string): Promise<void> {
  await revealDock(page)
  await page.getByRole('button', { name, exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
})

test('homepage hosts the workspace and legacy desktop links redirect home', async ({ page }) => {
  await expect(page).toHaveURL(/\/$/)
  await page.goto('./desktop')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
})

test('Finder navigates folders, searches, and switches views', async ({ page }) => {
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  await finder.getByRole('button', { name: 'Projects 2 items', exact: true }).dblclick()
  await expect(finder.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible()
  await finder.getByRole('button', { name: 'Go back', exact: true }).click()
  await finder.getByRole('button', { name: 'List view', exact: true }).click()
  await expect(finder.locator('.file-list-row').first()).toBeVisible()
  await finder.getByRole('button', { name: 'Columns view', exact: true }).click()
  await expect(finder.locator('.finder-column').first()).toBeVisible()
  await finder.getByRole('button', { name: 'Grid view', exact: true }).click()
  await finder.getByRole('textbox', { name: 'Search files' }).fill('Pacific')
  await expect(finder.getByRole('button', { name: 'Pacific coast.jpg 3.8 MB' })).toBeVisible()
  await expect(finder.getByRole('button', { name: 'Projects 2 items', exact: true })).toHaveCount(0)
})

test('Terminal executes commands and recalls command history', async ({ page }) => {
  await openDockApp(page, 'Open Terminal')
  const input = page.getByRole('textbox', { name: 'Terminal command' })
  await input.fill('cd Documents')
  await input.press('Enter')
  await input.fill('pwd')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('/Users/sanjay/Documents')
  await input.fill('cat "TypeScript essentials.txt"')
  await input.press('Enter')
  await expect(page.getByRole('log')).toContainText('MODEL VALID STATES')
  await input.press('ArrowUp')
  await expect(input).toHaveValue('cat "TypeScript essentials.txt"')
  await input.fill('clear')
  await input.press('Enter')
  await expect(page.getByRole('log')).toBeEmpty()
})

test('windows minimize, restore, maximize and close', async ({ page }) => {
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  const original = await finder.boundingBox()
  await page.getByRole('button', { name: 'Maximize Finder', exact: true }).click()
  await expect(finder).toHaveCSS('left', '0px')
  await page.getByRole('button', { name: 'Maximize Finder', exact: true }).click()
  expect(await finder.boundingBox()).toEqual(original)
  await page.getByRole('button', { name: 'Minimize Finder', exact: true }).click()
  await expect(finder).toBeHidden()
  await openDockApp(page, 'Open Finder')
  await expect(finder).toBeVisible()
  await page.getByRole('button', { name: 'Close Finder', exact: true }).click()
  await expect(finder).toHaveCount(0)
})

test('Spotlight opens with the keyboard and launches matching apps', async ({ page }) => {
  await page.keyboard.press('Control+Space')
  const search = page.getByRole('combobox', { name: 'Spotlight Search' })
  await expect(search).toBeFocused()
  await search.fill('terminal')
  await expect(page.getByRole('option')).toHaveCount(1)
  await search.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Terminal command' })).toBeVisible()
  await expect(search).toHaveCount(0)
})

test('settings update live and persist across reloads', async ({ page }) => {
  await openDockApp(page, 'Open System Settings')
  const settings = page.getByRole('dialog', { name: 'System Settings', exact: true })
  await settings.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await settings.getByRole('button', { name: 'Wallpapers', exact: true }).click()
  await settings.getByRole('button', { name: 'The coast Pacific', exact: true }).click()
  await expect(page.locator('.wallpaper')).toHaveCSS('background-image', /coast\.avif/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.locator('.wallpaper')).toHaveCSS('background-image', /coast\.avif/)
})

test('notifications open, clear and auto-dismiss toasts', async ({ page }) => {
  await page.getByRole('button', { name: /^Open Notification Center/ }).click()
  const center = page.getByRole('complementary', { name: 'Notification Center' })
  await expect(center.getByText('Welcome home', { exact: true })).toBeVisible()
  await center.getByRole('button', { name: 'Clear all', exact: true }).click()
  await expect(center.getByText('You’re all caught up.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Open Notification Center/ }).click()
  await openDockApp(page, 'Open System Settings')
  await page.getByRole('button', { name: 'General', exact: true }).click()
  await page.getByRole('button', { name: 'Restore default settings', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Settings restored')
  await expect(page.getByRole('status')).toBeEmpty({ timeout: 8000 })
})

test('desktop context menu creates a folder and windows remain contained', async ({
  page,
}, testInfo) => {
  await page.getByRole('button', { name: 'Minimize Finder', exact: true }).click()
  await page.locator('.desktop-surface').click({ button: 'right', position: { x: 25, y: 380 } })
  await page.getByRole('menuitem', { name: 'New Folder', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Untitled folder', exact: true })).toBeVisible()
  await openDockApp(page, 'Open Finder')
  const bounds = await page.getByRole('dialog', { name: 'Finder', exact: true }).boundingBox()
  const viewport = page.viewportSize()
  expect(bounds).not.toBeNull()
  expect(viewport).not.toBeNull()
  if (!bounds || !viewport) throw new Error('Missing window geometry')
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
  await page.screenshot({ path: testInfo.outputPath('desktop.png') })
})

test('example applications lazy-load without runtime errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [id, selector] of [
    ['notes', '.notes-app'],
    ['photos', '.photos-app'],
    ['calendar', '.calendar-app'],
    ['safari', '.safari-app'],
    ['music', '.music-app'],
    ['about', '.about-app'],
  ]) {
    if (!id || !selector) throw new Error('Invalid application test fixture')
    await page.goto(`./app/${id}`)
    await expect(page.locator(selector)).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('bundled typography and modern shell retain outline-free dock access', async ({
  page,
}, testInfo) => {
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  const gridButton = finder.getByRole('button', { name: 'Grid view', exact: true })
  const dock = page.getByRole('navigation', { name: 'Application dock' })
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Missing viewport')
  await expect(page.locator('body')).toHaveCSS('font-family', /Space Grotesk Variable/)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const client = await page.context().newCDPSession(page)
  await client.send('DOM.enable')
  await client.send('CSS.enable')
  const { root } = await client.send('DOM.getDocument')
  const { nodeId } = await client.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '.finder-toolbar h2',
  })
  const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId })
  expect(fonts.some((font) => font.isCustomFont && font.familyName.includes('Space Grotesk'))).toBe(
    true,
  )
  await client.detach()
  await expect(page.locator('.workspace-brand')).toBeVisible()
  await expect(page.locator('.window-title')).toHaveCSS('position', 'static')
  await expect(page.locator('.traffic').first()).toHaveCSS('border-radius', '4px')
  await expect(page.getByRole('navigation', { name: 'Workspace shortcuts' })).toHaveCount(0)
  if (viewport.width <= 700) {
    await expect
      .poll(async () => {
        const clock = await page.getByLabel('Desktop clock').boundingBox()
        const window = await finder.boundingBox()
        return clock !== null && window !== null && clock.y + clock.height <= window.y
      })
      .toBe(true)
  }
  await expect(finder).toHaveCSS('outline-style', 'none')
  await gridButton.click()
  await expect(gridButton).toHaveCSS('outline-style', 'none')
  await expect
    .poll(async () => (await dock.boundingBox())?.y ?? 0)
    .toBeGreaterThanOrEqual(viewport.height)
  await revealDock(page)
  await expect(dock).toHaveCSS('background-color', 'rgba(32, 43, 36, 0.96)')
  await page.mouse.move(20, 40)
  await expect
    .poll(async () => (await dock.boundingBox())?.y ?? 0)
    .toBeGreaterThanOrEqual(viewport.height)
  await page.getByRole('button', { name: 'Open Finder', exact: true }).focus()
  await expect
    .poll(async () => {
      const bounds = await dock.boundingBox()
      return bounds !== null && bounds.y + bounds.height <= viewport.height
    })
    .toBe(true)
  await page.screenshot({
    path: testInfo.outputPath('modern-workspace.png'),
    animations: 'disabled',
  })
})

test('PratapSetu branding, developer files, and taskbar icons are available', async ({ page }) => {
  await expect(page).toHaveTitle('PratapSetu — Your Developer Workspace')
  await expect(
    page.getByRole('button', { name: 'PratapSetu workspace menu', exact: true }),
  ).toBeVisible()
  await expect(page.locator('.workspace-brand')).toContainText('PratapSetu')
  await expect(page.getByRole('navigation', { name: 'Workspace shortcuts' })).toHaveCount(0)
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  await expect(
    finder.getByRole('button', { name: 'Web security.txt 4 KB', exact: true }),
  ).toBeVisible()
  await finder
    .getByRole('button', { name: 'TypeScript essentials.txt 2 KB', exact: true })
    .dblclick()
  await expect(page.getByRole('textbox', { name: 'Note content' })).toHaveValue(
    /MODEL VALID STATES/,
  )
  const dock = page.getByRole('navigation', { name: 'Application dock' })
  await expect(dock.locator('.launchpad svg')).toHaveAttribute('class', /panels-top-left/)
  await expect(dock.locator('.app-finder svg')).toHaveAttribute('class', /folder-kanban/)
  await expect(dock.locator('.app-music svg')).toHaveAttribute('class', /disc-3/)
})

test('existing storage receives developer notes while preserving user content and preferences', async ({
  page,
}) => {
  await page.evaluate(() => {
    localStorage.removeItem('pratapsetu-files-v2')
    localStorage.removeItem('pratapsetu-preferences-v2')
    const note = {
      id: 'ideas',
      name: 'Ideas & thoughts.txt',
      parentId: 'documents',
      modified: '2026-11-28T10:00:00Z',
      color: 'yellow',
      kind: 'file',
      format: 'text',
      size: '2 KB',
      content: 'Things worth making',
    }
    const custom = {
      ...note,
      id: 'team-note',
      name: 'Team decisions.txt',
      content: 'Keep our release checklist',
      modified: '2026-12-01T10:00:00Z',
    }
    localStorage.setItem(
      'previous-files-v1',
      JSON.stringify({ version: 0, state: { nodes: [note, custom] } }),
    )
    localStorage.setItem(
      'previous-preferences-v1',
      JSON.stringify({
        version: 1,
        state: {
          appearance: 'dark',
          wallpaper: 'previous-landscape',
          volume: 42,
          autoHideDock: false,
        },
      }),
    )
  })
  await page.reload()
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.locator('.wallpaper')).toHaveCSS('background-image', /meadow\.avif/)
  await expect(page.locator('.dock-zone')).not.toHaveClass(/dock-autohide/)
  await expect(
    finder.getByRole('button', { name: 'TypeScript essentials.txt 2 KB', exact: true }),
  ).toBeVisible()
  await finder.getByRole('button', { name: 'Team decisions.txt 2 KB', exact: true }).dblclick()
  await expect(page.getByRole('textbox', { name: 'Note content' })).toHaveValue(
    'Keep our release checklist',
  )
  const persistedVolume = await page.evaluate(async (): Promise<unknown> => {
    const raw = await new Promise<unknown>((resolve, reject) => {
      const request = indexedDB.open('pratapsetu-workspace')
      request.onerror = () => reject(new Error('Cannot open workspace storage'))
      request.onsuccess = () => {
        const database = request.result
        const read = database
          .transaction('records')
          .objectStore('records')
          .get('pratapsetu-preferences-v2')
        read.onsuccess = () => {
          const result: unknown = read.result
          database.close()
          resolve(result)
        }
        read.onerror = () => {
          database.close()
          reject(new Error('Cannot read migrated preferences'))
        }
      }
    })
    const value: unknown = typeof raw === 'string' ? JSON.parse(raw) : null
    return typeof value === 'object' &&
      value !== null &&
      'state' in value &&
      typeof value.state === 'object' &&
      value.state !== null &&
      'volume' in value.state
      ? value.state.volume
      : null
  })
  expect(persistedVolume).toBe(42)
})

test('Notes switches text files in one window and retains saved edits', async ({ page }) => {
  await openDockApp(page, 'Open Notes')
  const notes = page.getByRole('dialog', { name: 'Notes', exact: true })
  const editor = notes.getByRole('textbox', { name: 'Note content' })
  await editor.fill('My saved implementation notes')
  await openDockApp(page, 'Open Finder')
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  await finder.getByRole('button', { name: 'Web security.txt 4 KB', exact: true }).dblclick()
  await expect(notes).toHaveCount(1)
  await expect(editor).toHaveValue(/Web security essentials/)
  await notes.getByRole('button', { name: /TypeScript essentials.txt/ }).click()
  await expect(editor).toHaveValue('My saved implementation notes')
  await notes.getByRole('button', { name: 'Minimize Notes', exact: true }).click()
  await finder.getByRole('button', { name: 'HTTP & API design.txt 4 KB', exact: true }).dblclick()
  await expect(notes).toHaveCount(1)
  await expect(notes).toBeVisible()
  await expect(editor).toHaveValue(/HTTP and API design/)
  await openDockApp(page, 'Open Notes')
  await expect(notes).toHaveCount(1)
  await expect(editor).toHaveValue(/HTTP and API design/)
})

test('applications resize from edges and corners with keyboard and minimum-size limits', async ({
  page,
}) => {
  const finder = page.getByRole('dialog', { name: 'Finder', exact: true })
  const corner = finder.getByRole('separator', { name: 'Resize Finder', exact: true })
  await expect(finder.getByRole('separator')).toHaveCount(8)
  await corner.focus()
  for (let count = 0; count < 3; count += 1) {
    await corner.press('Shift+ArrowLeft')
    await corner.press('Shift+ArrowUp')
  }
  const original = await finder.boundingBox()
  if (!original) throw new Error('Missing window bounds')
  const drag = async (direction: string, dx: number, dy: number): Promise<void> => {
    const handle = await finder.locator(`[data-direction="${direction}"]`).boundingBox()
    if (!handle) throw new Error('Missing resize handle')
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
    await page.mouse.down()
    await page.mouse.move(handle.x + handle.width / 2 + dx, handle.y + handle.height / 2 + dy, {
      steps: 6,
    })
    await page.mouse.up()
  }
  await drag('e', 12, 0)
  await expect(finder).toHaveCSS('width', `${original.width + 12}px`)
  await drag('n', 0, -12)
  await expect(finder).toHaveCSS('top', `${original.y - 12}px`)
  await expect(finder).toHaveCSS('height', `${original.height + 12}px`)
  await drag('nw', -8, -8)
  await expect(finder).toHaveCSS('left', `${original.x - 8}px`)
  await expect(finder).toHaveCSS('width', `${original.width + 20}px`)
  await corner.focus()
  for (let count = 0; count < 25; count += 1) {
    await corner.press('Shift+ArrowLeft')
    await corner.press('Shift+ArrowUp')
  }
  await expect(finder).toHaveCSS('width', '340px')
  await expect(finder).toHaveCSS('height', '260px')
  await finder.getByRole('button', { name: 'Maximize Finder', exact: true }).click()
  await expect(finder.getByRole('separator')).toHaveCount(0)
  await finder.getByRole('button', { name: 'Maximize Finder', exact: true }).click()
  await expect(finder.getByRole('separator')).toHaveCount(8)
  await openDockApp(page, 'Open Notes')
  await expect(
    page.getByRole('dialog', { name: 'Notes', exact: true }).getByRole('separator'),
  ).toHaveCount(8)
})

test('taskbar has colorful icons, spring hover and launch motion with reduced-motion support', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await revealDock(page)
  const dock = page.getByRole('navigation', { name: 'Application dock' })
  const notes = dock.getByRole('button', { name: 'Open Notes', exact: true })
  await expect(dock.locator('.app-notes')).toHaveCSS('background-color', 'rgb(231, 207, 136)')
  await expect(dock.locator('.app-finder')).toHaveCSS('background-color', 'rgb(91, 140, 189)')
  const bounds = await notes.boundingBox()
  if (!bounds) throw new Error('Missing taskbar icon')
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await expect
    .poll(() =>
      notes.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).a),
    )
    .toBeGreaterThan(1.05)
  const [offsets] = await Promise.all([
    notes.locator('.dock-icon-motion').evaluate(async (element) => {
      const positions: number[] = []
      for (let frame = 0; frame < 75; frame += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        positions.push(new DOMMatrixReadOnly(getComputedStyle(element).transform).m42)
      }
      return positions
    }),
    notes.click(),
  ])
  expect(Math.min(...offsets)).toBeLessThan(-2)
  await expect(notes).toHaveAttribute('data-active', 'true')
  await expect(notes).toHaveAttribute('data-running', 'true')
  await expect(notes.locator('.dock-icon-motion')).toHaveCSS('transform', 'none')
  await page.screenshot({ path: testInfo.outputPath('taskbar.png'), animations: 'disabled' })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(20, 40)
  await revealDock(page)
  await notes.hover()
  await expect(notes).toHaveCSS('transform', 'none')
  await notes.click()
  await expect(notes.locator('.dock-icon-motion')).toHaveCSS('transform', 'none')
})
