import { Slider } from '@/components/ui/slider'
import { Play, Pause, Volume2, VolumeX, Volume1, RotateCcw, X, SkipBack, SkipForward } from 'lucide-react'
import { useT } from '@/lib/i18n'

function fmt(s) {
  if (!s || !isFinite(s)) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60).toString().padStart(2, '0')
  return `${m}:${sec}`
}

const btnBase = 'flex items-center justify-center rounded-full border cursor-pointer transition-all duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] focus-visible:outline-offset-2 backdrop-blur-[8px]'
const btnSm   = `${btnBase} size-11 bg-white/[0.10] border-white/[0.22] text-white hover:bg-[rgb(var(--color-primary-rgb)/0.18)] hover:border-[rgb(var(--color-primary-rgb)/0.45)] hover:text-[var(--color-primary)] hover:shadow-[0_0_14px_rgb(var(--color-primary-rgb)/0.20)]`
const btnLg   = `${btnBase} w-[62px] h-[62px] bg-white/[0.16] border-white/[0.38] text-white hover:bg-[rgb(var(--color-primary-rgb)/0.22)] hover:border-[rgb(var(--color-primary-rgb)/0.65)] hover:shadow-[0_0_28px_rgb(var(--color-primary-rgb)/0.28)] hover:text-[var(--color-primary)]`

export default function PlayerControls({
  isPlaying, autoRotate, videoName, currentTime, duration,
  volume, onPlayPause, onToggleAutoRotate, onStop, onVolumeChange, onSeek, visible,
  onToggleQueue, hasQueue, showQueue,
}) {
  const { t } = useT()
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div
      className={`player-ui ${visible ? 'player-ui--visible' : ''}`}
      {...(!visible ? { inert: '' } : {})}
    >

      <div className="player-top">
        <span className="player-top__name">{videoName ?? ''}</span>
        <button
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-white/60 bg-white/[0.08] border border-white/[0.16] rounded-full cursor-pointer transition-all hover:bg-[rgba(192,57,43,0.18)] hover:border-[rgba(192,57,43,0.45)] hover:text-[#e05555]"
          onClick={onStop}
          aria-label={t('player_close')}
        >
          <X size={13} /> {t('player_close')}
        </button>
      </div>

      <div className="player-bottom">
        <div className="player-seek">
          <Slider
            min={0} max={100} step={0.1}
            value={[progress]}
            onValueChange={([v]) => onSeek?.(v / 100 * duration)}
            disabled={duration === 0}
            aria-label="Progreso del vídeo"
          />
        </div>

        <div className="player-bottom__row">
          <div className="player-bottom__left">

            {/* Skip back */}
            <button
              type="button"
              className={btnSm}
              onClick={() => onSeek?.(Math.max(0, currentTime - 10))}
              aria-label={t('player_skip_back')}
            >
              <span className="flex flex-col items-center gap-px leading-none">
                <SkipBack className="size-4" />
                <span className="text-[9px] font-bold tracking-[0.06em]" style={{ color: 'rgb(var(--color-primary-rgb)/0.90)' }}>10</span>
              </span>
            </button>

            {/* Play / Pause */}
            <button
              type="button"
              className={btnLg}
              onClick={onPlayPause}
              aria-label={isPlaying ? t('player_pause') : t('player_play')}
            >
              {isPlaying ? <Pause className="size-6" /> : <Play className="size-6" />}
            </button>

            {/* Skip forward */}
            <button
              type="button"
              className={btnSm}
              onClick={() => onSeek?.(Math.min(duration, currentTime + 10))}
              aria-label={t('player_skip_fwd')}
            >
              <span className="flex flex-col items-center gap-px leading-none">
                <SkipForward className="size-4" />
                <span className="text-[9px] font-bold tracking-[0.06em]" style={{ color: 'rgb(var(--color-primary-rgb)/0.90)' }}>10</span>
              </span>
            </button>

            {duration > 0 && (
              <span className="player-time">{fmt(currentTime)} / {fmt(duration)}</span>
            )}
          </div>

          <div className="player-bottom__right">
            {hasQueue && (
              <button
                type="button"
                className={`${btnSm} ${showQueue ? 'bg-[rgb(var(--color-primary-rgb)/0.22)] border-[rgb(var(--color-primary-rgb)/0.55)] text-[var(--color-primary)]' : ''}`}
                onClick={onToggleQueue}
                aria-label={t('player_queue')}
                title={t('player_queue')}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
                  <line x1="3" y1="4" x2="21" y2="4"/>
                  <line x1="3" y1="10" x2="13" y2="10"/>
                  <line x1="3" y1="15" x2="13" y2="15"/>
                  <line x1="3" y1="20" x2="13" y2="20"/>
                  <polygon points="16,8 16,21 23,14.5" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
            <div className="player-volume">
              <button
                type="button"
                className={btnSm}
                onClick={() => onVolumeChange(volume === 0 ? 1 : 0)}
                aria-label={volume === 0 ? t('player_unmute') : t('player_mute')}
              >
                <VolumeIcon className="size-4" />
              </button>
              <div className="volume-slider">
                <Slider
                  className="w-28"
                  min={0} max={1} step={0.02}
                  value={[volume]}
                  onValueChange={([v]) => onVolumeChange(v)}
                  aria-label="Volumen"
                />
              </div>
            </div>

          </div>
        </div>
      </div>

    </div>
  )
}
