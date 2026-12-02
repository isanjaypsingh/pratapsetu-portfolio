import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Compass, Globe, LockKeyhole, Search } from 'lucide-react'

const favorites = [
  { name: 'MDN', url: 'https://developer.mozilla.org', letter: 'M', color: '#335e50' },
  { name: 'GitHub', url: 'https://github.com', letter: 'G', color: '#7658ba' },
  { name: 'Wikipedia', url: 'https://wikipedia.org', letter: 'W', color: '#627581' },
  { name: 'Are.na', url: 'https://are.na', letter: 'a', color: '#b48f63' },
]
export default function Safari() {
  const [address, setAddress] = useState('')
  const browse = (event: FormEvent): void => {
    event.preventDefault()
    const value = address.trim()
    if (!value) return
    const url =
      value.includes('.') && !value.includes(' ')
        ? value.startsWith('http')
          ? value
          : `https://${value}`
        : `https://www.google.com/search?q=${encodeURIComponent(value)}`
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:')
        window.open(parsed.href, '_blank', 'noopener,noreferrer')
    } catch {
      setAddress('')
    }
  }
  return (
    <div className="safari-app">
      <form className="safari-toolbar" onSubmit={browse}>
        <Compass size={18} />
        <label>
          <LockKeyhole size={12} />
          <input
            aria-label="Search or enter website"
            placeholder="Search or enter website name"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
          <button type="submit" aria-label="Go to website">
            <ArrowUpRight size={15} />
          </button>
        </label>
      </form>
      <div className="safari-start">
        <span className="safari-eyebrow">
          <Globe size={14} />
          THE WORLD IS OPEN
        </span>
        <h2>
          Follow your
          <br />
          curiosity.
        </h2>
        <form className="safari-search" onSubmit={browse}>
          <Search size={18} />
          <input
            aria-label="Search the web"
            placeholder="Where to next?"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
          <button aria-label="Search" type="submit">
            <ArrowUpRight size={20} />
          </button>
        </form>
        <h3>Favorites</h3>
        <div className="safari-favorites">
          {favorites.map((entry) => (
            <a key={entry.name} href={entry.url} target="_blank" rel="noreferrer">
              <span style={{ background: entry.color }}>{entry.letter}</span>
              {entry.name}
              <ArrowUpRight size={11} />
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}
