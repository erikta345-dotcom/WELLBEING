import { useState, useEffect, useRef } from 'react'
import { useT } from '@/lib/i18n'

function Flag({ code, size = 20 }) {
  const h = Math.round(size * 0.7)
  const flags = {
    es: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#c60b1e"/>
        <rect y="3.5" width="20" height="7" fill="#ffc400"/>
      </svg>
    ),
    ca: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#fcdd09"/>
        <rect y="2" width="20" height="2" fill="#da121a"/>
        <rect y="6" width="20" height="2" fill="#da121a"/>
        <rect y="10" width="20" height="2" fill="#da121a"/>
      </svg>
    ),
    eu: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#d52b1e"/>
        <path d="M10,0 V14 M0,7 H20" stroke="#007a3d" strokeWidth="4.5"/>
        <path d="M0,0 L20,14 M20,0 L0,14" stroke="white" strokeWidth="2.5"/>
        <path d="M10,0 V14 M0,7 H20" stroke="white" strokeWidth="2"/>
      </svg>
    ),
    en: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#012169"/>
        <path d="M0,0 L20,14 M20,0 L0,14" stroke="white" strokeWidth="3.5"/>
        <path d="M0,0 L20,14 M20,0 L0,14" stroke="#C8102E" strokeWidth="2"/>
        <path d="M10,0 V14 M0,7 H20" stroke="white" strokeWidth="5"/>
        <path d="M10,0 V14 M0,7 H20" stroke="#C8102E" strokeWidth="3"/>
      </svg>
    ),
    fr: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#ED2939"/>
        <rect width="13.3" height="14" fill="#fff"/>
        <rect width="6.67" height="14" fill="#002395"/>
      </svg>
    ),
    de: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#FFCE00"/>
        <rect width="20" height="9.33" fill="#000"/>
        <rect y="4.67" width="20" height="4.67" fill="#DD0000"/>
      </svg>
    ),
    it: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#CE2B37"/>
        <rect width="13.3" height="14" fill="#fff"/>
        <rect width="6.67" height="14" fill="#009246"/>
      </svg>
    ),
    pt: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#FF0000"/>
        <rect width="8" height="14" fill="#006600"/>
        <circle cx="8" cy="7" r="2.5" fill="#FFD700" opacity="0.9"/>
      </svg>
    ),
    fi: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#fff"/>
        <rect y="5" width="20" height="4" fill="#003580"/>
        <rect x="5" width="4" height="14" fill="#003580"/>
      </svg>
    ),
    cs: (
      <svg viewBox="0 0 20 14" width={size} height={h}>
        <rect width="20" height="14" fill="#D7141A"/>
        <rect width="20" height="7" fill="#fff"/>
        <polygon points="0,0 0,14 9,7" fill="#11457E"/>
      </svg>
    ),
  }
  return flags[code] ?? (
    <svg viewBox="0 0 20 14" width={size} height={h}>
      <rect width="20" height="14" fill="#444" rx="2"/>
    </svg>
  )
}

const LANGS = [
  { code: 'es', label: 'Español'  },
  { code: 'ca', label: 'Català'   },
  { code: 'eu', label: 'Euskara'  },
  { code: 'en', label: 'English'  },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch'  },
  { code: 'it', label: 'Italiano' },
  { code: 'pt', label: 'Português'},
  { code: 'fi', label: 'Suomi'    },
  { code: 'cs', label: 'Čeština' },
]

const btnCls = 'flex items-center justify-center size-11 rounded-full bg-white/[0.07] border border-white/[0.14] text-white/55 cursor-pointer transition-all hover:bg-[rgb(var(--color-primary-rgb)/0.12)] hover:border-[rgb(var(--color-primary-rgb)/0.40)] hover:text-[var(--color-primary)] hover:shadow-[0_0_12px_rgb(var(--color-primary-rgb)/0.15)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]'

export default function LangPicker() {
  const { lang, setLang } = useT()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const btnRef = useRef(null)
  const dropRef = useRef(null)

  function toggle() {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      setPos({ top: rect.bottom + 6, left: rect.right })
    }
    setOpen(v => !v)
  }

  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (dropRef.current && !dropRef.current.contains(e.target) && !btnRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  return (
    <>
      <button
        type="button"
        ref={btnRef}
        className={btnCls}
        onClick={toggle}
        aria-label="Language"
        title="Language"
        style={{ flexDirection: 'column', gap: 2, padding: 0 }}
      >
        <Flag code={lang} size={22} />
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', lineHeight: 1 }}>{lang.toUpperCase()}</span>
      </button>
      {open && (
        <div
          ref={dropRef}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            transform: 'translateX(-100%)',
            zIndex: 200,
            background: 'rgba(10,20,32,0.97)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 10,
            padding: '4px 0',
            minWidth: 160,
            boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          }}
        >
          {LANGS.map(l => (
            <button
              type="button"
              key={l.code}
              onClick={() => { setLang(l.code); setOpen(false) }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                width: '100%',
                textAlign: 'left',
                padding: '7px 14px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: 14,
                color: l.code === lang ? 'var(--color-primary)' : 'rgba(255,255,255,0.75)',
                fontWeight: l.code === lang ? 700 : 400,
              }}
            >
              <Flag code={l.code} size={22} />
              {l.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
