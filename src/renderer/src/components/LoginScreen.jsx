import { useState } from 'react'

export default function LoginScreen({ onLogin, initialUsername = '', initialPassword = '' }) {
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
      setError('Usuario o contraseña incorrectos')
    }
  }

  return (
    <div className="login-screen">
      <div className="login-glow login-glow--top" />
      <div className="login-glow login-glow--bottom" />

      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo__text">oRoi</span>
          <span className="login-logo__badge">360°</span>
        </div>

        <p className="login-subtitle">Accede a tu experiencia personalizada</p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-field">
            <label className="login-label" htmlFor="login-user">Usuario</label>
            <input
              id="login-user"
              className="login-input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Nombre de usuario"
              disabled={loading}
            />
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="login-pass">Contraseña</label>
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
              'Entrar'
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
