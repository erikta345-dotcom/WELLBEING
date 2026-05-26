import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'
import { readdir, stat, open } from 'fs/promises'

const OROI_PREFIX = Buffer.from('oRoi-2018')

async function hasOroiPrefix(filePath) {
  try {
    const fh = await open(filePath, 'r')
    const buf = Buffer.alloc(OROI_PREFIX.length)
    await fh.read(buf, 0, OROI_PREFIX.length, 0)
    await fh.close()
    return buf.equals(OROI_PREFIX)
  } catch {
    return false
  }
}

async function scanFolder(folder, categoryId) {
  try {
    const entries = await readdir(folder)
    const oroiNames = entries.filter(e => e.toLowerCase().endsWith('.oroi'))
    const videos = (await Promise.all(oroiNames.map(async name => {
      const full = join(folder, name)
      if (!await hasOroiPrefix(full)) return null
      const s = await stat(full)
      return {
        id:         name,
        name:       name.replace(/\.oroi$/i, '').replace(/_/g, ' '),
        path:       full,
        size:       s.size - OROI_PREFIX.length,
        downloaded: true,
        categoryId,
      }
    }))).filter(Boolean)
    return videos
  } catch {
    return []
  }
}

let folder

beforeAll(async () => {
  folder = join(tmpdir(), `oroi-scan-${randomUUID()}`)
  await mkdir(folder)

  // Valid oroi file
  await writeFile(join(folder, 'Playa_Canarias.oroi'),
    Buffer.concat([OROI_PREFIX, Buffer.from('fake-video-bytes')]))

  // Valid oroi file #2
  await writeFile(join(folder, 'Naturaleza_Madrid.oroi'),
    Buffer.concat([OROI_PREFIX, Buffer.from('more-fake-video')]))

  // Invalid prefix — should be excluded
  await writeFile(join(folder, 'corrupted.oroi'), Buffer.from('GARBAGE_DATA'))

  // Non-.oroi file — should be ignored
  await writeFile(join(folder, 'readme.txt'), Buffer.from('hello'))
})

describe('scanFolder', () => {
  it('returns only valid oroi files', async () => {
    const results = await scanFolder(folder, 'viajes')
    expect(results).toHaveLength(2)
  })

  it('maps name correctly (underscores → spaces, strips extension)', async () => {
    const results = await scanFolder(folder, 'viajes')
    const names = results.map(v => v.name).sort()
    expect(names).toEqual(['Naturaleza Madrid', 'Playa Canarias'])
  })

  it('sets categoryId on each result', async () => {
    const results = await scanFolder(folder, 'viajes')
    expect(results.every(v => v.categoryId === 'viajes')).toBe(true)
  })

  it('sets downloaded:true on each result', async () => {
    const results = await scanFolder(folder, 'viajes')
    expect(results.every(v => v.downloaded === true)).toBe(true)
  })

  it('reports size without prefix overhead', async () => {
    const results = await scanFolder(folder, 'viajes')
    const playa = results.find(v => v.name === 'Playa Canarias')
    expect(playa.size).toBe('fake-video-bytes'.length)
  })

  it('returns empty array for non-existent folder', async () => {
    expect(await scanFolder('/no/such/folder', 'x')).toEqual([])
  })

  it('excludes files with invalid prefix', async () => {
    const results = await scanFolder(folder, 'viajes')
    expect(results.find(v => v.id === 'corrupted.oroi')).toBeUndefined()
  })
})
