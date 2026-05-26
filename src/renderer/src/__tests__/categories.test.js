import { describe, it, expect } from 'vitest'
import { countVideos, parseNode } from '../categories.js'

describe('countVideos', () => {
  it('counts direct videos with video_path', () => {
    const node = { videos: [{ video_path: 'a.mp4' }, { video_path: 'b.mp4' }, {}] }
    expect(countVideos(node)).toBe(2)
  })

  it('counts recursively through playlists', () => {
    const node = {
      videos: [{ video_path: 'a.mp4' }],
      playlists: [
        { videos: [{ video_path: 'b.mp4' }, { video_path: 'c.mp4' }], playlists: [], sublevels: [] },
      ],
      sublevels: [],
    }
    expect(countVideos(node)).toBe(3)
  })

  it('returns 0 for empty node', () => {
    expect(countVideos({ videos: [], playlists: [], sublevels: [] })).toBe(0)
  })

  it('ignores videos without video_path', () => {
    expect(countVideos({ videos: [{}, { name: 'x' }] })).toBe(0)
  })
})

describe('parseNode', () => {
  it('builds correct shape', () => {
    const raw = {
      id: 1,
      name: 'Test',
      thumbnail: 'thumb.jpg',
      background_image: null,
      videos: [{ video_path: 'v.mp4', name: 'V1' }],
      playlists: [],
      sublevels: [],
    }
    const result = parseNode(raw)
    expect(result.id).toBe(1)
    expect(result.name).toBe('Test')
    expect(result.videos).toHaveLength(1)
    expect(result.children).toHaveLength(0)
    expect(result.video_count).toBe(1)
    expect(result.level).toBe(false)
  })

  it('marks node as level:true when children exist', () => {
    const raw = {
      id: 2, name: 'Parent', thumbnail: null, background_image: null,
      videos: [],
      playlists: [{ id: 3, name: 'Child', videos: [], playlists: [], sublevels: [] }],
      sublevels: [],
    }
    expect(parseNode(raw).level).toBe(true)
  })

  it('filters videos without video_path', () => {
    const raw = {
      id: 3, name: 'X', thumbnail: null, background_image: null,
      videos: [{ name: 'no path' }, { video_path: 'ok.mp4' }],
      playlists: [], sublevels: [],
    }
    expect(parseNode(raw).videos).toHaveLength(1)
  })
})
