import { useState } from 'react'
import NavPanel from './NavPanel'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cdnUrl } from '@/lib/utils'
import { useT } from '@/lib/i18n'

const PAGE_SIZE = 6
const EMPTY_CATEGORIES = []
const EMPTY_FAVORITES = {}

export default function CategoryGrid({ categories = EMPTY_CATEGORIES, onSelect, favorites = EMPTY_FAVORITES, onToggleFavorite, onDownloaded, onLogout, onPlaylists, onSwitchSubuser, currentSubuser }) {
  const { t } = useT()
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(categories.length / PAGE_SIZE)
  const visible = categories.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  if (categories.length === 0) {
    return (
      <NavPanel canGoBack={false} onDownloaded={onDownloaded} onPlaylists={onPlaylists} onLogout={onLogout} onSwitchSubuser={onSwitchSubuser} currentSubuser={currentSubuser} footer={<div style={{ height: 52 }} />}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 16, minHeight: 300 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', border: '3px solid rgb(var(--color-primary-rgb)/0.15)', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
          <span style={{ color: 'var(--color-dim)', fontSize: 'var(--font-size-lg)' }}>{t('vg_loading')}</span>
        </div>
      </NavPanel>
    )
  }

  return (
    <NavPanel
      canGoBack={false}
      onDownloaded={onDownloaded}
      onPlaylists={onPlaylists}
      onLogout={onLogout}
      onSwitchSubuser={onSwitchSubuser}
      currentSubuser={currentSubuser}
      footer={<div style={{ height: 52 }} />}
    >
      <Button
        variant="ghost"
        className={`nav-arrow ${page === 0 ? 'nav-arrow--hidden' : ''}`}
        onClick={() => setPage(p => Math.max(0, p - 1))}
        aria-label="Anterior"
      >‹</Button>

      <div className="nav-panel__grid-wrap">
        <div className="nav-grid">
          {visible.map(cat => (
            <Card
              key={cat.id}
              className="nav-card border-0 rounded-none bg-transparent cursor-pointer relative overflow-hidden p-0"
              onClick={() => onSelect(cat)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && onSelect(cat)}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[#152030] to-[#0c1520]" />
              {cat.thumbnail && (
                <img src={cdnUrl(cat.thumbnail)} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" onError={e => { e.target.style.display = 'none' }} />
              )}
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
              {cat.video_count > 0 && (
                <span className="absolute top-2.5 left-2.5 z-10 flex items-center justify-center min-w-[36px] h-7 px-3 rounded-lg bg-[rgba(6,10,18,0.72)] border border-[rgb(var(--color-primary-rgb)/0.45)] text-[var(--color-primary)] text-[13px] font-black backdrop-blur-[6px] shadow-[0_0_10px_rgb(var(--color-primary-rgb)/0.25)]">
                  {cat.video_count}
                </span>
              )}
              <div className="nav-card-hover-overlay absolute inset-0 z-[5]" />
              <div className="relative z-10 flex items-end justify-center w-full h-full pb-3 pt-6 px-2">
                <span className="text-[15px] font-bold text-center leading-snug text-white drop-shadow-lg tracking-wide">
                  {cat.name}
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
