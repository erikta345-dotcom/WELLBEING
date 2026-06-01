import { useState } from 'react'
import NavPanel from './NavPanel'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cdnUrl } from '@/lib/utils'

const homeIconBtn = (onClick) => (
  <button
    type="button"
    className="flex items-center justify-center size-14 rounded-full bg-white/[0.06] border border-white/[0.12] text-white/70 cursor-pointer transition-all hover:bg-[rgb(var(--color-primary-rgb)/0.12)] hover:border-[rgb(var(--color-primary-rgb)/0.40)] hover:text-[var(--color-primary)] hover:shadow-[0_0_14px_rgb(var(--color-primary-rgb)/0.16)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
    onClick={onClick}
    aria-label="Inicio"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/>
      <path d="M9 21V12h6v9"/>
    </svg>
  </button>
)

const PAGE_SIZE = 6

export default function NavGrid({ items, onSelect, onHome, onBack, onDownloaded, onLogout, onPlaylists, onSwitchSubuser, currentSubuser }) {
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(items.length / PAGE_SIZE)
  const visible = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <NavPanel
      canGoBack
      onBack={onBack}
      onDownloaded={onDownloaded}
      onPlaylists={onPlaylists}
      onLogout={onLogout}
      onSwitchSubuser={onSwitchSubuser}
      currentSubuser={currentSubuser}
      footer={homeIconBtn(onHome)}
    >
      <Button
        variant="ghost"
        className={`nav-arrow ${page === 0 ? 'nav-arrow--hidden' : ''}`}
        onClick={() => setPage(p => Math.max(0, p - 1))}
        aria-label="Anterior"
      >‹</Button>

      <div className="nav-panel__grid-wrap">
        <div className="nav-grid">
          {visible.map(item => (
            <Card
              key={item.id}
              className="nav-card border-0 rounded-none bg-transparent cursor-pointer relative overflow-hidden p-0"
              onClick={() => onSelect(item)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && onSelect(item)}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[#152030] to-[#0c1520]" />
              {item.thumbnail && (
                <img
                  src={cdnUrl(item.thumbnail)}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={e => { e.target.style.display = 'none' }}
                />
              )}
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
              {item.video_count > 0 && (
                <span className="absolute top-2.5 left-2.5 z-10 flex items-center justify-center min-w-[36px] h-7 px-3 rounded-lg bg-[rgba(6,10,18,0.72)] border border-[rgb(var(--color-primary-rgb)/0.45)] text-[var(--color-primary)] text-[13px] font-black backdrop-blur-[6px] shadow-[0_0_10px_rgb(var(--color-primary-rgb)/0.25)]">
                  {item.video_count}
                </span>
              )}
              <div className="nav-card-hover-overlay absolute inset-0 z-[5]" />
              <div className="relative z-10 flex items-end justify-center w-full h-full pb-3 pt-6 px-2">
                <span className="text-[15px] font-bold text-center leading-snug text-white drop-shadow-lg tracking-wide">
                  {item.name}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Button
        variant="ghost"
        className={`nav-arrow ${page === totalPages - 1 ? 'nav-arrow--hidden' : ''}`}
        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
        aria-label="Siguiente"
      >›</Button>
    </NavPanel>
  )
}
