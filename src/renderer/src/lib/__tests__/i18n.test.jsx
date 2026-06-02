import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { LangProvider, useT } from '../i18n'
import translations from '../../locales'

const LANGS = Object.keys(translations)
const ES_KEYS = Object.keys(translations.es)

function wrapper({ children }) {
  return <LangProvider>{children}</LangProvider>
}

describe('locales completeness', () => {
  it('defines exactly 10 languages', () => {
    expect(LANGS).toHaveLength(10)
    expect(LANGS).toEqual(expect.arrayContaining(['es', 'en', 'fr', 'de', 'it', 'pt', 'fi', 'ca', 'eu', 'cs']))
  })

  it.each(LANGS.filter(l => l !== 'es'))('%s: no missing keys vs Spanish', (lang) => {
    const missing = ES_KEYS.filter(k => !(k in translations[lang]))
    expect(missing).toEqual([])
  })

  it.each(LANGS.filter(l => l !== 'es'))('%s: no extra keys vs Spanish', (lang) => {
    const extra = Object.keys(translations[lang]).filter(k => !(k in translations.es))
    expect(extra).toEqual([])
  })
})

describe('t()', () => {
  beforeEach(() => localStorage.clear())

  it('returns Spanish string by default', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('login_btn')).toBe('Entrar')
  })

  it('returns string for active language', () => {
    localStorage.setItem('oroi-lang', 'en')
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('login_btn')).toBe('Sign in')
  })

  it('falls back to key when not found anywhere', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('__missing__')).toBe('__missing__')
  })

  it('interpolates single variable', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('player_buffering', { pct: 42 })).toBe('Cargando… 42%')
  })

  it('interpolates multiple variables', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('queue_label', { pos: 2, total: 5 })).toBe('En cola — 2/5')
  })

  it('interpolates in non-Spanish language', () => {
    localStorage.setItem('oroi-lang', 'en')
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('player_buffering', { pct: 73 })).toBe('Loading… 73%')
  })

  it('leaves unmatched placeholder intact', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.t('player_buffering', {})).toBe('Cargando… {pct}%')
  })
})

describe('useT outside provider', () => {
  it('t() returns the key as fallback (default context)', () => {
    const { result } = renderHook(() => useT())
    expect(result.current.t('any_key')).toBe('any_key')
  })

  it('setLang is a no-op outside provider (default context)', () => {
    const { result } = renderHook(() => useT())
    expect(() => result.current.setLang('en')).not.toThrow()
  })
})

describe('setLang / localStorage', () => {
  beforeEach(() => localStorage.clear())

  it('default lang is es', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.lang).toBe('es')
  })

  it('reads initial lang from localStorage', () => {
    localStorage.setItem('oroi-lang', 'de')
    const { result } = renderHook(() => useT(), { wrapper })
    expect(result.current.lang).toBe('de')
  })

  it('setLang updates lang state', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    act(() => result.current.setLang('fr'))
    expect(result.current.lang).toBe('fr')
  })

  it('setLang persists to localStorage', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    act(() => result.current.setLang('it'))
    expect(localStorage.getItem('oroi-lang')).toBe('it')
  })

  it('setLang changes t() output', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    act(() => result.current.setLang('en'))
    expect(result.current.t('common_back')).toBe('Back')
  })

  it('setLang changes t() output for Finnish', () => {
    const { result } = renderHook(() => useT(), { wrapper })
    act(() => result.current.setLang('fi'))
    expect(result.current.t('nav_logout')).toBe('Kirjaudu ulos')
  })
})
