import { describe, it, expect } from 'vitest'

// Mirrors the progress formula in download-video IPC handler
function calcProgress(videoBytes, totalBytes) {
  return totalBytes > 0 ? Math.min(99, Math.round((videoBytes / totalBytes) * 100)) : -1
}

describe('download progress calculation', () => {
  it('returns -1 when total is unknown (0)', () => {
    expect(calcProgress(1024, 0)).toBe(-1)
  })

  it('returns 0 at start', () => {
    expect(calcProgress(0, 1000)).toBe(0)
  })

  it('rounds correctly mid-download', () => {
    expect(calcProgress(333, 1000)).toBe(33)
    expect(calcProgress(500, 1000)).toBe(50)
  })

  it('caps at 99 before completion (100 is sent separately)', () => {
    expect(calcProgress(999, 1000)).toBe(99)
    expect(calcProgress(1000, 1000)).toBe(99)
    expect(calcProgress(1001, 1000)).toBe(99)
  })

  it('handles large files', () => {
    const GB = 1024 * 1024 * 1024
    expect(calcProgress(GB / 2, GB)).toBe(50)
  })
})
