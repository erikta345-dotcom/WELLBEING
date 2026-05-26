/**
 * Live test — requires local backend on localhost:8080.
 * Verifies that translations arrive from the login API and are resolved
 * correctly by buildCategoriesFromSet / resolveName.
 */
import { describe, it, expect, beforeAll } from 'vitest'

const API = 'http://localhost:8080'

async function login(username) {
  const r = await fetch(`${API}/api/v2/wellbeing/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password', language: 'es', app_serial: 'oroi-360' }),
  })
  if (!r.ok) throw new Error(`Login failed: ${r.status}`)
  return r.json()
}

describe('Translations arrive from login API', () => {
  let user

  beforeAll(async () => { user = await login('Customer1') })

  it('set.level.playlists have translations object', () => {
    const playlists = user.set?.level?.playlists ?? []
    expect(playlists.length).toBeGreaterThan(0)
    const withTranslations = playlists.filter(p => p.translations != null)
    expect(withTranslations.length).toBeGreaterThan(0)
  })

  it('playlist translations.es is non-empty string', () => {
    const playlists = user.set?.level?.playlists ?? []
    for (const p of playlists) {
      if (p.translations?.es) {
        expect(typeof p.translations.es).toBe('string')
        expect(p.translations.es.length).toBeGreaterThan(0)
      }
    }
  })

  it('raw playlist name is the key (e.g. "arts"), not the translation', () => {
    const playlists = user.set?.level?.playlists ?? []
    const arts = playlists.find(p => p.name === 'arts')
    expect(arts).toBeDefined()
    expect(arts.translations?.es).not.toBe('arts')
  })
})

describe('buildCategoriesFromSet resolves names from translations', () => {
  let user, cats

  beforeAll(async () => {
    // Dynamic import so we use the actual module
    const { buildCategoriesFromSet } = await import('../../renderer/src/categories.js')
    user = await login('Customer1')
    cats = buildCategoriesFromSet(user.set, 'es')
  })

  it('categories list is non-empty', () => {
    expect(cats.length).toBeGreaterThan(0)
  })

  it('no category has a raw key name ("arts", "museums", "experiences")', () => {
    const keys = ['arts', 'museums', 'experiences', 'nature', 'relajacion']
    for (const cat of cats) {
      expect(keys).not.toContain(cat.name)
    }
  })

  it('no category has null or empty name', () => {
    for (const cat of cats) {
      expect(cat.name).toBeTruthy()
    }
  })

  it('"arts" playlist resolves to Spanish translation', () => {
    const arts = cats.find(c => c.name === 'Artes musicales y escenicas' || c.name?.toLowerCase().includes('art'))
    expect(arts).toBeDefined()
    expect(arts.name).not.toBe('arts')
  })

  it('videos inside categories have non-null names', () => {
    const videoCats = cats.filter(c => c.videos?.length > 0)
    for (const cat of videoCats) {
      for (const v of cat.videos) {
        expect(v.name).toBeTruthy()
      }
    }
  })
})

describe('SET Francia (CustomerFR) — translations in French and Spanish', () => {
  let user, catsES, catsFR

  beforeAll(async () => {
    const { buildCategoriesFromSet } = await import('../../renderer/src/categories.js')
    user = await login('CustomerFR')
    catsES = buildCategoriesFromSet(user.set, 'es')
    catsFR = buildCategoriesFromSet(user.set, 'fr')
  })

  it('login returns set.id = 26', () => {
    expect(user.set?.id).toBe(26)
  })

  it('Spanish categories have translated names', () => {
    expect(catsES.length).toBeGreaterThan(0)
    for (const cat of catsES) {
      expect(cat.name).toBeTruthy()
    }
  })

  it('French categories differ from Spanish names', () => {
    expect(catsFR.length).toBeGreaterThan(0)
    // At least one category should have a different name in FR vs ES
    const diffs = catsES.filter((c, i) => catsFR[i] && catsFR[i].name !== c.name)
    expect(diffs.length).toBeGreaterThan(0)
  })
})
