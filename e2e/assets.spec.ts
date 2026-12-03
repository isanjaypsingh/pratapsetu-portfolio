import { expect, test } from '@playwright/test'

test('all public image surfaces render under the deployment base, including persisted legacy paths', async ({
  page,
  baseURL,
}) => {
  if (!baseURL) throw new Error('Missing deployment base URL')
  const basePath = new URL(baseURL).pathname
  const failedAssets: string[] = []
  page.on('response', (response) => {
    if (response.status() >= 400 && /\/wallpapers\/|\/pwa-/.test(response.url()))
      failedAssets.push(response.url())
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
  await expect(page.locator('.wallpaper')).toHaveCSS(
    'background-image',
    new RegExp(`${basePath}wallpapers/meadow\\.avif`),
  )
  for (const relation of ['icon', 'apple-touch-icon', 'preload'])
    await expect(page.locator(`link[rel="${relation}"]`).first()).toHaveAttribute(
      'href',
      new RegExp(`^${basePath}`),
    )
  await page
    .getByRole('dialog', { name: 'Finder', exact: true })
    .getByRole('button', { name: 'More file actions', exact: true })
    .click()
  await page.getByRole('menuitem', { name: 'New Folder', exact: true }).click()
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('pratapsetu-workspace')
        request.onerror = () => reject(new Error('Cannot open workspace storage'))
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('records', 'readwrite')
          const store = transaction.objectStore('records')
          const read = store.get('pratapsetu-files-v2')
          read.onsuccess = () => {
            const raw: unknown = read.result
            const record: unknown = typeof raw === 'string' ? JSON.parse(raw) : null
            if (
              typeof record !== 'object' ||
              record === null ||
              !('state' in record) ||
              typeof record.state !== 'object' ||
              record.state === null ||
              !('nodes' in record.state) ||
              !Array.isArray(record.state.nodes)
            ) {
              transaction.abort()
              return
            }
            const paths: Readonly<Record<string, string>> = {
              coast: '/wallpapers/coast.avif',
              mountains: '/wallpapers/mountains.avif',
              landscape: '/wallpapers/meadow.avif',
            }
            const nodes: readonly unknown[] = record.state.nodes
            store.put(
              JSON.stringify({
                ...record,
                state: {
                  ...record.state,
                  nodes: nodes.map((node) =>
                    typeof node === 'object' &&
                    node !== null &&
                    'id' in node &&
                    typeof node.id === 'string' &&
                    paths[node.id]
                      ? { ...node, content: paths[node.id] }
                      : node,
                  ),
                },
              }),
              'pratapsetu-files-v2',
            )
          }
          transaction.oncomplete = () => {
            database.close()
            resolve()
          }
          transaction.onabort = () => {
            database.close()
            reject(new Error('Could not prepare legacy image fixture'))
          }
          transaction.onerror = () => reject(new Error('Legacy fixture write failed'))
        }
      }),
  )
  await page.reload()
  const checkImages = async (selector: string): Promise<void> => {
    await page.locator(selector).first().waitFor()
    const sources = await page.locator(selector).evaluateAll(async (elements) =>
      Promise.all(
        elements.map(async (element) => {
          if (!(element instanceof HTMLImageElement)) throw new Error('Expected image')
          await element.decode()
          if (element.naturalWidth === 0) throw new Error('Blank image')
          return element.getAttribute('src') ?? ''
        }),
      ),
    )
    expect(sources.length).toBeGreaterThan(0)
    for (const source of sources) expect(source).toMatch(new RegExp(`^${basePath}wallpapers/`))
  }
  await checkImages('.finder-app img')
  await page.goto('./app/photos')
  await checkImages('.photos-app img')
  await page.locator('.photo-grid button').first().click()
  await checkImages('.photo-detail img')
  await page.goto('./app/music')
  await checkImages('.music-app img')
  await page.goto('./app/settings')
  await expect(page.locator('.appearance-preview').first()).toHaveCSS(
    'background-image',
    new RegExp(`${basePath}wallpapers/meadow\\.avif`),
  )
  await page.getByRole('button', { name: 'Wallpapers', exact: true }).click()
  await checkImages('.wallpaper-options img')
  await expect(page.locator('.wallpaper-current')).toHaveCSS(
    'background-image',
    new RegExp(`${basePath}wallpapers/`),
  )
  const response = await page.request.get(`${baseURL}manifest.webmanifest`)
  expect(response.ok()).toBe(true)
  const manifest: unknown = await response.json()
  expect(manifest).toMatchObject({
    id: basePath,
    start_url: basePath,
    scope: basePath,
    icons: [{ src: `${basePath}pwa-192.png` }, { src: `${basePath}pwa-512.png` }],
  })
  for (const image of ['pwa-192.png', 'pwa-512.png'])
    expect((await page.request.get(`${baseURL}${image}`)).ok()).toBe(true)
  expect(failedAssets).toEqual([])
})
