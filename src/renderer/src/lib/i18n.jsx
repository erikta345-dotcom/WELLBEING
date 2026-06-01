import { createContext, useContext, useState, useMemo, useCallback } from 'react'
import translations from '../locales'

const LangContext = createContext({ t: k => k, lang: 'es', setLang: () => {} })

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('oroi-lang') || 'es')

  const setLang = useCallback((l) => {
    localStorage.setItem('oroi-lang', l)
    setLangState(l)
  }, [])

  const t = useCallback((key, vars = {}) => {
    let str = translations[lang]?.[key] ?? translations['es']?.[key] ?? key
    for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, v)
    return str
  }, [lang])

  const value = useMemo(() => ({ t, lang, setLang }), [t, lang, setLang])

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export const useT = () => useContext(LangContext)
