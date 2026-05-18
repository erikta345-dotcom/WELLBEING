import http from 'http'
import { Readable } from 'stream'
import fs from 'fs'
import { stat } from 'fs/promises'
import path from 'path'

const PREFIX_LEN = 9
const REMOTE_PREFIX_LEN = 0

const sizeCache    = new Map()
const activeStreams = new Map() // filePath → Set<ReadStream>

export function closeStreamsForPath(filePath) {
  return new Promise(resolve => {
    const streams = activeStreams.get(filePath)
    if (!streams || streams.size === 0) { resolve(); return }
    let remaining = streams.size
    const done = () => { if (--remaining === 0) resolve() }
    for (const rs of streams) {
      if (rs.destroyed) { done(); continue }
      rs.once('close', done)
      rs.destroy()
    }
    activeStreams.delete(filePath)
  })
}

async function getRemoteSize(remoteUrl) {
  if (sizeCache.has(remoteUrl)) return sizeCache.get(remoteUrl)
  // Range bytes=0-0 → Content-Range: bytes 0-0/TOTAL — más fiable que HEAD content-length
  const resp = await fetch(remoteUrl, { headers: { Range: 'bytes=0-0' } })
  if (!resp.ok && resp.status !== 206) {
    console.error('[Stream] size probe failed:', resp.status, remoteUrl)
    return null
  }
  const cr = resp.headers.get('content-range')
  if (cr) {
    const m = cr.match(/\/(\d+)$/)
    if (m) {
      const size = parseInt(m[1], 10)
      if (size > 0) sizeCache.set(remoteUrl, size)
      return size || null
    }
  }
  // Fallback: content-length (HEAD)
  const len = parseInt(resp.headers.get('content-length') ?? '0', 10)
  if (len > 0) sizeCache.set(remoteUrl, len)
  return len || null
}

async function proxyStream(remoteUrl, rangeHeader, res) {
  try {
    const headers = rangeHeader ? { Range: rangeHeader } : {}
    const resp = await fetch(remoteUrl, { headers })
    if (!resp.ok && resp.status !== 206) {
      console.error('[Stream] proxy fetch failed:', resp.status, remoteUrl)
      if (!res.headersSent) res.writeHead(502)
      res.end()
      return
    }
    Readable.fromWeb(resp.body).pipe(res)
  } catch (e) {
    console.error('[Stream] proxy error:', e.message)
    if (!res.headersSent) res.writeHead(502)
    res.end()
  }
}

function trackStream(filePath, rs) {
  if (!activeStreams.has(filePath)) activeStreams.set(filePath, new Set())
  activeStreams.get(filePath).add(rs)
  rs.once('close', () => activeStreams.get(filePath)?.delete(rs))
}

export function createStreamServer() {
  return new Promise((onPort, onError) => {
    const server = http.createServer(async (req, res) => {
      const local = req.socket.localAddress ?? ''
      if (!local.includes('127.0.0.1') && local !== '::1') {
        res.writeHead(403); res.end(); return
      }

      res.setHeader('Access-Control-Allow-Origin',  '*')
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')

      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405); res.end(); return
      }

      const url = new URL(req.url, 'http://localhost')

      // ── /stream — fichero local .oroi ────────────────────────────────────
      if (url.pathname === '/stream') {
        const rawPath = url.searchParams.get('path') ?? ''
        if (!rawPath) { res.writeHead(400); res.end('Missing path'); return }

        const filePath = path.resolve(decodeURIComponent(rawPath))
        let fileStats
        try { fileStats = await stat(filePath) }
        catch { res.writeHead(404); res.end('Not found'); return }

        const plainSize = fileStats.size - PREFIX_LEN
        res.setHeader('Content-Type',  'video/mp4')
        res.setHeader('Accept-Ranges', 'bytes')
        res.setHeader('Cache-Control', 'no-store')

        const range = req.headers.range
        if (range) {
          const m = range.match(/bytes=(\d*)-(\d*)/)
          if (!m) { res.writeHead(416); res.end(); return }
          const start = m[1] ? parseInt(m[1], 10) : 0
          const end   = m[2] ? Math.min(parseInt(m[2], 10), plainSize - 1) : plainSize - 1
          if (start > end || start < 0) { res.writeHead(416); res.end(); return }
          res.setHeader('Content-Range',  `bytes ${start}-${end}/${plainSize}`)
          res.setHeader('Content-Length', end - start + 1)
          res.writeHead(206)
          if (req.method === 'HEAD') { res.end(); return }
          const rs = fs.createReadStream(filePath, { start: PREFIX_LEN + start, end: PREFIX_LEN + end })
          trackStream(filePath, rs)
          res.on('close', () => rs.destroy())
          rs.pipe(res)
        } else {
          res.setHeader('Content-Length', plainSize)
          res.writeHead(200)
          if (req.method === 'HEAD') { res.end(); return }
          const rs = fs.createReadStream(filePath, { start: PREFIX_LEN })
          trackStream(filePath, rs)
          res.on('close', () => rs.destroy())
          rs.pipe(res)
        }
        return
      }

      // ── /stream-remote — fichero remoto encriptado (CDN/S3) ───────────────
      if (url.pathname === '/stream-remote') {
        const remoteUrl = decodeURIComponent(url.searchParams.get('url') ?? '')
        if (!remoteUrl) { res.writeHead(400); res.end('Missing url'); return }

        let totalEncrypted
        try { totalEncrypted = await getRemoteSize(remoteUrl) }
        catch (e) {
          console.error('[Stream] getRemoteSize error:', e.message)
          res.writeHead(502); res.end(); return
        }
        if (!totalEncrypted) { res.writeHead(502); res.end('Could not determine remote size'); return }

        const plainSize = totalEncrypted - REMOTE_PREFIX_LEN
        res.setHeader('Content-Type',  'video/mp4')
        res.setHeader('Accept-Ranges', 'bytes')
        res.setHeader('Cache-Control', 'no-store')

        const range = req.headers.range
        if (range) {
          const m = range.match(/bytes=(\d*)-(\d*)/)
          if (!m) { res.writeHead(416); res.end(); return }
          const start = m[1] ? parseInt(m[1], 10) : 0
          const end   = m[2] ? Math.min(parseInt(m[2], 10), plainSize - 1) : plainSize - 1
          if (start > end || start < 0) { res.writeHead(416); res.end(); return }
          res.setHeader('Content-Range',  `bytes ${start}-${end}/${plainSize}`)
          res.setHeader('Content-Length', end - start + 1)
          res.writeHead(206)
          if (req.method === 'HEAD') { res.end(); return }
          await proxyStream(remoteUrl, `bytes=${REMOTE_PREFIX_LEN + start}-${REMOTE_PREFIX_LEN + end}`, res)
        } else {
          res.setHeader('Content-Length', plainSize)
          res.writeHead(200)
          if (req.method === 'HEAD') { res.end(); return }
          await proxyStream(remoteUrl, REMOTE_PREFIX_LEN > 0 ? `bytes=${REMOTE_PREFIX_LEN}-` : null, res)
        }
        return
      }

      res.writeHead(404); res.end()
    })

    server.listen(0, '127.0.0.1', () => { onPort(server.address().port) })
    server.on('error', onError)
  })
}
