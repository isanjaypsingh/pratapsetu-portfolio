export function assetUrl(path: string): string {
  if (!path.startsWith('/') || /^(?:https?:|data:|blob:|\/\/)/i.test(path)) return path
  const base = `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/`
  if (path === base.slice(0, -1) || path.startsWith(base)) return path
  return `${base}${path.replace(/^\/+/, '')}`
}
