import { useState } from 'react'
import { useT } from '@/lib/i18n'
import LangPicker from './LangPicker'

export default function LoginScreen({ onLogin, initialUsername = '', initialPassword = '' }) {
  const { t } = useT()
  const [username,      setUsername]      = useState(initialUsername)
  const [password,      setPassword]      = useState(initialPassword)
  const [error,         setError]         = useState('')
  const [loading,       setLoading]       = useState(false)
  const [confirmClear,  setConfirmClear]  = useState(false)
  const [clearing,      setClearing]      = useState(false)
  const [confirmQuit,   setConfirmQuit]   = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!username.trim() || !password) return
    setLoading(true)
    setError('')
    const result = await window.oRoi.login({ username: username.trim(), password })
    setLoading(false)
    if (result.ok) {
      const creds = { username: username.trim(), password }
      window.oRoi.saveCredentials(creds)
      onLogin(result.user, creds)
    } else {
      setError(t('login_error'))
    }
  }

  async function handleClearContent() {
    setClearing(true)
    await window.oRoi.deleteAllContent()
    setClearing(false)
    setConfirmClear(false)
  }

  return (
    <>
    <div className="login-screen">
      <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 100 }}><LangPicker /></div>
      <div className="login-glow login-glow--top" />
      <div className="login-glow login-glow--bottom" />

      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo__text">oRoi</span>
          <span className="login-logo__badge">360°</span>
        </div>

        <p className="login-subtitle">{t('login_subtitle')}</p>

        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <button
            type="button"
            style={{ flex: 1, padding: '13px 16px', background: 'rgba(192,57,43,0.15)', border: '1.5px solid rgba(192,57,43,0.60)', borderRadius: 9, color: '#ff6b6b', fontSize: 15, fontWeight: 700, cursor: 'pointer', letterSpacing: '0.02em' }}
            onClick={() => setConfirmClear(true)}
          >
            {t('login_clear_content')}
          </button>
          <button
            type="button"
            style={{ padding: '13px 20px', background: 'rgba(255,255,255,0.08)', border: '1.5px solid rgba(255,255,255,0.25)', borderRadius: 9, color: 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', letterSpacing: '0.02em' }}
            onClick={() => setConfirmQuit(true)}
          >
            {t('login_exit_app')}
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-field">
            <label className="login-label" htmlFor="login-user">{t('login_user_label')}</label>
            <input
              id="login-user"
              className="login-input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder={t('login_user_placeholder')}
              disabled={loading}
            />
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="login-pass">{t('login_pass_label')}</label>
            <input
              id="login-pass"
              className="login-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={loading}
            />
          </div>

          {error && <p className="login-error">{error}</p>}

          <button className="login-btn" type="submit" disabled={loading || !username.trim() || !password}>
            {loading ? (
              <span className="login-btn__spinner" />
            ) : (
              t('login_btn')
            )}
          </button>
        </form>
      </div>
    </div>

    {confirmQuit && (
      <div className="stop-overlay" role="presentation" onClick={() => setConfirmQuit(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmQuit(false) }}>
        <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
          <p className="stop-dialog__title">{t('login_exit_confirm_title')}</p>
          <p className="stop-dialog__sub">{t('login_exit_confirm_sub')}</p>
          <div className="stop-dialog__actions">
            <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmQuit(false)}>{t('common_cancel')}</button>
            <button type="button" className="stop-btn stop-btn--confirm" onClick={() => window.oRoi.quitApp()}>{t('login_exit_app')}</button>
          </div>
        </div>
      </div>
    )}

    {confirmClear && (
      <div className="stop-overlay" role="presentation" onClick={() => setConfirmClear(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmClear(false) }}>
        <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
          <p className="stop-dialog__title">{t('login_clear_confirm_title')}</p>
          <p className="stop-dialog__sub">{t('login_clear_confirm_sub')}</p>
          <div className="stop-dialog__actions">
            <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmClear(false)} disabled={clearing}>{t('common_cancel')}</button>
            <button type="button" className="stop-btn stop-btn--confirm" onClick={handleClearContent} disabled={clearing}>
              {clearing ? <span className="dl-delete-spinner" /> : t('login_clear_content')}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
