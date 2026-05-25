const THEMES = {
  oroi:     { primary: '#38c4d8', rgb: '56 196 216',  fg: '#0a0a0a', surface: '#141428' },
  feelu:    { primary: '#f97316', rgb: '249 115 22',  fg: '#0a0a0a', surface: '#1a1208' },
  kaleido:  { primary: '#a855f7', rgb: '168 85 247',  fg: '#ffffff', surface: '#1a1028' },
  vrpharma: { primary: '#1d4ed8', rgb: '29 78 216',   fg: '#ffffff', surface: '#0f1a2e' },
}

export function applyBranding(brand) {
  const theme = THEMES[brand] ?? THEMES.oroi
  let el = document.getElementById('oroi-brand')
  if (!el) {
    el = document.createElement('style')
    el.id = 'oroi-brand'
    document.head.appendChild(el)
  }
  el.textContent = `*, *::before, *::after, :root, :host {
    --color-primary: ${theme.primary} !important;
    --color-primary-rgb: ${theme.rgb} !important;
    --color-primary-foreground: ${theme.fg} !important;
    --color-ring: ${theme.primary} !important;
    --color-surface: ${theme.surface} !important;
  }`
}
