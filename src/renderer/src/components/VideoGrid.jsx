import { useState, useEffect } from 'react'
import NavPanel from './NavPanel'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cdnUrl } from '@/lib/utils'
import { useT } from '@/lib/i18n'

const PAGE_SIZE = 9

function sanitizeName(name) {
  return (name ?? '').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_').trim().slice(0, 80) || 'video'
}

import { activeDownloads } from '@/lib/downloadState'

export default function VideoGrid({ categoryId, videos: videosProp, onPlay, onHome, onBack, onDownloaded, onLogout, onPlaylists, onSwitchSubuser, currentSubuser, onAddToPlaylist }) {
  const { t } = useT()
  const [fetchedVideos, setFetchedVideos] = useState([])
  const [page,          setPage]          = useState(0)
  const [navKey,        setNavKey]        = useState(`${categoryId}:${videosProp != null}`)

  const videos = videosProp ?? fetchedVideos
  const [loading,       setLoading]       = useState(!videosProp)

  const currentNavKey = `${categoryId}:${videosProp != null}`
  if (navKey !== currentNavKey) {
    setNavKey(currentNavKey)
    setPage(0)
  }
  const [downloadedMap, setDownloadedMap] = useState({})
  const [downloading,   setDownloading]   = useState(activeDownloads)
  const [toasts,        setToasts]        = useState([])

  const totalPages    = Math.ceil(videos.length / PAGE_SIZE)
  const visibleVideos = videos.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  useEffect(() => {
    window.oRoi.listAllDownloaded().then(list => {
      const map = {}
      for (const d of list) {
        if (!d.downloading) map[d.id] = d.path
      }
      setDownloadedMap(map)
      const inFlight = {}
      for (const d of list) {
        if (d.downloading && d.downloadVideoId != null) {
          inFlight[d.downloadVideoId] = { path: d.path, name: d.name, progress: 0 }
        }
      }
      setDl(prev => {
        const next = { ...prev }
        for (const [id, entry] of Object.entries(next)) {
          if (entry.path && !inFlight[id]) delete next[id]
        }
        return { ...next, ...inFlight }
      })
    })
  }, [])

  useEffect(() => {
    const cleanup = window.oRoi.onDownloadProgress(({ videoId, progress, bytesWritten, totalBytes, path }) => {
      if (progress >= 100 && path) {
        const key = path.split(/[\\/]/).pop()
        setDl(prev => { const next = { ...prev }; delete next[videoId]; return next })
        setDownloadedMap(prev => ({ ...prev, [key]: path }))
      } else {
        setDl(prev => ({ ...prev, [videoId]: { ...prev[videoId], progress, bytesWritten, totalBytes, path } }))
      }
    })
    return cleanup
  }, [])

  useEffect(() => {
    if (videosProp != null) {
      setLoading(false)
      return
    }
    setLoading(true)
    window.oRoi.apiGetVideos(categoryId).then(list => {
      setFetchedVideos(list ?? [])
      setLoading(false)
    }).catch(() => {
      setFetchedVideos([])
      setLoading(false)
    })
  }, [categoryId, videosProp])

  function setDl(updater) {
    setDownloading(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      Object.keys(activeDownloads).forEach(k => delete activeDownloads[k])
      Object.assign(activeDownloads, next)
      return next
    })
  }

  function showToast(name) {
    const id = Date.now()
    setToasts(prev => [...prev, { id, name }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }

  async function handleDownload(v) {
    const videoUrl = v.url ?? cdnUrl(v.video_path)
    if (!videoUrl) return
    setDl(prev => ({ ...prev, [v.id]: { progress: 0, bytesWritten: 0, totalBytes: 0, path: null, name: v.name, categoryId } }))
    let okResult = null
    try {
      const result = await window.oRoi.downloadVideo({
        url:       videoUrl,
        categoryId,
        videoId:   v.id,
        videoName: v.name,
      })
      if (result?.ok) okResult = result
      else if (!result?.cancelled) console.error('[VideoGrid] download failed:', result?.error)
    } catch (e) {
      console.error('[VideoGrid] download error:', e)
    } finally {
      // clear spinner and mark downloaded in same React batch
      setDl(prev => { const next = { ...prev }; delete next[v.id]; return next })
      if (okResult) {
        const key = `${sanitizeName(v.name)}.oroi`
        setDownloadedMap(prev => ({ ...prev, [key]: okResult.path }))
        showToast(v.name)
      }
    }
  }

  async function handleCancel(v) {
    await window.oRoi.cancelDownload(v.id)
    const key = `${sanitizeName(v.name)}.oroi`
    setDl(prev => { const next = { ...prev }; delete next[v.id]; return next })
    setDownloadedMap(prev => { const next = { ...prev }; delete next[key]; return next })
  }

  const homeBtn = (
    <button
      type="button"
      className="flex items-center justify-center size-14 rounded-full bg-white/[0.06] border border-white/[0.12] text-white/70 cursor-pointer transition-all hover:bg-[rgb(var(--color-primary-rgb)/0.12)] hover:border-[rgb(var(--color-primary-rgb)/0.40)] hover:text-[var(--color-primary)] hover:shadow-[0_0_14px_rgb(var(--color-primary-rgb)/0.16)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      onClick={onHome}
      aria-label="Inicio"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/>
        <path d="M9 21V12h6v9"/>
      </svg>
    </button>
  )

  if (loading) {
    return (
      <NavPanel canGoBack onBack={onBack} onDownloaded={onDownloaded} onPlaylists={onPlaylists} onLogout={onLogout} onSwitchSubuser={onSwitchSubuser} currentSubuser={currentSubuser} footer={homeBtn}>
        <div className="nav-panel__grid-wrap nav-panel__grid-wrap--scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
          <span style={{ color: 'var(--color-dim)', fontSize: 'var(--font-size-lg)' }}>{t('vg_loading')}</span>
        </div>
      </NavPanel>
    )
  }

  if (videos.length === 0) {
    return (
      <NavPanel canGoBack onBack={onBack} onDownloaded={onDownloaded} onPlaylists={onPlaylists} onLogout={onLogout} onSwitchSubuser={onSwitchSubuser} currentSubuser={currentSubuser} footer={homeBtn}>
        <div className="nav-panel__grid-wrap nav-panel__grid-wrap--scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
          <span style={{ color: 'var(--color-dim)', fontSize: 'var(--font-size-lg)' }}>{t('vg_empty')}</span>
        </div>
      </NavPanel>
    )
  }

  return (
    <NavPanel canGoBack onBack={onBack} onDownloaded={onDownloaded} onPlaylists={onPlaylists} onLogout={onLogout} onSwitchSubuser={onSwitchSubuser} currentSubuser={currentSubuser} footer={
      <>
        <Button variant="ghost" className={`nav-arrow ${page === 0 ? 'nav-arrow--hidden' : ''}`} onClick={() => setPage(p => Math.max(0, p - 1))} aria-label="Anterior">
          ‹
        </Button>
        {homeBtn}
        <Button variant="ghost" className={`nav-arrow ${page === totalPages - 1 ? 'nav-arrow--hidden' : ''}`} onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} aria-label="Siguiente">
          ›
        </Button>
      </>
    }>
      <div className="nav-panel__grid-wrap nav-panel__grid-wrap--scroll">
        <div className="nav-grid video-grid">
          {visibleVideos.map(v => {
            const filenameKey   = `${sanitizeName(v.name)}.oroi`
            const localPath     = downloadedMap[filenameKey]
            const isDownloaded  = Boolean(localPath)
            const dlState       = downloading[v.id]
            const isDownloading = dlState !== undefined
            const dlProgress    = dlState?.progress ?? 0

            return (
              <Card
                key={v.id}
                className={`nav-card group border-0 rounded-none bg-transparent ${isDownloaded && !isDownloading ? 'cursor-pointer' : 'cursor-default'} relative overflow-hidden p-0`}
                onClick={() => {
                  if (isDownloaded && !isDownloading) onPlay({ ...v, path: localPath })
                }}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key !== 'Enter') return
                  if (isDownloaded && !isDownloading) onPlay({ ...v, path: localPath })
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-[#0e1a28] to-[#060d16]" />
                {v.thumbnail && (
                  <img src={cdnUrl(v.thumbnail)} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" onError={e => { e.target.style.display = 'none' }} />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />

                <div className="video-card-play-indicator absolute inset-0 flex flex-col items-center justify-center z-[5] gap-2">
                  {isDownloading ? (
                    <>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid rgb(var(--color-primary-rgb)/0.25)', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>{dlProgress >= 0 ? `${dlProgress}%` : '…'}</span>
                      <button
                        type="button"
                        style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 4, padding: '2px 8px', cursor: 'pointer' }}
                        onClick={e => { e.stopPropagation(); handleCancel(v) }}
                      >
                        {t('vg_cancel')}
                      </button>
                    </>
                  ) : isDownloaded ? (
                    <div className="video-card-play-btn">▶</div>
                  ) : (v.video_path || v.url) ? (
                    <button type="button" className="video-card-play-btn" onClick={e => { e.stopPropagation(); handleDownload(v) }} aria-label="Descargar">
                      ⬇
                    </button>
                  ) : null}
                </div>

                {isDownloaded && !isDownloading && onAddToPlaylist && (
                  <button
                    type="button"
                    className="video-card-playlist-badge"
                    onClick={e => { e.stopPropagation(); onAddToPlaylist({ ...v, path: localPath }) }}
                    aria-label="Añadir a lista"
                    title="Añadir a lista"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                      <line x1="5" y1="7" x2="17" y2="7"/>
                      <line x1="5" y1="11" x2="13" y2="11"/>
                      <line x1="5" y1="15" x2="10" y2="15"/>
                      <line x1="16" y1="13" x2="16" y2="19"/>
                      <line x1="13" y1="16" x2="19" y2="16"/>
                    </svg>
                  </button>
                )}
                {v.duration && (
                  <span className="absolute bottom-3 right-3 z-10 text-[11px] font-bold text-white/90 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    {typeof v.duration === 'string' ? v.duration : formatDuration(v.duration)}
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 z-10 flex items-end px-4 pb-3 pt-8">
                  <span className="text-[15px] font-semibold leading-snug text-white drop-shadow-lg line-clamp-2 tracking-wide">
                    {v.name}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      </div>
      {toasts.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, zIndex: 50, pointerEvents: 'none' }}>
          {toasts.map(toast => (
            <div key={toast.id} style={{
              background: 'rgba(14,26,40,0.97)',
              border: '1px solid rgb(var(--color-primary-rgb)/0.5)',
              borderRadius: 16,
              padding: '20px 36px',
              color: '#fff',
              fontSize: 18,
              fontWeight: 600,
              boxShadow: '0 8px 40px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              animation: 'fadeInUp 0.25s ease',
            }}>
              <span style={{ color: 'var(--color-primary)', fontSize: 26 }}>✓</span>
              <span>{t('vg_downloaded_toast', { name: toast.name })}</span>
            </div>
          ))}
        </div>
      )}
    </NavPanel>
  )
}

function formatDuration(seconds) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}
