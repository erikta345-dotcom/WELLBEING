import 'dotenv/config'
import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { readdir, stat, mkdir, unlink, open } from 'fs/promises'
import { exec } from 'child_process'
import { createStreamServer } from './streamServer.js'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// Fuerza decode de vídeo por software para que WebGL pueda leer los frames (evita DXVA)
app.commandLine.appendSwitch('disable-accelerated-video-decode')
app.commandLine.appendSwitch('disable-gpu-memory-buffer-video-frames')

const isDev = !app.isPackaged
let streamPort = 0
let mainWindow = null

const CATEGORY_IDS = [
  'viajes', 'street-view', 'naturaleza', 'animales', 'relajacion',
  'musica-artes', 'cultura', 'experiencias', 'cognicion',
  'juego-grupo', 'videos-preguntas', 'esenciales',
]

// ── Carpeta oculta de medios ──────────────────────────────────────────────────

function getMediaFolder() {
  return join(app.getPath('appData'), 'oRoi', 'media')
}

function getCategoryFolder(categoryId) {
  return join(getMediaFolder(), categoryId)
}

async function ensureMediaFolders() {
  const media = getMediaFolder()
  await mkdir(media, { recursive: true })

  // Crear subcarpeta por categoría
  await Promise.all(CATEGORY_IDS.map(id => mkdir(join(media, id), { recursive: true })))

  // Ocultar carpeta raíz oRoi en Windows
  if (process.platform === 'win32') {
    const parent = join(app.getPath('appData'), 'oRoi')
    exec(`attrib +h "${parent}"`, (err) => { if (err) console.error('[Main] attrib:', err.message) })
  }
}

// ── Ventana ───────────────────────────────────────────────────────────────────

async function createWindow() {
  mainWindow = new BrowserWindow({
    width:      1280,
    height:     800,
    minWidth:   1024,
    minHeight:  600,
    backgroundColor: '#0a0a0a',
    show: false,
    webPreferences: {
      preload:          join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration:  false,
      sandbox:          true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())

  if (isDev) {
    await mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    await mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  try {
    streamPort = await createStreamServer()
    await ensureMediaFolders()
  } catch (err) {
    console.error('[Main] Startup error:', err)
    app.quit()
    return
  }

  await createWindow()
  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ── Helpers ───────────────────────────────────────────────────────────────────

async function scanFolder(folder, categoryId) {
  try {
    const entries = await readdir(folder)
    const videos  = await Promise.all(
      entries
        .filter(e => e.toLowerCase().endsWith('.oroi'))
        .map(async name => {
          const full = join(folder, name)
          const s    = await stat(full)
          return {
            id:         name,
            name:       name.replace(/\.oroi$/i, '').replace(/_/g, ' '),
            path:       full,
            size:       s.size,
            downloaded: true,
            categoryId,
          }
        })
    )
    return videos
  } catch {
    return []
  }
}

// ── S3 config ────────────────────────────────────────────────────────────────

function sanitizeName(name) {
  return (name ?? '').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_').trim().slice(0, 80) || 'video'
}

const downloadAborts = new Map()

const CHUNK_COUNT = 4

async function fetchChunk(url, fh, start, end, signal, onProgress) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    if (attempt > 0) await new Promise(r => setTimeout(r, 500))
    try {
      const resp = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, signal })
      if (!resp.ok && resp.status !== 206) throw new Error(`HTTP ${resp.status}`)
      const reader = resp.body.getReader()
      let pos = start
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        await fh.write(value, 0, value.length, OROI_PREFIX.length + pos)
        pos += value.length
        onProgress(value.length)
      }
      return
    } catch (e) {
      if (e.name === 'AbortError') throw e
      if (attempt === 2) throw e
    }
  }
}

async function downloadChunked(url, destPath, videoId, event, userSignal) {
  const head = await fetch(url, { method: 'HEAD', signal: userSignal })
  if (!head.ok) return { ok: false, error: `HTTP ${head.status}` }
  const totalSize = parseInt(head.headers.get('content-length') ?? '0', 10)
  if (!totalSize) return null  // server won't tell us size — fall back to single-stream

  const localCtrl = new AbortController()
  userSignal.addEventListener('abort', () => localCtrl.abort(), { once: true })

  const fh = await open(destPath, 'w')
  try {
    const chunkSize = Math.ceil(totalSize / CHUNK_COUNT)
    let downloaded = 0

    await Promise.all(
      Array.from({ length: CHUNK_COUNT }, (_, i) => {
        const start = i * chunkSize
        const end   = Math.min(start + chunkSize - 1, totalSize - 1)
        return fetchChunk(url, fh, start, end, localCtrl.signal, bytes => {
          downloaded += bytes
          event.sender.send('download-progress', {
            videoId,
            progress: Math.round((downloaded / totalSize) * 100),
          })
        }).catch(err => { localCtrl.abort(); throw err })
      })
    )
    return { ok: true, path: destPath }
  } finally {
    await fh.close()
  }
}

