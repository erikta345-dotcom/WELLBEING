const iconBtnCls = 'flex items-center justify-center w-11 h-11 rounded-full bg-white/[0.07] border border-white/[0.14] text-white/55 cursor-pointer transition-all hover:bg-[rgba(56,196,216,0.12)] hover:border-[rgba(56,196,216,0.40)] hover:text-[#38c4d8] hover:shadow-[0_0_12px_rgba(56,196,216,0.15)] focus-visible:ring-2 focus-visible:ring-[#38c4d8]'

export default function NavPanel({ canGoBack, onBack, onDownloaded, onLogout, onSwitchSubuser, currentSubuser, children, footer }) {
  return (
    <main className="nav-screen">

      <div className="flex items-center justify-between w-[min(calc(100vw-32px),1300px)] px-6 sm:px-12">
        {canGoBack
          ? <button
              className="flex items-center gap-[7px] text-[15px] font-semibold text-white/55 bg-transparent border-none rounded-full px-[14px] py-2 cursor-pointer tracking-wide transition-colors hover:text-white hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-[#38c4d8]"
              onClick={onBack}
            >← Volver</button>
          : <div />
        }
        <span
          className="text-[22px] font-extrabold tracking-[0.04em] select-none text-white/90"
          style={{ textShadow: '0 0 24px rgba(56,196,216,0.35)' }}
        >
          oRoi <span className="text-[#38c4d8] font-black">360°</span>
        </span>
        <div className="flex items-center gap-2">
          {onSwitchSubuser && (
            <button
              className={iconBtnCls}
              onClick={onSwitchSubuser}
              title={currentSubuser ? `Residente: ${currentSubuser.name}` : 'Seleccionar residente'}
              style={currentSubuser ? { borderColor: 'rgba(56,196,216,0.50)', color: '#38c4d8' } : {}}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <circle cx="12" cy="8" r="4"/>
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
              </svg>
            </button>
          )}
          <button className={iconBtnCls} onClick={onDownloaded} title="Mis vídeos">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M12 3v13M6 11l6 6 6-6"/>
              <path d="M3 19h18"/>
            </svg>
          </button>
          <button className={iconBtnCls} onClick={onLogout} title="Cerrar sesión">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="nav-panel">
        {children}
      </div>

      {footer && <div className="nav-footer">{footer}</div>}

    </main>
  )
}
