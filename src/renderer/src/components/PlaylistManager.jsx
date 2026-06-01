import { useState, useRef } from 'react'
import { deletePlaylist, removeVideoFromPlaylist, reorderPlaylistVideo } from '@/lib/playlists'
import { useT } from '@/lib/i18n'

export default function PlaylistManager({ playlists, onClose, onChange, onPlay }) {
  const { t } = useT()
  const [view,             setView]             = useState('list')
  const [newName,          setNewName]          = useState('')
  const [creating,         setCreating]         = useState(false)
  const [dragOver,         setDragOver]         = useState(null)
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false)
  const dragIndex = useRef(null)

  const activePlaylist = playlists.find(p => p.id === view)

  function createNewPlaylist() {
    const name = newName.trim()
    if (!name) return
    onChange([...playlists, { id: crypto.randomUUID(), name, videos: [] }])
    setNewName('')
    setCreating(false)
  }

  function handleDeletePlaylist(id) {
    onChange(deletePlaylist(playlists, id))
    if (view === id) setView('list')
  }

  function removeVideo(playlistId, path) {
    onChange(removeVideoFromPlaylist(playlists, playlistId, path))
  }

  function handleDrop(playlistId, toIndex) {
    const from = dragIndex.current
    if (from === null || from === toIndex) { setDragOver(null); return }
    onChange(reorderPlaylistVideo(playlists, playlistId, from, toIndex))
    dragIndex.current = null
    setDragOver(null)
  }

  // ── Playlist detail ───────────────────────────────────────────────
  if (activePlaylist) {
    return (
      <div className="dl-panel pl-view pl-view--detail" key={view}>
        <div className="dl-header">
          <div className="dl-header__left">
            <button type="button" className="pl-back-btn" onClick={() => setView('list')}>{t('pl_back')}</button>
            <div>
              <h1 className="dl-header__title">{activePlaylist.name}</h1>
              <p className="dl-header__count">{activePlaylist.videos.length} {t(activePlaylist.videos.length === 1 ? 'dl_video' : 'dl_videos')}</p>
            </div>
          </div>
          {activePlaylist.videos.length > 0 && (
            <button type="button" className="dl-row__play" onClick={() => { onPlay(activePlaylist, 0); onClose?.() }}>{t('pl_play_all')}</button>
          )}
        </div>

        {activePlaylist.videos.length > 1 && (
          <p className="pl-dnd-hint">{t('pl_dnd_hint')}</p>
        )}

        {activePlaylist.videos.length === 0 ? (
          <div className="dl-state">
            <span style={{ fontSize: 40, opacity: 0.3 }}>♫</span>
            <p>{t('pl_empty_playlist')}</p>
          </div>
        ) : (
          <div className="dl-list">
            {activePlaylist.videos.map((v, i) => (
              <div
                key={v.path}
                className={`dl-row pl-row--draggable${dragOver === i ? ' pl-row--dragover' : ''}`}
                draggable
                onDragStart={() => { dragIndex.current = i }}
                onDragOver={e => { e.preventDefault(); setDragOver(i) }}
                onDragLeave={() => setDragOver(null)}
                onDrop={() => handleDrop(activePlaylist.id, i)}
                onDragEnd={() => { dragIndex.current = null; setDragOver(null) }}
              >
                <div className="pl-row__handle" title={t('pl_drag_hint')}>⠿</div>
                <div className="pl-row__index">{i + 1}</div>
                <div className="dl-row__info">
                  <span className="dl-row__name">{v.name}</span>
                </div>
                <div className="dl-row__actions">
                  <button type="button" className="pl-row__play" onClick={() => { onPlay(activePlaylist, i); onClose?.() }}>{t('pl_play')}</button>
                  <button
                    type="button"
                    className="dl-row__delete"
                    onClick={() => removeVideo(activePlaylist.id, v.path)}
                    aria-label={t('pl_remove_video')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── List of playlists ─────────────────────────────────────────────
  return (
    <div className="dl-panel pl-view pl-view--list" key="list">
      <div className="dl-header">
        <div className="dl-header__left">
          <div className="dl-header__icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="4" x2="21" y2="4"/>
              <line x1="3" y1="10" x2="13" y2="10"/>
              <line x1="3" y1="15" x2="13" y2="15"/>
              <line x1="3" y1="20" x2="13" y2="20"/>
              <polygon points="16,8 16,21 23,14.5" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <h1 className="dl-header__title">{t('pl_title')}</h1>
            <p className="dl-header__count">{playlists.length} {t(playlists.length === 1 ? 'pl_lista' : 'pl_listas')}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {playlists.length > 0 && (
            <button type="button" className="dl-delete-all-btn" onClick={() => setConfirmDeleteAll(true)}>
              {t('dl_delete_all')}
            </button>
          )}
          {onClose && <button type="button" className="pl-close-btn" onClick={onClose} aria-label={t('player_close')} title={t('player_close')}>{t('common_close')}</button>}
        </div>
      </div>

      {playlists.length === 0 && !creating ? (
        <div className="dl-state">
          <span style={{ fontSize: 48, opacity: 0.3 }}>♫</span>
          <p>{t('pl_empty')}</p>
        </div>
      ) : (
        <div className="dl-list">
          {playlists.map(p => (
            <div key={p.id} className="dl-row" style={{ cursor: 'pointer' }} role="button" tabIndex={0} onClick={() => setView(p.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setView(p.id) } }}>
              <div className="pl-list__icon">♫</div>
              <div className="dl-row__info">
                <span className="dl-row__name">{p.name}</span>
                <span className="dl-row__size">{p.videos.length} {t(p.videos.length === 1 ? 'dl_video' : 'dl_videos')}</span>
              </div>
              <div className="dl-row__actions" onClick={e => e.stopPropagation()}>
                {p.videos.length > 0 && (
                  <button type="button" className="dl-row__play" onClick={() => { onPlay(p, 0); onClose?.() }}>{t('pl_play_btn')}</button>
                )}
                <button
                  type="button"
                  className="dl-row__delete"
                  onClick={() => handleDeletePlaylist(p.id)}
                  aria-label={t('pl_delete_list')}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                    <path d="M10 11v6M14 11v6"/>
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {creating ? (
        <div className="pl-create-row">
          <input
            className="pl-modal__input"
            aria-label={t('pl_name_placeholder')}
            placeholder={t('pl_name_placeholder')}
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') createNewPlaylist(); if (e.key === 'Escape') { setCreating(false); setNewName('') } }}
            autoFocus
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" className="stop-btn stop-btn--cancel" onClick={() => { setCreating(false); setNewName('') }}>{t('pl_cancel')}</button>
            <button type="button" className="stop-btn stop-btn--confirm" onClick={createNewPlaylist} disabled={!newName.trim()}>{t('pl_create')}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="pl-new-btn" onClick={() => setCreating(true)}>{t('pl_new')}</button>
      )}

      {confirmDeleteAll && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmDeleteAll(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmDeleteAll(false) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">{t('dl_confirm_delete_all_title')}</p>
            <p className="stop-dialog__sub">{playlists.length} {t(playlists.length === 1 ? 'pl_lista' : 'pl_listas')}</p>
            <div className="stop-dialog__actions">
              <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmDeleteAll(false)}>{t('common_cancel')}</button>
              <button type="button" className="stop-btn stop-btn--confirm" onClick={() => { onChange([]); setConfirmDeleteAll(false); setView('list') }}>{t('dl_delete_all')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
