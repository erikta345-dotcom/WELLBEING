import data from './data.json' with { type: 'json' };

export function kids(node) {
  return [...(node.playlists || []), ...(node.sublevels || [])]
}

export function countVideos(node) {
  const direct = (node.videos || []).filter(v => v.video_path).length
  return direct + kids(node).reduce((sum, c) => sum + countVideos(c), 0)
}

export function resolveName(node, lang = 'es') {
  const name = node.translations?.[lang] ?? node.name ?? ''
  return name.replace(/_NULL$/i, '')
}

export function parseNode(node, lang = 'es') {
  const children = kids(node).map(n => parseNode(n, lang))
  const videos = (node.videos || []).filter(v => v.video_path).map(v => ({
    ...v,
    name: (v.name || '').replace(/_NULL$/i, ''),
  }))
  return {
    id: node.id,
    name: resolveName(node, lang),
    thumbnail: node.thumbnail,
    background_image: node.background_image,
    children,
    videos,
    video_count: countVideos(node),
    level: children.length > 0
  };
}

export function buildCategoriesFromSet(set, lang = 'es') {
  let sourcePlaylists = (set.level?.playlists || set.playlists || []).filter(p => p.id !== 655)

  const placesLevel = set.level?.sublevels?.find(l => l.id === 22)
  if (placesLevel) {
    sourcePlaylists.unshift({
      id: -22,
      name: placesLevel.name,
      translations: placesLevel.translations,
      playlists: placesLevel.playlists,
      sublevels: placesLevel.sublevels,
      videos: [],
      thumbnail: placesLevel.thumbnail,
      background_image: placesLevel.background_image
    })
  }

  return sourcePlaylists.reduce((acc, item) => {
    const cat = parseNode(item, lang)
    if (cat && cat.name) acc.push(cat)
    return acc
  }, [])
}

export const CATEGORIES = buildCategoriesFromSet(data.set)
