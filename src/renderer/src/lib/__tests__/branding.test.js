import { describe, it, expect, beforeEach } from 'vitest'
import { applyBranding } from '../branding.js'

beforeEach(() => {
  document.head.innerHTML = ''
})

describe('applyBranding', () => {
  it('creates style element with id oroi-brand', () => {
    applyBranding('oroi')
    expect(document.getElementById('oroi-brand')).not.toBeNull()
  })

  it('injects correct primary color for oroi', () => {
    applyBranding('oroi')
    expect(document.getElementById('oroi-brand').textContent).toContain('#38c4d8')
  })

  it('injects correct primary color for feelu', () => {
    applyBranding('feelu')
    expect(document.getElementById('oroi-brand').textContent).toContain('#f97316')
  })

  it('falls back to oroi for unknown brand', () => {
    applyBranding('unknown')
    expect(document.getElementById('oroi-brand').textContent).toContain('#38c4d8')
  })

  it('reuses existing style element on second call', () => {
    applyBranding('oroi')
    applyBranding('feelu')
    expect(document.querySelectorAll('#oroi-brand')).toHaveLength(1)
    expect(document.getElementById('oroi-brand').textContent).toContain('#f97316')
  })
})
