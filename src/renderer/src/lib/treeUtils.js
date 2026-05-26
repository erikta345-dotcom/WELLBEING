export function norm(s) {
  return (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function findLocal(name, nodes) {
  for (const n of nodes) {
    if (norm(n.name) === norm(name)) return n
    if (n.children) { const f = findLocal(name, n.children); if (f) return f }
  }
  return null
}
