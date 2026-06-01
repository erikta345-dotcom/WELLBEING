import { createContext, useContext, useState } from 'react'
import translations from '../locales'

const LangContext = createContext({ t: k => k, lang: 'es', setLang: () => {} })

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('oroi-lang') || 'es')

  function setLang(l) {
    localStorage.setItem('oroi-lang', l)
    setLangState(l)
  }

  function t(key, vars = {}) {
    let str = translations[lang]?.[key] ?? translations['es']?.[key] ?? key
    for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, v)
    return str
  }

  return <LangContext.Provider value={{ t, lang, setLang }}>{children}</LangContext.Provider>
}

export const useT = () => useContext(LangContext)
