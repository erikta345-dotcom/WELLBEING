import { describe, it, expect } from 'vitest'
import { countVideos, parseNode, buildCategoriesFromSet } from '../categories.js'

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

  it('handles node with no videos property', () => {
    expect(countVideos({ playlists: [], sublevels: [] })).toBe(0)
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

  it('handles node with no videos property', () => {
    const raw = { id: 4, name: 'NoVids', playlists: [], sublevels: [] }
    expect(parseNode(raw).videos).toHaveLength(0)
    expect(parseNode(raw).video_count).toBe(0)
  })

  it('returns empty name when name is null and no translations', () => {
    const raw = { id: 5, name: null, translations: null, videos: [], playlists: [], sublevels: [] }
    expect(parseNode(raw).name).toBe('')
  })
})

describe('buildCategoriesFromSet', () => {
  function makeSet(playlists = [], sublevels = []) {
    return { level: { playlists, sublevels } }
  }

  it('returns categories from set.level.playlists', () => {
    const set = makeSet([
      { id: 1, name: 'Arts', videos: [{ video_path: 'a.mp4' }], playlists: [], sublevels: [] },
      { id: 2, name: 'Nature', videos: [], playlists: [], sublevels: [] },
    ])
    const cats = buildCategoriesFromSet(set)
    expect(cats.map(c => c.name)).toEqual(['Arts', 'Nature'])
  })

  it('filters out playlist id=655', () => {
    const set = makeSet([
      { id: 655, name: 'Hidden', videos: [], playlists: [], sublevels: [] },
      { id: 1, name: 'Visible', videos: [], playlists: [], sublevels: [] },
    ])
    const cats = buildCategoriesFromSet(set)
    expect(cats.map(c => c.id)).not.toContain(655)
    expect(cats).toHaveLength(1)
  })

  it('prepends places sublevel (id=22) as first category', () => {
    const set = makeSet(
      [{ id: 1, name: 'Arts', videos: [], playlists: [], sublevels: [] }],
      [{ id: 22, name: 'Lugares', playlists: [], sublevels: [], videos: [], thumbnail: null, background_image: null }]
    )
    const cats = buildCategoriesFromSet(set)
    expect(cats[0].name).toBe('Lugares')
    expect(cats[0].id).toBe(-22)
  })

  it('falls back to set.playlists when no level', () => {
    const set = {
      playlists: [{ id: 5, name: 'Relajacion', videos: [], playlists: [], sublevels: [] }],
    }
    const cats = buildCategoriesFromSet(set)
    expect(cats[0].name).toBe('Relajacion')
  })

  it('returns empty array when set has no level nor playlists', () => {
    expect(buildCategoriesFromSet({})).toEqual([])
  })

  it('filters out nodes with empty name', () => {
    const set = makeSet([
      { id: 1, name: '_NULL', videos: [], playlists: [], sublevels: [] },
      { id: 2, name: 'Valid', videos: [], playlists: [], sublevels: [] },
    ])
    const cats = buildCategoriesFromSet(set)
    expect(cats.map(c => c.id)).toEqual([2])
  })

  it('different set produces different categories — España vs Francia', () => {
    const españa  = makeSet([{ id: 10, name: 'Flamenco', videos: [], playlists: [], sublevels: [] }])
    const francia = makeSet([{ id: 20, name: 'Baguette', videos: [], playlists: [], sublevels: [] }])
    const catsES = buildCategoriesFromSet(españa)
    const catsFR = buildCategoriesFromSet(francia)
    expect(catsES[0].name).toBe('Flamenco')
    expect(catsFR[0].name).toBe('Baguette')
    expect(catsES).not.toEqual(catsFR)
  })

  it('resolves translated name over raw key name', () => {
    const set = makeSet([{
      id: 1, name: 'arts',
      translations: { es: 'Artes musicales y escénicas', fr: 'Art et Culture' },
      videos: [], playlists: [], sublevels: [],
    }])
    expect(buildCategoriesFromSet(set, 'es')[0].name).toBe('Artes musicales y escénicas')
    expect(buildCategoriesFromSet(set, 'fr')[0].name).toBe('Art et Culture')
  })

  it('falls back to raw name when translations null', () => {
    const set = makeSet([{
      id: 2, name: 'nature', translations: null,
      videos: [], playlists: [], sublevels: [],
    }])
    expect(buildCategoriesFromSet(set)[0].name).toBe('nature')
  })

  it('keeps raw video name (with language suffix visible)', () => {
    const set = makeSet([{
      id: 1, name: 'Arts', translations: null,
      videos: [{
        video_path: 'v.mp4',
        name: 'Video_ES',
        translations: { es: 'Nombre en Español', fr: 'Nom en Français' },
      }],
      playlists: [], sublevels: [],
    }])
    const cats = buildCategoriesFromSet(set, 'es')
    expect(cats[0].videos[0].name).toBe('Video_ES')
  })
})
