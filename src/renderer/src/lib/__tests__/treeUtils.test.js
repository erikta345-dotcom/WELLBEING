import { describe, it, expect } from 'vitest'
import { norm, findLocal } from '../treeUtils.js'

describe('norm', () => {
  it('lowercases', () => {
    expect(norm('HELLO')).toBe('hello')
  })

  it('strips accents', () => {
    expect(norm('Música')).toBe('musica')
    expect(norm('Viajes')).toBe('viajes')
    expect(norm('Ñoño')).toBe('nono')
  })

  it('handles null/undefined', () => {
    expect(norm(null)).toBe('')
    expect(norm(undefined)).toBe('')
  })
})

describe('findLocal', () => {
  const tree = [
    { name: 'Música', children: [{ name: 'Jazz', children: [] }] },
    { name: 'Viajes', children: [] },
    { name: 'Naturaleza', children: [{ name: 'Océano', children: [] }] },
  ]

  it('finds root node by name', () => {
    expect(findLocal('Viajes', tree)).toEqual({ name: 'Viajes', children: [] })
  })

  it('finds nested node', () => {
    expect(findLocal('Jazz', tree)).toEqual({ name: 'Jazz', children: [] })
  })

  it('matches accent-insensitively', () => {
    expect(findLocal('Musica', tree)).toEqual({ name: 'Música', children: [{ name: 'Jazz', children: [] }] })
    expect(findLocal('Oceano', tree)).toEqual({ name: 'Océano', children: [] })
  })

  it('returns null for missing node', () => {
    expect(findLocal('Deportes', tree)).toBeNull()
  })

  it('returns null for empty tree', () => {
    expect(findLocal('anything', [])).toBeNull()
  })

  it('handles nodes with no children property', () => {
    const flat = [{ name: 'Music' }, { name: 'Travel' }]
    expect(findLocal('Travel', flat)).toEqual({ name: 'Travel' })
    expect(findLocal('Jazz', flat)).toBeNull()
  })
})
