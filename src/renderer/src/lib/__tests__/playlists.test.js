import { describe, it, expect } from 'vitest'
import {
  addVideoToPlaylist,
  addAllToPlaylist,
  createPlaylist,
  deletePlaylist,
  removeVideoFromPlaylist,
  reorderPlaylistVideo,
} from '../playlists.js'

const vid = (id, path = null) => ({ id, name: `V${id}`, path: path ?? `/videos/v${id}.oroi` })
const pl  = (id, videos = []) => ({ id, name: `PL${id}`, videos })

describe('addVideoToPlaylist', () => {
  it('adds video to matching playlist', () => {
    const result = addVideoToPlaylist([pl('a')], 'a', vid(1))
    expect(result[0].videos).toHaveLength(1)
    expect(result[0].videos[0].id).toBe(1)
  })

  it('does not add duplicate (same path)', () => {
    const v = vid(1)
    const result = addVideoToPlaylist([pl('a', [v])], 'a', v)
    expect(result[0].videos).toHaveLength(1)
  })

  it('leaves other playlists unchanged', () => {
    const result = addVideoToPlaylist([pl('a'), pl('b')], 'a', vid(1))
    expect(result[1].videos).toHaveLength(0)
  })

  it('returns same array length', () => {
    const pls = [pl('a'), pl('b')]
    expect(addVideoToPlaylist(pls, 'a', vid(1))).toHaveLength(2)
  })
})

describe('addAllToPlaylist', () => {
  it('adds all videos', () => {
    const result = addAllToPlaylist([pl('a')], 'a', [vid(1), vid(2)])
    expect(result[0].videos).toHaveLength(2)
  })

  it('skips duplicates', () => {
    const v1 = vid(1)
    const result = addAllToPlaylist([pl('a', [v1])], 'a', [v1, vid(2)])
    expect(result[0].videos).toHaveLength(2)
  })

  it('leaves other playlists untouched', () => {
    const result = addAllToPlaylist([pl('a'), pl('b')], 'a', [vid(1)])
    expect(result[1].videos).toHaveLength(0)
  })
})

describe('createPlaylist', () => {
  it('appends new playlist', () => {
    const result = createPlaylist([pl('a')], 'New')
    expect(result).toHaveLength(2)
    expect(result[1].name).toBe('New')
  })

  it('starts empty when no video given', () => {
    const result = createPlaylist([], 'Empty')
    expect(result[0].videos).toHaveLength(0)
  })

  it('includes video when provided', () => {
    const result = createPlaylist([], 'With video', vid(1))
    expect(result[0].videos).toHaveLength(1)
  })

  it('assigns unique id', () => {
    const r1 = createPlaylist([], 'A')
    const r2 = createPlaylist([], 'B')
    expect(r1[0].id).not.toBe(r2[0].id)
  })
})

describe('deletePlaylist', () => {
  it('removes matching playlist', () => {
    const result = deletePlaylist([pl('a'), pl('b')], 'a')
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('b')
  })

  it('returns same array if id not found', () => {
    const pls = [pl('a')]
    expect(deletePlaylist(pls, 'z')).toHaveLength(1)
  })
})

describe('removeVideoFromPlaylist', () => {
  it('removes video by path', () => {
    const v = vid(1)
    const result = removeVideoFromPlaylist([pl('a', [v, vid(2)])], 'a', v.path)
    expect(result[0].videos).toHaveLength(1)
    expect(result[0].videos[0].id).toBe(2)
  })

  it('leaves other playlists untouched', () => {
    const v = vid(1)
    const result = removeVideoFromPlaylist([pl('a', [v]), pl('b', [v])], 'a', v.path)
    expect(result[1].videos).toHaveLength(1)
  })
})

describe('reorderPlaylistVideo', () => {
  it('moves video from index 0 to 2', () => {
    const pls = [pl('a', [vid(1), vid(2), vid(3)])]
    const result = reorderPlaylistVideo(pls, 'a', 0, 2)
    expect(result[0].videos.map(v => v.id)).toEqual([2, 3, 1])
  })

  it('moves video from last to first', () => {
    const pls = [pl('a', [vid(1), vid(2), vid(3)])]
    const result = reorderPlaylistVideo(pls, 'a', 2, 0)
    expect(result[0].videos.map(v => v.id)).toEqual([3, 1, 2])
  })

  it('no-op when from === to', () => {
    const pls = [pl('a', [vid(1), vid(2)])]
    expect(reorderPlaylistVideo(pls, 'a', 1, 1)).toBe(pls)
  })

  it('leaves other playlists untouched', () => {
    const pls = [pl('a', [vid(1), vid(2)]), pl('b', [vid(3), vid(4)])]
    const result = reorderPlaylistVideo(pls, 'a', 0, 1)
    expect(result[1].videos.map(v => v.id)).toEqual([3, 4])
  })
})
