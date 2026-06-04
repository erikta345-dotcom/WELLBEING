import { useState, useEffect, useRef, useMemo } from 'react'
import { useT } from '@/lib/i18n'
import PlaylistManager from './PlaylistManager'
import { removeVideoFromAllPlaylists, removeVideosFromAllPlaylists } from '@/lib/playlists'

const EMPTY_CATEGORIES = []
const EMPTY_PLAYLISTS  = []

export default function DownloadedList({ onPlay, categories = EMPTY_CATEGORIES, playlists = EMPTY_PLAYLISTS, onAddToPlaylist, onAddAllPicker, onPlaylistsChange, onPlayPlaylist, tab = 'videos', onTabChange }) {
  const { t } = useT()
  const [videos,       setVideos]       = useState([])
  const [loading,      setLoading]      = useState(true)
  const [deleting,     setDeleting]     = useState(null)
  const [confirmV,     setConfirmV]     = useState(null)
  const [confirmAll,   setConfirmAll]   = useState(false)
  const [deletingAll,  setDeletingAll]  = useState(false)
  const [progress,     setProgress]     = useState({})
  const [deleteToast,  setDeleteToast]  = useState(null)
  const deleteToastTimer = useRef(null)

  const categoryMap = useMemo(() => {
    const map = new Map()
    for (const cat of categories) {
      map.set(cat.id, cat)
      if (cat.children) {
        for (const child of cat.children) {
          map.set(child.id, child)
          if (child.children) {
            for (const gc of child.children) map.set(gc.id, gc)
          }
        }
      }
    }
    return map
  }, [categories])

  function refresh() {
    return window.oRoi.listAllDownloaded().then(list => setVideos(list))
  }

  useEffect(() => {
    refresh().then(() => setLoading(false))
  }, [])

  useEffect(() => {
    return window.oRoi.onDownloadProgress(({ videoId, progress: pct }) => {
      if (pct >= 100) {
        refresh()
        setProgress(prev => { const next = { ...prev }; delete next[String(videoId)]; return next })
      } else {
        setProgress(prev => ({ ...prev, [String(videoId)]: pct }))
      }
    })
  }, [])

  const completedVideos   = videos.filter(v => !v.downloading)
  const downloadingVideos = videos.filter(v => v.downloading)

  async function deleteAll() {
    setConfirmAll(false)
    setDeletingAll(true)
    const paths = completedVideos.map(v => v.path)
    await Promise.allSettled(paths.map(p => window.oRoi.deleteDownloaded(p)))
    onPlaylistsChange?.(prev => removeVideosFromAllPlaylists(prev, paths))
    await refresh()
    setDeletingAll(false)
  }

  async function confirmDelete() {
    const v = confirmV
    setConfirmV(null)
    setDeleting(v.path)
    try {
      const result = await window.oRoi.deleteDownloaded(v.path)
      if (result?.ok === false) throw new Error(result.error)
      setVideos(prev => prev.filter(x => x.path !== v.path))
      onPlaylistsChange?.(prev => removeVideoFromAllPlaylists(prev, v.path))
      clearTimeout(deleteToastTimer.current)
      setDeleteToast(t('dl_deleted_toast', { name: v.name }))
      deleteToastTimer.current = setTimeout(() => setDeleteToast(null), 2800)
    } catch (err) {
      console.error('[DownloadedList] delete failed:', err.message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <main className="nav-screen">
      <div style={{ display: 'flex', gap: 12, padding: '0 0 20px 0', alignSelf: 'stretch', justifyContent: 'center' }}>
        {[
          { key: 'videos',    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="26" height="26"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="16"/><polyline points="9.5 13.5 12 16 14.5 13.5"/></svg>, label: t('dl_title') },
          { key: 'playlists', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="26" height="26"><line x1="3" y1="4" x2="21" y2="4"/><line x1="3" y1="10" x2="13" y2="10"/><line x1="3" y1="15" x2="13" y2="15"/><line x1="3" y1="20" x2="13" y2="20"/><polygon points="16,8 16,21 23,14.5" strokeLinejoin="round"/></svg>, label: t('pl_title') },
        ].map(({ key, icon, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => onTabChange?.(key)}
            style={{
              width: 160, padding: '22px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
              background: tab === key ? 'rgb(var(--color-primary-rgb)/0.12)' : 'rgba(255,255,255,0.04)',
              border: `2px solid ${tab === key ? 'rgb(var(--color-primary-rgb)/0.5)' : 'rgba(255,255,255,0.10)'}`,
              borderRadius: 12, cursor: 'pointer', transition: 'all 0.15s',
              color: tab === key ? 'var(--color-primary)' : 'rgba(255,255,255,0.6)',
              fontWeight: tab === key ? 700 : 500, fontSize: 15, letterSpacing: '0.04em',
            }}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {tab === 'playlists' ? (
        <PlaylistManager
          playlists={playlists}
          onChange={onPlaylistsChange}
          onPlay={onPlayPlaylist}
          onClose={null}
        />
      ) : (
        <div className="dl-panel">

          <div className="dl-header">
            <div className="dl-header__left">
              <div className="dl-header__icon-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v13M6 11l6 6 6-6"/>
                  <path d="M3 19h18"/>
                </svg>
              </div>
              <div>
                <h1 className="dl-header__title">{t('dl_title')}</h1>
                {!loading && (
                  <p className="dl-header__count">
                    {t('dl_saved', { n: completedVideos.length, videos: completedVideos.length === 1 ? t('dl_video') : t('dl_videos') })}
                  </p>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {!loading && completedVideos.length > 0 && onAddAllPicker && (
                <button
                  type="button"
                  className="dl-delete-all-btn"
                  onClick={() => onAddAllPicker(completedVideos)}
                  style={{ background: 'rgb(var(--color-primary-rgb)/0.12)', borderColor: 'rgb(var(--color-primary-rgb)/0.35)', color: 'var(--color-primary)' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                    <line x1="3" y1="5" x2="17" y2="5"/>
                    <line x1="3" y1="10" x2="13" y2="10"/>
                    <line x1="3" y1="15" x2="11" y2="15"/>
                    <line x1="16" y1="13" x2="16" y2="19"/>
                    <line x1="13" y1="16" x2="19" y2="16"/>
                  </svg>
                  {t('dl_add_all')}
                </button>
              )}
              {!loading && completedVideos.length > 0 && (
                <button
                  type="button"
                  className="dl-delete-all-btn"
                  onClick={() => setConfirmAll(true)}
                  disabled={deletingAll}
                >
                  {deletingAll ? <span className="dl-delete-spinner" /> : t('dl_delete_all')}
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="dl-state">
              <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid rgb(var(--color-primary-rgb)/0.15)', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
              <p>{t('dl_loading')}</p>
            </div>
          ) : completedVideos.length === 0 && downloadingVideos.length === 0 ? (
            <div className="dl-state">
              <span style={{ fontSize: 48, opacity: 0.3 }}>📭</span>
              <p>{t('dl_empty')}</p>
            </div>
          ) : (
            <div className="dl-list">
              {downloadingVideos.map(v => {
                const pct = progress[v.downloadVideoId] ?? 0
                return (
                  <div key={v.path} className="dl-row dl-row--downloading">
                    <div className="dl-row__thumb" style={{ opacity: 0.4 }}>⬇</div>
                    <div className="dl-row__info" style={{ flex: 1, minWidth: 0 }}>
                      <span className="dl-row__name" style={{ opacity: 0.7 }}>{v.name}</span>
                      <div className="dl-row__progress-bar">
                        <div className="dl-row__progress-fill" style={{ width: `${pct >= 0 ? pct : 0}%` }} />
                      </div>
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--color-primary)', fontWeight: 700, flexShrink: 0 }}>
                      {pct >= 0 ? `${pct}%` : '…'}
                    </span>
                  </div>
                )
              })}
              {completedVideos.map((v, i) => {
                const cat = categoryMap.get(v.categoryId)
                return (
                  <div
                    key={v.path}
                    className="dl-row"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <div className="dl-row__thumb">▶</div>
                    <div className="dl-row__info">
                      <span className="dl-row__name">{v.name}</span>
                      <div className="dl-row__meta">
                        {cat && <span className="dl-row__cat">{cat.flag ?? cat.icon} {cat.name}</span>}
                        <span className="dl-row__size">{formatSize(v.size)}</span>
                      </div>
                    </div>
                    <div className="dl-row__actions">
                      <button type="button" className="dl-row__play" onClick={() => onPlay(v)}>
                        {t('dl_play')}
                      </button>
                      {onAddToPlaylist && (
                        <button
                          type="button"
                          className="dl-row__playlist-btn"
                          onClick={() => onAddToPlaylist(v)}
                          aria-label={t('modal_add_title')}
                          title={t('modal_add_title')}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="3" y1="5" x2="17" y2="5"/>
                            <line x1="3" y1="10" x2="13" y2="10"/>
                            <line x1="3" y1="15" x2="11" y2="15"/>
                            <line x1="16" y1="13" x2="16" y2="19"/>
                            <line x1="13" y1="16" x2="19" y2="16"/>
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        className="dl-row__delete"
                        onClick={() => setConfirmV(v)}
                        disabled={deleting === v.path}
                        aria-label={t('common_delete')}
                      >
                        {deleting === v.path ? (
                          <span className="dl-delete-spinner" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                            <path d="M10 11v6M14 11v6"/>
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

        </div>
      )}

      {deleteToast && (
        <div style={{ position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)', background: 'rgba(14,26,40,0.97)', border: '1px solid rgb(var(--color-primary-rgb)/0.4)', borderRadius: 12, padding: '12px 28px', color: '#fff', fontSize: 15, fontWeight: 600, zIndex: 50, pointerEvents: 'none', animation: 'fadeInUp 0.2s ease' }}>
          {deleteToast}
        </div>
      )}

      {confirmAll && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmAll(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmAll(false) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">{t('dl_confirm_delete_all_title')}</p>
            <p className="stop-dialog__sub">{t('dl_confirm_delete_all_sub', { n: completedVideos.length, videos: completedVideos.length === 1 ? t('dl_video') : t('dl_videos') })}</p>
            <div className="stop-dialog__actions">
              <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmAll(false)}>{t('common_cancel')}</button>
              <button type="button" className="stop-btn stop-btn--confirm" onClick={deleteAll}>{t('dl_delete_all')}</button>
            </div>
          </div>
        </div>
      )}

      {confirmV && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmV(null)} onKeyDown={e => { if (e.key === 'Escape') setConfirmV(null) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">{t('dl_confirm_delete_title')}</p>
            <p className="stop-dialog__sub">{confirmV.name}</p>
            <div className="stop-dialog__actions">
              <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmV(null)}>{t('common_cancel')}</button>
              <button type="button" className="stop-btn stop-btn--confirm" onClick={confirmDelete}>{t('common_delete')}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function formatSize(bytes) {
  const gb = bytes / 1024 / 1024 / 1024
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1024 / 1024).toFixed(0)} MB`
}
