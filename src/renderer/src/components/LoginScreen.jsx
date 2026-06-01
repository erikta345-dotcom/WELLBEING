import { useState } from 'react'
import { useT } from '@/lib/i18n'
import LangPicker from './LangPicker'

export default function LoginScreen({ onLogin, initialUsername = '', initialPassword = '' }) {
  const { t } = useT()
  const [username, setUsername] = useState(initialUsername)
  const [password, setPassword] = useState(initialPassword)
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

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

  return (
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
  )
}
