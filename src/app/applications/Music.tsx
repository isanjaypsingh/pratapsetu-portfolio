import { useEffect, useRef, useState } from 'react'
import { Headphones, Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { IconButton } from '../../shared/ui'
import { useSettingsStore } from '../../store/settings'
import { assetUrl } from '../../lib/assetUrl'

const tracks = [
  {
    name: 'A quieter morning',
    artist: 'PratapSetu Sessions',
    frequency: 174,
    image: assetUrl('/wallpapers/meadow.avif'),
  },
  {
    name: 'Along the coast',
    artist: 'PratapSetu Sessions',
    frequency: 220,
    image: assetUrl('/wallpapers/coast.avif'),
  },
  {
    name: 'Higher ground',
    artist: 'PratapSetu Sessions',
    frequency: 196,
    image: assetUrl('/wallpapers/mountains.avif'),
  },
]
export default function Music() {
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const volume = useSettingsStore((state) => state.volume)
  const audio = useRef<AudioContext | null>(null)
  const gain = useRef<GainNode | null>(null)
  const track = tracks[index] ?? tracks[0]
  useEffect(() => {
    if (!playing || !track) return
    const context = new AudioContext()
    audio.current = context
    const master = context.createGain()
    master.gain.value = 0
    master.gain.linearRampToValueAtTime(0.06, context.currentTime + 1.5)
    master.connect(context.destination)
    gain.current = master
    const oscillators = [1, 1.5, 2].map((ratio) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.value = track.frequency * ratio
      oscillator.connect(master)
      oscillator.start()
      return oscillator
    })
    return () => {
      oscillators.forEach((oscillator) => oscillator.stop())
      void context.close()
      audio.current = null
    }
  }, [playing, track])
  useEffect(() => {
    if (gain.current && audio.current)
      gain.current.gain.setTargetAtTime(volume * 0.0007, audio.current.currentTime, 0.2)
  }, [volume, playing])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [playing])
  const changeTrack = (direction: number): void => {
    setIndex((index + direction + tracks.length) % tracks.length)
    setElapsed(0)
  }
  return (
    <div className="music-app">
      <div className="music-heading">
        <Headphones size={17} />A LITTLE ROOM TO LISTEN
      </div>
      <div className="music-player">
        <img
          className="album-art"
          src={track ? assetUrl(track.image) : undefined}
          alt={track?.name}
        />
        <div className="music-detail">
          <p>PratapSetu SESSIONS · AMBIENT TONES</p>
          <h2>{track?.name}</h2>
          <span>{track?.artist}</span>
          <div className="music-progress">
            <span style={{ width: `${(elapsed % 180) / 1.8}%` }} />
          </div>
          <div className="music-time">
            <span>
              {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
            </span>
            <span>∞</span>
          </div>
          <div className="music-controls">
            <IconButton label="Previous track" onClick={() => changeTrack(-1)}>
              <SkipBack size={22} fill="currentColor" />
            </IconButton>
            <IconButton
              label={playing ? 'Pause' : 'Play'}
              className="play-button"
              onClick={() => setPlaying(!playing)}
            >
              {playing ? (
                <Pause size={25} fill="currentColor" />
              ) : (
                <Play size={25} fill="currentColor" />
              )}
            </IconButton>
            <IconButton label="Next track" onClick={() => changeTrack(1)}>
              <SkipForward size={22} fill="currentColor" />
            </IconButton>
          </div>
          <label className="music-volume">
            <Volume2 size={15} />
            <input
              aria-label="Music volume"
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(event) =>
                useSettingsStore.getState().update({ volume: Number(event.target.value) })
              }
            />
          </label>
        </div>
      </div>
      <div className="track-list">
        {tracks.map((entry, trackIndex) => (
          <button
            key={entry.name}
            className={index === trackIndex ? 'selected' : ''}
            onClick={() => {
              setIndex(trackIndex)
              setElapsed(0)
              setPlaying(true)
            }}
          >
            <span>0{trackIndex + 1}</span>
            <img src={assetUrl(entry.image)} alt="" />
            <b>{entry.name}</b>
            <span>{entry.artist}</span>
            <Play size={14} />
          </button>
        ))}
      </div>
    </div>
  )
}
