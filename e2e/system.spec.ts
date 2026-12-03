import { expect, test } from '@playwright/test'

test('real capability data drives battery, connectivity and Bluetooth device selection', async ({
  page,
}) => {
  await page.addInitScript(() => {
    class Battery extends EventTarget {
      level = 0.63
      charging = false
      chargingTime = Infinity
      dischargingTime = 7200
    }
    class Connection extends EventTarget {
      type = 'wifi'
      effectiveType = '4g'
      downlink = 42
      rtt = 12
      saveData = false
    }
    class Bluetooth extends EventTarget {
      available = true
      getAvailability = () => Promise.resolve(this.available)
      getDevices = () => Promise.resolve([{ id: 'existing', name: 'Development board' }])
      requestDevice = () => {
        document.documentElement.setAttribute('data-device-picker', 'requested')
        return Promise.resolve({ id: 'selected', name: 'Sensor board' })
      }
    }
    const battery = new Battery()
    const bluetooth = new Bluetooth()
    let online = true
    Object.defineProperty(navigator, 'getBattery', {
      configurable: true,
      value: () => Promise.resolve(battery),
    })
    Object.defineProperty(navigator, 'connection', { configurable: true, value: new Connection() })
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: bluetooth })
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 16 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
    window.addEventListener('test-battery-update', () => {
      battery.level = 0.18
      battery.charging = true
      battery.dispatchEvent(new Event('levelchange'))
    })
    window.addEventListener('test-network-offline', () => {
      online = false
      window.dispatchEvent(new Event('offline'))
    })
    window.addEventListener('test-bluetooth-unavailable', () => {
      bluetooth.available = false
      bluetooth.dispatchEvent(new Event('availabilitychanged'))
    })
  })
  await page.goto('./')
  await expect(page.locator('.menubar-battery')).toHaveAttribute(
    'aria-label',
    'Battery: 63% · On battery',
  )
  await expect(
    page.getByRole('button', { name: 'Network status: Wi-Fi connected', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Control Center', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Control Center', exact: true })
  await expect(panel.getByText('63% · On battery', { exact: true })).toBeVisible()
  await expect(panel.getByText('Development board', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Choose Bluetooth device', exact: true }).first().click()
  await expect(page.locator('html')).toHaveAttribute('data-device-picker', 'requested')
  await expect(panel.getByText('Sensor board', { exact: true })).toBeVisible()
  await page.evaluate(() => {
    window.dispatchEvent(new Event('test-battery-update'))
    window.dispatchEvent(new Event('test-network-offline'))
    window.dispatchEvent(new Event('test-bluetooth-unavailable'))
  })
  await expect(page.locator('.menubar-battery')).toHaveAttribute(
    'aria-label',
    'Battery: 18% · Charging',
  )
  await expect(
    page.getByRole('button', { name: 'Network status: Offline', exact: true }),
  ).toBeVisible()
  await expect(
    panel.locator('.device-details dd').filter({ hasText: 'Adapter unavailable' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Close Control Center', exact: true })
    .click({ position: { x: 8, y: 8 } })
  await page.goto('./app/settings')
  await page.getByRole('button', { name: 'General', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Device information' }).getByText('8', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Device information' }).getByText('~16 GB', { exact: true }),
  ).toBeVisible()
})

test('unsupported device APIs show honest unavailable states rather than simulated toggles', async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const property of ['getBattery', 'bluetooth', 'connection'])
      Object.defineProperty(navigator, property, { configurable: true, value: undefined })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  })
  await page.goto('./')
  await expect(page.locator('.menubar-battery')).toHaveAttribute(
    'aria-label',
    'Battery: Battery data unavailable',
  )
  await expect(
    page.getByRole('button', { name: 'Network status: Network available', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Control Center', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Control Center', exact: true })
  await expect(panel.getByText('Battery data unavailable', { exact: true })).toBeVisible()
  await expect(
    panel.getByRole('button', { name: 'Choose Bluetooth device', exact: true }),
  ).toBeDisabled()
  await expect(panel).not.toContainText('PratapSetu Network')
  await expect(panel.getByText('App volume', { exact: true })).toBeVisible()
  await expect(panel.getByText('Wallpaper brightness', { exact: true })).toBeVisible()
})

test('selected text uses the workspace context menu and clipboard edits persist', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./app/notes')
  const editor = page.getByRole('textbox', { name: 'Note content' })
  await editor.fill('PratapSetu developer notes')
  await page.evaluate(() => {
    document.addEventListener(
      'contextmenu',
      (event) =>
        document.documentElement.setAttribute(
          'data-native-menu-prevented',
          String(event.defaultPrevented),
        ),
      { capture: true },
    )
  })
  await editor.press('ControlOrMeta+a')
  await editor.click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Text actions', exact: true })
  await expect(menu).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-native-menu-prevented', 'true')
  await menu.getByRole('menuitem', { name: /^Copy/ }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('PratapSetu developer notes')
  await editor.press('ControlOrMeta+a')
  await editor.click({ button: 'right' })
  await menu.getByRole('menuitem', { name: /^Cut/ }).click()
  await expect(editor).toHaveValue('')
  await editor.click({ button: 'right' })
  await menu.getByRole('menuitem', { name: /^Paste/ }).click()
  await expect(editor).toHaveValue('PratapSetu developer notes')
  await editor.click({ button: 'right' })
  await menu.getByRole('menuitem', { name: /^Select All/ }).click()
  await expect
    .poll(() =>
      editor.evaluate((field) =>
        field instanceof HTMLTextAreaElement ? field.selectionEnd - field.selectionStart : 0,
      ),
    )
    .toBe('PratapSetu developer notes'.length)
  await editor.click({ button: 'right' })
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(editor).toBeFocused()
  await page.reload()
  await expect(editor).toHaveValue('PratapSetu developer notes')
})
