import { useT } from '@/lib/i18n'

export default function NowPlayingQueue({ playlist, index, visible, onJump, onExit }) {
  const { t } = useT()
  if (!playlist || !visible) return null

  const upcoming = playlist.videos.slice(index + 1, index + 4)

  return (
    <div className="now-queue">
      <div className="now-queue__header">
        <span className="now-queue__label">{t('queue_label', { pos: index + 1, total: playlist.videos.length })}</span>
        <button type="button" className="now-queue__exit" onClick={onExit} aria-label={t('queue_exit_title')} title={t('queue_exit_title')}>{t('common_close')}</button>
      </div>
      <div className="now-queue__current">
        <span className="now-queue__current-dot">▶</span>
        <span className="now-queue__current-name">{playlist.videos[index]?.name}</span>
      </div>
      {upcoming.length > 0 && (
        <div className="now-queue__upcoming">
          {upcoming.map((v, i) => (
            <button type="button" key={v.path} className="now-queue__item" onClick={() => onJump(index + 1 + i)}>
              <span className="now-queue__item-n">{index + 2 + i}</span>
              <span className="now-queue__item-name">{v.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
