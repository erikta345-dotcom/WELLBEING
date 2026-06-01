import { useState } from 'react'
import { useT } from '@/lib/i18n'

export default function AddToPlaylistModal({ video, videos, playlists, onAdd, onAddAll, onCreateAndAdd, onClose }) {
  const { t } = useT()
  const [newName,  setNewName]  = useState('')
  const [creating, setCreating] = useState(false)

  const isAllMode = Array.isArray(videos) && videos.length > 0

  function handleCreate() {
    const name = newName.trim()
    if (!name) return
    onCreateAndAdd(name, isAllMode ? videos : video)
    onClose()
  }

  return (
    <div className="stop-overlay" role="presentation" onClick={onClose} onKeyDown={e => { if (e.key === 'Escape') onClose() }}>
      <div className="pl-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <p className="pl-modal__title">{t('modal_add_title')}</p>
        <p className="pl-modal__sub">{isAllMode ? t('modal_n_videos', { n: videos.length }) : video?.name}</p>

        <div className="pl-modal__list">
          {playlists.length === 0 && !creating && (
            <p className="pl-modal__empty">{t('modal_empty')}</p>
          )}
          {playlists.map(p => (
            <button type="button" key={p.id} className="pl-modal__item" onClick={() => {
              if (isAllMode) onAddAll?.(p.id, videos)
              else onAdd(p.id, video)
              onClose()
            }}>
              <span className="pl-modal__item-icon">♫</span>
              <span className="pl-modal__item-name">{p.name}</span>
              <span className="pl-modal__item-count">{p.videos.length}</span>
            </button>
          ))}
        </div>

        {creating ? (
          <div className="pl-modal__create">
            <input
              className="pl-modal__input"
              aria-label={t('pl_name_placeholder')}
              placeholder={t('pl_name_placeholder')}
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreate() }}
              autoFocus
            />
            <div className="pl-modal__create-actions">
              <button type="button" className="stop-btn stop-btn--cancel" onClick={() => { setCreating(false); setNewName('') }}>{t('pl_cancel')}</button>
              <button type="button" className="stop-btn stop-btn--confirm" onClick={handleCreate} disabled={!newName.trim()}>{t('pl_create')}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="pl-modal__new" onClick={() => setCreating(true)}>{t('pl_new')}</button>
        )}
      </div>
    </div>
  )
}
