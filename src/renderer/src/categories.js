import data from './data.json' with { type: 'json' };

export function kids(node) {
  return [...(node.playlists || []), ...(node.sublevels || [])]
}

export function countVideos(node) {
  const direct = (node.videos || []).filter(v => v.video_path).length
  return direct + kids(node).reduce((sum, c) => sum + countVideos(c), 0)
}

export function parseNode(node) {
  const children = kids(node).map(parseNode);
  const videos = (node.videos || []).filter(v => v.video_path)
  return {
    id: node.id,
    name: node.name,
    thumbnail: node.thumbnail,
    background_image: node.background_image,
    children,
    videos,
    video_count: countVideos(node),
    level: children.length > 0
  };
}

let sourcePlaylists = (data.set.level?.playlists || data.set.playlists || []).filter(p => p.id !== 655);

const placesLevel = data.set.level?.sublevels?.find(l => l.id === 22);
if (placesLevel) {
  sourcePlaylists.unshift({
    id: -22,
    name: placesLevel.name,
    playlists: placesLevel.playlists,
    sublevels: placesLevel.sublevels,
    videos: [],
    thumbnail: placesLevel.thumbnail,
    background_image: placesLevel.background_image
  });
}

export const CATEGORIES = sourcePlaylists.reduce((acc, item) => {
  const cat = parseNode(item)
  if (cat && cat.name) acc.push(cat)
  return acc
}, [])
