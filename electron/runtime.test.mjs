import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { _electron } from '@playwright/test'

test(
  'sandboxed wrapper enforces consent and token-scoped file operations',
  { timeout: 45000 },
  async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'pratapsetu-native-'))
    const source = path.join(directory, 'fixture.ts')
    const destination = path.join(directory, 'saved.ts')
    await writeFile(source, 'export const value = 1\n')
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([key, value]) => key !== 'ELECTRON_RUN_AS_NODE' && typeof value === 'string',
      ),
    )
    const app = await _electron.launch({
      args: ['electron/main.cjs', `--user-data-dir=${path.join(directory, 'profile')}`],
      env,
      timeout: 30000,
    })
    try {
      const page = await app.firstWindow()
      await page.getByRole('heading', { name: 'Documents', exact: true }).waitFor()
      assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
      assert.equal(await page.evaluate(() => window.pratapsetuNative.platform), 'electron')
      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false })
      })
      assert.equal(await page.evaluate(() => window.pratapsetuNative.requestSystemAccess()), null)
      await app.evaluate(({ dialog }, source) => {
        dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false })
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [source] })
      }, source)
      const info = await page.evaluate(() => window.pratapsetuNative.requestSystemAccess())
      assert.ok(info.totalMemory > 0)
      assert.ok(info.cpuCount > 0)
      const selected = await page.evaluate(() => window.pratapsetuNative.openFiles())
      assert.equal(selected.length, 1)
      assert.equal(selected[0].name, 'fixture.ts')
      assert.equal('path' in selected[0], false)
      await assert.rejects(
        page.evaluate(() => window.pratapsetuNative.saveFile('unapproved-token', 'unsafe')),
        /Select this file again/,
      )
      await page.evaluate(
        ({ token }) => window.pratapsetuNative.saveFile(token, 'export const value = 2\n'),
        selected[0],
      )
      assert.equal(await readFile(source, 'utf8'), 'export const value = 2\n')
      await writeFile(source, 'External change on disk\n')
      await assert.rejects(
        page.evaluate(
          ({ token }) => window.pratapsetuNative.saveFile(token, 'overwrite'),
          selected[0],
        ),
        /changed on disk/,
      )
      await app.evaluate(({ dialog }, destination) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: destination })
      }, destination)
      assert.equal(
        await page.evaluate(() =>
          window.pratapsetuNative.saveAs('saved.ts', 'User-approved export\n'),
        ),
        true,
      )
      assert.equal(await readFile(destination, 'utf8'), 'User-approved export\n')
    } finally {
      await app.close()
      await rm(directory, { recursive: true, force: true })
    }
  },
)
