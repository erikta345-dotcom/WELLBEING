import { useT } from '@/lib/i18n'

const EMPTY_BREADCRUMB = []

function iconBtn(active) {
  return `flex items-center gap-[7px] text-[13px] font-semibold rounded-full px-4 py-2 border cursor-pointer tracking-wide transition-all duration-150 ${
    active
      ? 'text-[var(--color-primary)] bg-[rgb(var(--color-primary-rgb)/0.10)] border-[rgb(var(--color-primary-rgb)/0.28)] shadow-[0_0_12px_rgb(var(--color-primary-rgb)/0.10)]'
      : 'text-white/45 bg-transparent border-transparent hover:text-white/80 hover:bg-white/[0.06]'
  }`
}

export default function TopBar({ view, canGoBack, onHome, onBack, onDownloaded, breadcrumb = EMPTY_BREADCRUMB }) {
  const { t } = useT()

  return (
    <header className="relative flex items-center justify-between h-16 shrink-0 z-[90] backdrop-blur-[16px] bg-[rgba(6,10,18,0.92)] border-b border-white/[0.07] shadow-[0_1px_0_rgb(var(--color-primary-rgb)/0.06),0_4px_24px_rgba(0,0,0,0.4)]" style={{ paddingLeft: 80, paddingRight: 20 }}>

      {/* Left */}
      <div className="flex items-center gap-3">
        {canGoBack ? (
          <button
            type="button"
            className="flex items-center gap-[7px] text-sm font-semibold text-white/45 bg-transparent border-none rounded-full px-3 py-[7px] cursor-pointer tracking-wide transition-colors hover:text-white hover:bg-white/[0.07]"
            onClick={onBack}
            aria-label={t('common_back')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
            {t('common_back')}
          </button>
        ) : <div />}
        {breadcrumb.length > 0 && (
          <span className="text-sm text-white/40">{breadcrumb.join(' › ')}</span>
        )}
      </div>

      {/* Center — absolute true 50% */}
      <button
        type="button"
        className="absolute left-1/2 -translate-x-1/2 text-[22px] font-extrabold tracking-[0.04em] select-none cursor-pointer text-white/90 bg-transparent border-none p-0"
        style={{ textShadow: '0 0 24px rgb(var(--color-primary-rgb)/0.35)' }}
        onClick={onHome}
        aria-label="oRoi 360° — Inicio"
      >
        oRoi <span className="text-[var(--color-primary)] font-black">360°</span>
      </button>

      {/* Right */}
      <nav className="flex items-center gap-1.5">
        <button type="button" className={iconBtn(view === 'home' || view === 'nav')} onClick={onHome}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
            <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/>
            <path d="M9 21V12h6v9"/>
          </svg>
          {t('nav_home')}
        </button>

        <button type="button" className={iconBtn(view === 'downloaded')} onClick={onDownloaded}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
            <path d="M12 3v13M6 11l6 6 6-6"/>
            <path d="M3 19h18"/>
          </svg>
          {t('nav_downloaded')}
        </button>
      </nav>

    </header>
  )
}
