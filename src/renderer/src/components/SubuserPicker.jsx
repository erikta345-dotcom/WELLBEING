import { useState, useRef, useEffect } from 'react'
import { useT } from '@/lib/i18n'

export default function SubuserPicker({ subusuarios = [], current, onSelect, onSkip, canCancel }) {
  const { t } = useT()
  const [query, setQuery] = useState('')
  const [open,  setOpen]  = useState(false)
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const filtered = query.trim()
    ? subusuarios.filter(s => s.name.toLowerCase().includes(query.toLowerCase()))
    : subusuarios

  function pick(sub) {
    setQuery(sub.name)
    setOpen(false)
    onSelect(sub)
  }

  return (
    <div className="subuser-screen">
      <div className="login-glow login-glow--top" />
      <div className="login-glow login-glow--bottom" />

      <div className="subuser-inner">
        <span className="login-logo__text" style={{ fontSize: 28, letterSpacing: '0.06em' }}>
          oRoi <span style={{ color: 'var(--color-primary)', fontWeight: 900 }}>360°</span>
        </span>

        <div className="subuser-footer">
          <button className="subuser-skip" onClick={onSkip}>{t('subuser_skip')}</button>
          {canCancel && (
            <button className="subuser-cancel" onClick={onSkip}>{t('subuser_cancel')}</button>
          )}
        </div>

        <p className="subuser-title">{t('subuser_title')}</p>

        <div className="subuser-combo">
          <input
            ref={inputRef}
            className="subuser-combo__input"
            type="text"
            placeholder={t('subuser_search')}
            value={query}
            onChange={e => { setQuery(e.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            autoComplete="off"
          />
          {open && filtered.length > 0 && (
            <ul className="subuser-combo__list">
              {filtered.map(sub => (
                <li
                  key={sub.id}
                  className={`subuser-combo__item${current?.id === sub.id ? ' subuser-combo__item--active' : ''}`}
                  onMouseDown={() => pick(sub)}
                >
                  {sub.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
