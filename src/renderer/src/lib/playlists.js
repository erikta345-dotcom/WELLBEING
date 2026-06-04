export function addVideoToPlaylist(playlists, playlistId, video) {
  return playlists.map(p =>
    p.id === playlistId && !p.videos.some(v => v.path === video.path)
      ? { ...p, videos: [...p.videos, video] }
      : p
  )
}

export function addAllToPlaylist(playlists, playlistId, videos) {
  return playlists.map(p => {
    if (p.id !== playlistId) return p
    const existing = new Set(p.videos.map(v => v.path))
    return { ...p, videos: [...p.videos, ...videos.filter(v => !existing.has(v.path))] }
  })
}

export function createPlaylist(playlists, name, video = null) {
  return [...playlists, { id: crypto.randomUUID(), name, videos: video ? [video] : [] }]
}

export function deletePlaylist(playlists, id) {
  return playlists.filter(p => p.id !== id)
}

export function removeVideoFromPlaylist(playlists, playlistId, path) {
  return playlists.map(p =>
    p.id === playlistId ? { ...p, videos: p.videos.filter(v => v.path !== path) } : p
  )
}

export function removeVideoFromAllPlaylists(playlists, path) {
  return playlists.map(p => ({ ...p, videos: p.videos.filter(v => v.path !== path) }))
}

export function removeVideosFromAllPlaylists(playlists, paths) {
  const set = new Set(paths)
  return playlists.map(p => ({ ...p, videos: p.videos.filter(v => !set.has(v.path)) }))
}

export function reorderPlaylistVideo(playlists, playlistId, fromIndex, toIndex) {
  if (fromIndex === toIndex) return playlists
  return playlists.map(p => {
    if (p.id !== playlistId) return p
    const videos = [...p.videos]
    const [moved] = videos.splice(fromIndex, 1)
    videos.splice(toIndex, 0, moved)
    return { ...p, videos }
  })
}
