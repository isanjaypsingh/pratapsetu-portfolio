const path = require('node:path')

const MAX_FILE_BYTES = 10 * 1024 * 1024
function trustedURL(value) {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'pratapsetu:' &&
      url.hostname === 'app' &&
      !url.username &&
      !url.password &&
      !url.port
    )
  } catch {
    return false
  }
}
function safeAssetPath(root, pathname) {
  const resolvedRoot = path.resolve(root)
  const candidate = path.resolve(resolvedRoot, `.${decodeURIComponent(pathname)}`)
  if (candidate !== resolvedRoot && !candidate.startsWith(resolvedRoot + path.sep))
    throw new Error('Asset path denied')
  return candidate
}
function textContent(value) {
  if (
    typeof value !== 'string' ||
    Buffer.byteLength(value, 'utf8') > MAX_FILE_BYTES ||
    value.includes('\0')
  )
    throw new Error('Only UTF-8 text up to 10 MB is allowed')
  return value
}
function suggestedName(value) {
  if (typeof value !== 'string' || !value || value.length > 240)
    throw new Error('Invalid file name')
  return path.basename(value).replace(/[\\/\0]/g, '_')
}
module.exports = { MAX_FILE_BYTES, trustedURL, safeAssetPath, textContent, suggestedName }
