import { useState } from 'react'
import { ArrowLeft, Heart, Images, Mountain } from 'lucide-react'
import { useFilesystemStore } from '../../store/filesystem'
import { IconButton } from '../../shared/ui'
import type { AppProps } from '../../types'
import { assetUrl } from '../../lib/assetUrl'

export default function Photos({ resourceId }: AppProps) {
  const nodes = useFilesystemStore((state) => state.nodes)
  const [selected, setSelected] = useState<string | null>(resourceId)
  const [favorites, setFavorites] = useState<readonly string[]>([])
  const [filter, setFilter] = useState(false)
  const photos = nodes.filter(
    (entry) =>
      entry.kind === 'file' &&
      entry.format === 'image' &&
      entry.parentId !== 'trash' &&
      (!filter || favorites.includes(entry.id)),
  )
  const photo = nodes.find((entry) => entry.id === selected)
  return (
    <div className="photos-app">
      <div className="photos-toolbar">
        {selected ? (
          <IconButton label="All photos" onClick={() => setSelected(null)}>
            <ArrowLeft size={17} />
          </IconButton>
        ) : (
          <Images size={18} />
        )}
        <h2>{photo?.name ?? 'Your little escapes.'}</h2>
        <span />{' '}
        <IconButton
          label="Favorite photos"
          aria-pressed={filter}
          onClick={() => setFilter(!filter)}
        >
          <Heart size={17} fill={filter ? 'currentColor' : 'none'} />
        </IconButton>
      </div>
      {selected && photo?.kind === 'file' ? (
        <div className="photo-detail">
          <img src={assetUrl(photo.content)} alt={photo.name} />
          <IconButton
            label="Favorite this photo"
            onClick={() =>
              setFavorites((state) =>
                state.includes(photo.id)
                  ? state.filter((id) => id !== photo.id)
                  : [...state, photo.id],
              )
            }
          >
            <Heart fill={favorites.includes(photo.id) ? 'currentColor' : 'none'} size={21} />
          </IconButton>
        </div>
      ) : (
        <>
          <div className="photos-heading">
            <p>LIBRARY</p>
            <h3>A change of scenery.</h3>
            <span>{photos.length} moments, a world of possibility.</span>
          </div>
          <div className="photo-grid">
            {photos.map(
              (entry) =>
                entry.kind === 'file' && (
                  <button key={entry.id} onClick={() => setSelected(entry.id)}>
                    <img src={assetUrl(entry.content)} alt={entry.name} />
                    <span>
                      <Mountain size={14} />
                      {entry.name.replace('.jpg', '')}
                    </span>
                  </button>
                ),
            )}
          </div>
        </>
      )}
    </div>
  )
}
