import { expect, it } from 'vitest'
import { createServer } from 'vite'

it('transforms PWA initialization in development without a virtual-module plugin', async () => {
  const server = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.cache/pwa-import-regression',
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  })
  try {
    const result = await server.transformRequest('/src/pwa/install.ts')
    expect(result?.code).toContain('workbox-window')
    expect(result?.code).not.toContain('virtual:pwa-register')
    expect(result?.code).toContain('import.meta.env.PROD')
  } finally {
    await server.close()
  }
}, 15000)
