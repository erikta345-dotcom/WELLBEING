import { describe, it, expect, vi, beforeEach } from 'vitest'

// cdnUrl reads import.meta.env at module load — set it before import
vi.stubEnv('VITE_CDN_BASE', 'https://cdn.example.com')

const { cdnUrl } = await import('../utils.js')

describe('cdnUrl', () => {
  it('returns null for falsy input', () => {
    expect(cdnUrl(null)).toBeNull()
    expect(cdnUrl('')).toBeNull()
    expect(cdnUrl(undefined)).toBeNull()
  })

  it('returns absolute URL unchanged', () => {
    expect(cdnUrl('https://other.cdn/file.mp4')).toBe('https://other.cdn/file.mp4')
  })

  it('prepends CDN base to relative path', () => {
    expect(cdnUrl('videos/foo.mp4')).toBe('https://cdn.example.com/videos/foo.mp4')
  })

  it('handles path with leading slash', () => {
    expect(cdnUrl('/videos/foo.mp4')).toBe('https://cdn.example.com//videos/foo.mp4')
  })
})
