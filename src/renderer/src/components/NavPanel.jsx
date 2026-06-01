import { useT } from '@/lib/i18n'
import LangPicker from './LangPicker'

const iconBtnCls = 'flex items-center justify-center w-11 h-11 rounded-full bg-white/[0.07] border border-white/[0.14] text-white/55 cursor-pointer transition-all hover:bg-[rgb(var(--color-primary-rgb)/0.12)] hover:border-[rgb(var(--color-primary-rgb)/0.40)] hover:text-[var(--color-primary)] hover:shadow-[0_0_12px_rgb(var(--color-primary-rgb)/0.15)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]'

export default function NavPanel({ canGoBack, onBack, onDownloaded, onLogout, onQuit, onPlaylists, onSwitchSubuser, currentSubuser, children, footer }) {
  const { t } = useT()

  return (
    <main className="nav-screen">

      <div className="flex items-center justify-between w-[min(calc(100vw-32px),1300px)] px-6 sm:px-12">
        {canGoBack
          ? <button
              type="button"
              className="flex items-center gap-[7px] text-[15px] font-semibold text-white/55 bg-transparent border-none rounded-full px-[14px] py-2 cursor-pointer tracking-wide transition-colors hover:text-white hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              onClick={onBack}
            >{t('nav_back')}</button>
          : <div />
        }
        <span
          className="text-[22px] font-extrabold tracking-[0.04em] select-none text-white/90"
          style={{ textShadow: '0 0 24px rgb(var(--color-primary-rgb)/0.35)' }}
        >
          oRoi <span className="text-[var(--color-primary)] font-black">360°</span>
        </span>
        <div className="flex items-center gap-2">
          {onSwitchSubuser && (
            <button
              type="button"
              className={iconBtnCls}
              onClick={onSwitchSubuser}
              aria-label={currentSubuser ? `Residente: ${currentSubuser.name}` : 'Seleccionar residente'}
              title={currentSubuser ? `Residente: ${currentSubuser.name}` : 'Seleccionar residente'}
              style={currentSubuser ? { borderColor: 'rgb(var(--color-primary-rgb)/0.50)', color: 'var(--color-primary)' } : {}}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                <circle cx="12" cy="8" r="4"/>
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
              </svg>
            </button>
          )}

          <button type="button" className={iconBtnCls} onClick={onDownloaded} aria-label={t('nav_my_videos')} title={t('nav_my_videos')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              <line x1="12" y1="11" x2="12" y2="16"/>
              <polyline points="9.5 13.5 12 16 14.5 13.5"/>
            </svg>
          </button>
          {onPlaylists && (
            <button type="button" className={iconBtnCls} onClick={onPlaylists} aria-label="Mis listas" title="Mis listas">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                <line x1="3" y1="5" x2="21" y2="5"/>
                <line x1="3" y1="10" x2="13" y2="10"/>
                <line x1="3" y1="15" x2="13" y2="15"/>
                <line x1="3" y1="20" x2="13" y2="20"/>
                <polygon points="16,8 16,21 23,14.5" strokeLinejoin="round"/>
              </svg>
            </button>
          )}
          <button type="button" className={iconBtnCls} onClick={onLogout} aria-label={t('nav_logout')} title={t('nav_logout')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
          {onQuit && (
            <button type="button" className={iconBtnCls} onClick={onQuit} aria-label={t('login_exit_app')} title={t('login_exit_app')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
            </button>
          )}
          <LangPicker />
        </div>
      </div>

      <div className="nav-panel">
        {children}
      </div>

      {footer && <div className="nav-footer">{footer}</div>}

    </main>
  )
}
