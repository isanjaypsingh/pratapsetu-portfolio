import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import policy from './policy.cjs'

test('native bridge origin policy rejects remote, spoofed, and credentialed URLs', () => {
  assert.equal(policy.trustedURL('pratapsetu://app/app/editor'), true)
  for (const url of [
    'https://app/',
    'pratapsetu://app.evil/',
    'pratapsetu://user@app/',
    'file:///etc/passwd',
    'broken',
  ])
    assert.equal(policy.trustedURL(url), false)
})
test('native assets cannot escape the built application directory', () => {
  const root = path.resolve('dist')
  assert.equal(policy.safeAssetPath(root, '/assets/main.js'), path.join(root, 'assets', 'main.js'))
  assert.throws(() => policy.safeAssetPath(root, '/%2e%2e/%2e%2e/etc/passwd'))
})
test('native writes require bounded text and sanitized suggestions', () => {
  assert.equal(policy.textContent('const safe = true'), 'const safe = true')
  assert.throws(() => policy.textContent(Buffer.from('binary')))
  assert.throws(() => policy.textContent('unsafe\0data'))
  assert.throws(() => policy.textContent('x'.repeat(policy.MAX_FILE_BYTES + 1)))
  assert.equal(policy.suggestedName('../../example.ts'), 'example.ts')
})
