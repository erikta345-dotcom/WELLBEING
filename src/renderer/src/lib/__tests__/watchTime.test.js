import { describe, it, expect } from 'vitest'
import { calcGameTime } from '../watchTime.js'

describe('calcGameTime', () => {
  it('returns elapsed when not currently playing (watchStart null)', () => {
    expect(calcGameTime(60, null)).toBe(60)
  })

  it('adds time since watchStart when currently playing', () => {
    const start = 1000000000
    const now   = start + 30000  // 30 seconds later
    expect(calcGameTime(0, start, now)).toBe(30)
  })

  it('accumulates previous elapsed + current segment', () => {
    const start = 1000000000
    const now   = start + 45000  // 45 seconds
    expect(calcGameTime(75, start, now)).toBe(120)  // 75 + 45
  })

  it('rounds fractional seconds', () => {
    const start = 1000000000
    const now   = start + 30700  // 30.7 seconds
    expect(calcGameTime(0, start, now)).toBe(31)
  })

  it('returns 0 for zero elapsed and null watchStart', () => {
    expect(calcGameTime(0, null)).toBe(0)
  })

  it('handles pause-resume-pause cycle', () => {
    // Segment 1: played 20s, paused
    const elapsed1 = 20
    // Segment 2: resumed and played 15 more seconds
    const start2 = 2000000000
    const now    = start2 + 15000
    expect(calcGameTime(elapsed1, start2, now)).toBe(35)
  })
})
