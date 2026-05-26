import { describe, it, expect, vi } from 'vitest'
import { sendParticipantStats, sendSessionStats } from '../utils.js'

// Simulates a user object as returned by the login API
function makeUser({ setId = 25, id = 42, centroId = 7 } = {}) {
  return { id, centro_id: centroId, set_id: setId }
}

function mockFetch() {
  const fn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 999 }) })
  const lastBody = () => JSON.parse(fn.mock.calls.at(-1)[1].body)
  const lastUrl  = () => fn.mock.calls.at(-1)[0]
  return { fn, lastBody, lastUrl }
}

describe('sendParticipantStats — correct set reaches the API', () => {
  it('sends set_id from user.set_id', async () => {
    const user = makeUser({ setId: 25 })
    const { fn, lastBody } = mockFetch()

    await sendParticipantStats(fn, {
      customerId:   user.id,
      centroId:     user.centro_id,
      videoId:      10,
      subusuarioId: 0,
      gameTime:     90,
      setId:        user.set_id,
    })

    expect(lastBody().set_id).toBe(25)
  })

  it('different user.set_id produces different set_id in body', async () => {
    const user = makeUser({ setId: 99 })
    const { fn, lastBody } = mockFetch()

    await sendParticipantStats(fn, {
      customerId: user.id, centroId: user.centro_id,
      videoId: 5, subusuarioId: 0, gameTime: 60, setId: user.set_id,
    })

    expect(lastBody().set_id).toBe(99)
  })

  it('hits the correct endpoint', async () => {
    const { fn, lastUrl } = mockFetch()
    await sendParticipantStats(fn, {
      customerId: 1, centroId: 1, videoId: 1, subusuarioId: 0, gameTime: 10, setId: 25,
    })
    expect(lastUrl()).toBe('/api/v2/participants/record')
  })

  it('sends POST with JSON content-type', async () => {
    const { fn } = mockFetch()
    await sendParticipantStats(fn, {
      customerId: 1, centroId: 1, videoId: 1, subusuarioId: 0, gameTime: 10, setId: 25,
    })
    const [, opts] = fn.mock.calls[0]
    expect(opts.method).toBe('POST')
    expect(opts.headers['Content-Type']).toBe('application/json')
  })

  it('gameTime is rounded before sending', async () => {
    const { fn, lastBody } = mockFetch()
    await sendParticipantStats(fn, {
      customerId: 1, centroId: 1, videoId: 1, subusuarioId: 0, gameTime: 45.8, setId: 25,
    })
    expect(lastBody().gameTime).toBe(46)
  })

  it('subusuarioId defaults to 0 when not provided', async () => {
    const { fn, lastBody } = mockFetch()
    await sendParticipantStats(fn, {
      customerId: 1, centroId: 1, videoId: 1, gameTime: 30, setId: 25,
    })
    expect(lastBody().subusuario_id).toBe(0)
  })

  it('full payload shape matches API contract', async () => {
    const user = makeUser({ setId: 25, id: 42, centroId: 7 })
    const { fn, lastBody } = mockFetch()

    await sendParticipantStats(fn, {
      customerId: user.id, centroId: user.centro_id,
      videoId: 10, subusuarioId: 3, gameTime: 120, setId: user.set_id,
    })

    expect(lastBody()).toEqual({
      customer_id:   42,
      centro_id:     7,
      video_id:      10,
      subusuario_id: 3,
      gameTime:      120,
      set_id:        25,
    })
  })
})

describe('sendSessionStats — device serial reaches the API', () => {
  it('sends serial (device id) not set_id', async () => {
    const { fn, lastBody } = mockFetch()
    await sendSessionStats(fn, {
      customerId: 1, centroId: 1, subusuarioId: 0,
      deviceId:  'WB-A3F7C2-PC',
      startedAt: '2026-05-26 10:00:00',
    })
    expect(lastBody().serial).toBe('WB-A3F7C2-PC')
    expect(lastBody().set_id).toBeUndefined()
  })

  it('hits the correct endpoint', async () => {
    const { fn, lastUrl } = mockFetch()
    await sendSessionStats(fn, {
      customerId: 1, centroId: 1, subusuarioId: 0,
      deviceId: 'WB-A3F7C2-PC', startedAt: '2026-05-26 10:00:00',
    })
    expect(lastUrl()).toBe('/api/v2/sessions/record')
  })
})
