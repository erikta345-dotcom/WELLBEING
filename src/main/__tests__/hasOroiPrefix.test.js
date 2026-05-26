import { describe, it, expect, beforeAll } from 'vitest'
import { writeFile, unlink, mkdtemp } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'

// Inline the function under test — it's not exported from index.js
// but it's a pure I/O function we can test in isolation
const OROI_PREFIX = Buffer.from('oRoi-2018')

async function hasOroiPrefix(filePath) {
  const { open } = await import('fs/promises')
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

let tmpDir

describe('hasOroiPrefix', () => {
  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'oroi-test-'))
  })

  it('returns true for file with oRoi-2018 prefix', async () => {
    const path = join(tmpDir, 'valid.oroi')
    await writeFile(path, Buffer.concat([OROI_PREFIX, Buffer.from('video-data-here')]))
    expect(await hasOroiPrefix(path)).toBe(true)
  })

  it('returns false for file with wrong prefix', async () => {
    const path = join(tmpDir, 'invalid.oroi')
    await writeFile(path, Buffer.from('NOT-A-VALID-PREFIX-HERE'))
    expect(await hasOroiPrefix(path)).toBe(false)
  })

  it('returns false for file shorter than prefix', async () => {
    const path = join(tmpDir, 'short.oroi')
    await writeFile(path, Buffer.from('oRoi'))
    expect(await hasOroiPrefix(path)).toBe(false)
  })

  it('returns false for non-existent file', async () => {
    expect(await hasOroiPrefix(join(tmpDir, 'ghost.oroi'))).toBe(false)
  })
})
