import { useState, useEffect } from 'react'
import { CATEGORIES } from '../categories'

function findCategory(id) {
  for (const cat of CATEGORIES) {
    if (cat.id === id) return cat
    if (cat.children) {
      for (const child of cat.children) {
        if (child.id === id) return child
        if (child.children) {
          const found = child.children.find(c => c.id === id)
          if (found) return found
        }
      }
    }
  }
  return null
}

export default function DownloadedList({ onPlay }) {
  const [videos,   setVideos]   = useState([])
  const [loading,  setLoading]  = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [confirmV, setConfirmV] = useState(null)

  useEffect(() => {
    window.oRoi.listAllDownloaded().then(list => {
      setVideos(list)
      setLoading(false)
    })
  }, [])

  async function confirmDelete() {
    const v = confirmV
    setConfirmV(null)
    setDeleting(v.path)
    try {
      const result = await window.oRoi.deleteDownloaded(v.path)
      if (result?.ok === false) throw new Error(result.error)
      setVideos(prev => prev.filter(x => x.path !== v.path))
    } catch (err) {
      console.error('[DownloadedList] delete failed:', err.message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <main className="nav-screen">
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
              <h1 className="dl-header__title">Mis vídeos</h1>
              {!loading && <p className="dl-header__count">{videos.length} {videos.length === 1 ? 'vídeo' : 'vídeos'} guardados</p>}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="dl-state">
            <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid rgba(56,196,216,0.15)', borderTopColor: '#38c4d8', animation: 'spin 0.8s linear infinite' }} />
            <p>Cargando…</p>
          </div>
        ) : videos.length === 0 ? (
          <div className="dl-state">
            <span style={{ fontSize: 48, opacity: 0.3 }}>📭</span>
            <p>Aún no has descargado ningún vídeo.</p>
          </div>
        ) : (
          <div className="dl-list">
            {videos.map((v, i) => {
              const cat = findCategory(v.categoryId)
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
                    <button className="dl-row__play" onClick={() => onPlay(v)}>
                      ▶ Reproducir
                    </button>
                    <button
                      className="dl-row__delete"
                      onClick={() => setConfirmV(v)}
                      disabled={deleting === v.path}
                      aria-label="Eliminar"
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

      {confirmV && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmV(null)} onKeyDown={e => { if (e.key === 'Escape') setConfirmV(null) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">¿Eliminar vídeo?</p>
            <p className="stop-dialog__sub">{confirmV.name}</p>
            <div className="stop-dialog__actions">
              <button className="stop-btn stop-btn--cancel" onClick={() => setConfirmV(null)}>Cancelar</button>
              <button className="stop-btn stop-btn--confirm" onClick={confirmDelete}>Eliminar</button>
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