const S3_BUCKET = 'wellbeing-pc-demo'
const S3_REGION = 'eu-west-3'
const s3Client  = new S3Client({
  region: S3_REGION,
  credentials: {
    accessKeyId:     process.env.AWS_ACCESS_KEY_ID     ?? '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
  },
})

// ── API config ────────────────────────────────────────────────────────────────

const API_BASE    = 'http://localhost:8080'
const API_USER_ID = 1
const API_LANG    = 'es'

async function apiFetch(path, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const r = await fetch(`${API_BASE}${path}`, { signal: controller.signal, ...options })
    if (!r.ok) throw new Error(`API ${r.status}: ${path}`)
    return r.json()
  } finally {
    clearTimeout(timer)
  }
}

// ── IPC ──────────────────────────────────────────────────────────────────────

ipcMain.handle('get-stream-port', () => streamPort)
ipcMain.handle('get-media-folder', () => getMediaFolder())
ipcMain.handle('get-api-base',    () => API_BASE)

ipcMain.handle('api-login', async (_, { username, password, language }) => {
  try {
    const data = await apiFetch('/api/v2/wellbeing/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, language: language ?? 'es', app_serial: 'oroi-360' }),
    })
    if (typeof data !== 'object' || data === null) return { ok: false, error: 'invalid_credentials' }
    return { ok: true, user: data }
  } catch (e) {
    console.error('[API] login:', e.message)
    return { ok: false, error: e.message }
  }
})

//  Conecttion to the S3 server with credentials
ipcMain.handle('s3-get-url', async (_, key) => {
  try {
    const cmd = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key })
    return await getSignedUrl(s3Client, cmd, { expiresIn: 3600 })
  } catch (e) {
    console.error('[S3] presign error:', e.message)
    return null
  }
})

// Categorías raíz (solo WB: las que tienen campo level)
ipcMain.handle('api-get-categories', async () => {
  try {
    const all = await apiFetch(`/api/oroitv/categories?userId=${API_USER_ID}&language=${API_LANG}`)
    return all.filter(c => c.level !== undefined)
  } catch (e) {
    console.error('[API] getCategories:', e.message)
    return []
  }
})

// Subcategorías de un nivel (level:true)
ipcMain.handle('api-get-subcategories', async (_, levelId) => {
  try {
    return await apiFetch(`/api/oroitv/levels/categories?id=${levelId}&language=${API_LANG}`)
  } catch (e) {
    console.error('[API] getSubcategories:', e.message)
    return []
  }
})

// Vídeos de una categoría hoja (level:false)
ipcMain.handle('api-get-videos', async (_, categoryId) => {
  try {
    return await apiFetch(`/api/oroitv/categories/videos?id=${categoryId}&language=${API_LANG}`)
  } catch (e) {
    console.error('[API] getVideos:', e.message)
    return []
  }
})

ipcMain.handle('list-all-downloaded', async () => {
  const media = getMediaFolder()
  let entries
  try { entries = await readdir(media, { withFileTypes: true }) }
  catch { return [] }
  const dirs = entries.filter(e => e.isDirectory()).map(e => e.name)
  const all = await Promise.all(dirs.map(id => scanFolder(join(media, id), id)))
  return all.flat()
})

ipcMain.handle('download-video', async (event, { url, categoryId, videoId, videoName }) => {
  const controller = new AbortController()
  downloadAborts.set(videoId, controller)

  const destDir = join(getMediaFolder(), String(categoryId))
  await mkdir(destDir, { recursive: true })
  const destPath = join(destDir, `${sanitizeName(videoName ?? String(videoId))}.oroi`)

  try {
    const result = await downloadChunked(url, destPath, videoId, event, controller.signal)
    if (result) return result

    // Fallback: server didn't send Content-Length — single stream
    const resp = await fetch(url, { signal: controller.signal })
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` }
    const fh = await open(destPath, 'w')
    try {
      const reader = resp.body.getReader()
      let pos = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        await fh.write(value, 0, value.length, pos)
        pos += value.length
      }
      return { ok: true, path: destPath }
    } finally {
      await fh.close()
    }
  } catch (e) {
    if (controller.signal.aborted) {
      try { await unlink(destPath) } catch {}
      return { ok: false, cancelled: true }
    }
    console.error('[Download] error:', e.message)
    try { await unlink(destPath) } catch {}
    return { ok: false, error: e.message }
  } finally {
    downloadAborts.delete(videoId)
  }
})

ipcMain.handle('abort-download', (_, videoId) => {
  const controller = downloadAborts.get(videoId)
  if (controller) controller.abort()
  return { ok: true }
})

ipcMain.handle('delete-downloaded', async (_, filePath) => {
  try {
    await unlink(filePath)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e.message }
  }
})
