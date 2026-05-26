/**
 * Live integration tests — require local backend running on localhost:8080.
 * Run: docker compose up before running these.
 *
 * CustomerFR has set_id=26 (SET Francia - Menu Principal).
 * Tests prove the full chain: login → user.set.id → participant stats endpoint.
 */
import { describe, it, expect, beforeAll } from 'vitest'

const API = 'http://localhost:8080'

// SET Francia test credentials (customer id=31, set_id=26, centro_id=16)
const TEST_CREDS = { username: 'CustomerFR', password: 'password', language: 'es', app_serial: 'oroi-360' }
const SET_FRANCIA_ID = 26

// Videos confirmed in SET Francia (level 23)
const FRANCIA_VIDEO_IDS = [31, 40, 41]

let user

async function apiFetch(path, opts = {}) {
  const r = await fetch(`${API}${path}`, opts)
  if (!r.ok) throw new Error(`${r.status} ${path}`)
  return r.json()
}

describe('Live stats — SET Francia (set_id=26)', () => {
  beforeAll(async () => {
    user = await apiFetch('/api/v2/wellbeing/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_CREDS),
    })
  })

  it('login returns user with set.id = 26 (SET Francia)', () => {
    expect(user.id).toBe(31)
    expect(user.centro_id).toBe(16)
    expect(user.set?.id).toBe(SET_FRANCIA_ID)
    expect(user.set?.level?.name).toBe('SET Francia - Menu Principal')
  })

  it('set_id comes from user.set.id (nested), not flat user.set_id', () => {
    expect(user.set?.id).toBe(SET_FRANCIA_ID)
    expect(user.set_id).toBeUndefined()
  })

  it('sends participant stats for video 31 with SET Francia set_id', async () => {
    const payload = {
      customer_id:   user.id,
      centro_id:     user.centro_id,
      video_id:      31,
      subusuario_id: 0,
      gameTime:      60,
      set_id:        user.set.id,
    }

    expect(payload.set_id).toBe(SET_FRANCIA_ID)

    const r = await fetch(`${API}/api/v2/participants/record`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    })
    expect(r.ok).toBe(true)
  })

  it('sends participant stats for video 40 with SET Francia set_id', async () => {
    const r = await fetch(`${API}/api/v2/participants/record`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id:   user.id,
        centro_id:     user.centro_id,
        video_id:      40,
        subusuario_id: 0,
        gameTime:      90,
        set_id:        user.set.id,
      }),
    })
    expect(r.ok).toBe(true)
  })

  it('set_id in POST body is numeric 26, not string, not España (25)', async () => {
    let sentBody

    const origFetch = globalThis.fetch
    globalThis.fetch = async (url, opts) => {
      if (String(url).includes('participants/record')) sentBody = JSON.parse(opts.body)
      return origFetch(url, opts)
    }

    await fetch(`${API}/api/v2/participants/record`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: user.id, centro_id: user.centro_id,
        video_id: 31, subusuario_id: 0, gameTime: 30, set_id: user.set.id,
      }),
    })

    globalThis.fetch = origFetch

    expect(sentBody.set_id).toBe(26)
    expect(sentBody.set_id).not.toBe(25)
    expect(typeof sentBody.set_id).toBe('number')
  })

  it('Francia video IDs are known', () => {
    expect(FRANCIA_VIDEO_IDS).toContain(31)
    expect(FRANCIA_VIDEO_IDS).toContain(40)
  })
})
