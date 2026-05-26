import { describe, it, expect } from 'vitest'
import { sanitizeName, localNow } from '../utils.js'

describe('sanitizeName', () => {
  it('replaces spaces with underscores', () => {
    expect(sanitizeName('hello world')).toBe('hello_world')
  })

  it('strips special chars', () => {
    expect(sanitizeName('video (1).mp4')).toBe('video_1mp4')
  })

  it('truncates to 80 chars', () => {
    expect(sanitizeName('a'.repeat(100))).toHaveLength(80)
  })

  it('returns "video" for empty string', () => {
    expect(sanitizeName('')).toBe('video')
  })

  it('returns "video" for null', () => {
    expect(sanitizeName(null)).toBe('video')
  })

  it('preserves hyphens and underscores', () => {
    expect(sanitizeName('my-video_1')).toBe('my-video_1')
  })

  it('collapses multiple spaces', () => {
    expect(sanitizeName('a  b')).toBe('a_b')
  })
})

describe('localNow', () => {
  it('returns ISO-like string in YYYY-MM-DD HH:MM:SS format', () => {
    const result = localNow()
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('length is exactly 19 chars', () => {
    expect(localNow()).toHaveLength(19)
  })
})
