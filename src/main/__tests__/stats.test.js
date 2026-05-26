import { describe, it, expect } from 'vitest'
import { buildParticipantPayload, buildSessionPayload } from '../utils.js'

const DEVICE = 'WB-A3F7C2-PC'
const SET_ID  = 25  // user.set_id from login response

describe('buildParticipantPayload', () => {
  const base = {
    customerId:   42,
    centroId:     7,
    videoId:      99,
    subusuarioId: 3,
    gameTime:     120,
    setId:        SET_ID,
  }

  it('maps all fields correctly', () => {
    expect(buildParticipantPayload(base)).toEqual({
      customer_id:   42,
      centro_id:     7,
      video_id:      99,
      subusuario_id: 3,
      gameTime:      120,
      set_id:        25,
    })
  })

  it('set_id is the numeric content-set id, not the device serial', () => {
    const payload = buildParticipantPayload(base)
    expect(payload.set_id).toBe(SET_ID)
    expect(typeof payload.set_id).toBe('number')
  })

  it('rounds fractional gameTime', () => {
    expect(buildParticipantPayload({ ...base, gameTime: 90.7 }).gameTime).toBe(91)
    expect(buildParticipantPayload({ ...base, gameTime: 90.3 }).gameTime).toBe(90)
  })

  it('defaults subusuarioId to 0 when null', () => {
    expect(buildParticipantPayload({ ...base, subusuarioId: null }).subusuario_id).toBe(0)
  })

  it('defaults subusuarioId to 0 when undefined', () => {
    const { subusuarioId: _, ...rest } = base
    expect(buildParticipantPayload(rest).subusuario_id).toBe(0)
  })

  it('does not include extra fields', () => {
    const keys = Object.keys(buildParticipantPayload(base))
    expect(keys.sort()).toEqual(['centro_id', 'customer_id', 'gameTime', 'set_id', 'subusuario_id', 'video_id'])
  })
})

describe('buildSessionPayload', () => {
  const base = {
    customerId:   42,
    centroId:     7,
    subusuarioId: 3,
    deviceId:     DEVICE,
    startedAt:    '2026-05-26 10:00:00',
  }

  it('maps all fields correctly', () => {
    expect(buildSessionPayload(base)).toEqual({
      customer_id:   42,
      centro_id:     7,
      subusuario_id: 3,
      serial:        DEVICE,
      started_at:    '2026-05-26 10:00:00',
    })
  })

  it('serial is the device string identifier (not set_id)', () => {
    const payload = buildSessionPayload(base)
    expect(payload.serial).toBe(DEVICE)
    expect(typeof payload.serial).toBe('string')
  })

  it('defaults subusuarioId to 0 when null', () => {
    expect(buildSessionPayload({ ...base, subusuarioId: null }).subusuario_id).toBe(0)
  })

  it('started_at passes through unchanged', () => {
    const ts = '2026-05-26 15:30:45'
    expect(buildSessionPayload({ ...base, startedAt: ts }).started_at).toBe(ts)
  })
})
