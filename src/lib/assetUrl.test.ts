import { afterEach, describe, expect, it, vi } from 'vitest'
import { assetUrl } from './assetUrl'

afterEach(() => vi.unstubAllEnvs())

describe('deployment-aware public asset URLs', () => {
  it('prefixes legacy root-relative paths for GitHub Pages', () => {
    vi.stubEnv('BASE_URL', '/pratapsetu-portfolio/')
    expect(assetUrl('/wallpapers/mountains.avif')).toBe(
      '/pratapsetu-portfolio/wallpapers/mountains.avif',
    )
    expect(assetUrl('/pwa-192.png')).toBe('/pratapsetu-portfolio/pwa-192.png')
  })
  it('avoids double prefixes and normalizes a missing base slash', () => {
    vi.stubEnv('BASE_URL', '/pratapsetu-portfolio')
    const resolved = assetUrl('/wallpapers/meadow.avif')
    expect(assetUrl(resolved)).toBe(resolved)
    expect(assetUrl('/pratapsetu-portfolio-other/image.png')).toBe(
      '/pratapsetu-portfolio/pratapsetu-portfolio-other/image.png',
    )
  })
  it('preserves external, embedded, object and relative URLs', () => {
    vi.stubEnv('BASE_URL', '/pratapsetu-portfolio/')
    for (const path of [
      'https://example.com/image.png',
      'http://example.com/image.png',
      '//cdn.example.com/image.png',
      'data:image/png;base64,abc',
      'blob:https://example.com/id',
      'assets/image.png',
      '',
    ])
      expect(assetUrl(path)).toBe(path)
  })
  it('keeps root deployments working', () => {
    vi.stubEnv('BASE_URL', '/')
    expect(assetUrl('/wallpapers/meadow.avif')).toBe('/wallpapers/meadow.avif')
  })
})
