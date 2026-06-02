import { app, BrowserWindow, ipcMain, safeStorage } from 'electron'
import { randomUUID } from 'crypto'
import { join, dirname } from 'path'
import dotenv from 'dotenv'
import { readFileSync, writeFileSync } from 'fs'
import { readdir, stat, mkdir, unlink, open, rm } from 'fs/promises'
import { exec } from 'child_process'
import { createStreamServer, closeStreamsForPath } from './streamServer.js'
import { sanitizeName, localNow, sendParticipantStats, sendSessionStats } from './utils.js'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const isDev = !app.isPackaged
dotenv.config({
  path: isDev
    ? join(process.cwd(), '.env')
    : join(dirname(process.execPath), '.env'),
})

app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// Fuerza decode de vídeo por software para que WebGL pueda leer los frames (evita DXVA)
app.commandLine.appendSwitch('disable-accelerated-video-decode')
app.commandLine.appendSwitch('disable-gpu-memory-buffer-video-frames')

let streamPort = 0
let mainWindow = null
let closingConfirmed = false
let deviceId = null

const DEVICE_ID_PATH = join(app.getPath('userData'), 'device-id.json')

function getOrCreateDeviceId() {
  try { return JSON.parse(readFileSync(DEVICE_ID_PATH, 'utf8')).id }
  catch {
    const hex = randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    const id = `WB-${hex}-PC`
    writeFileSync(DEVICE_ID_PATH, JSON.stringify({ id }))
    return id
  }
}

const CATEGORY_IDS = [
  'viajes', 'street-view', 'naturaleza', 'animales', 'relajacion',
  'musica-artes', 'cultura', 'experiencias', 'cognicion',
  'juego-grupo', 'videos-preguntas', 'esenciales',
]

// ── Carpeta oculta de medios ──────────────────────────────────────────────────

let currentUserId = 'shared'

function getMediaFolder() {
  return join(app.getPath('appData'), 'oRoi', 'media', String(currentUserId))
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
    frame: false,
    show: false,
    webPreferences: {
      preload:          join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration:  false,
      sandbox:          true,
    },
  })

  mainWindow.once('ready-to-show', () => { mainWindow.maximize(); mainWindow.show() })

  mainWindow.on('close', (e) => {
    if (closingConfirmed) return
    e.preventDefault()
    mainWindow.webContents.send('app-close-requested')
  })

  if (isDev) {
    await mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    await mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  deviceId = getOrCreateDeviceId()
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

// ── S3 config ────────────────────────────────────────────────────────────────

const downloadAborts = new Map()
const activeDownloadMeta = new Map() // videoId → { path, name }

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

const API_BASE    = isDev ? 'http://localhost:8080' : 'https://backend.oroi.eu'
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

const CREDS_PATH = join(app.getPath('userData'), 'saved-login.json')

ipcMain.handle('load-credentials', () => {
  try {
    const { u, p } = JSON.parse(readFileSync(CREDS_PATH, 'utf8'))
    const password = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(Buffer.from(p, 'base64'))
      : p
    return { username: u, password }
  } catch {
    return null
  }
})

ipcMain.handle('save-credentials', (_, { username, password }) => {
  try {
    const p = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(password).toString('base64')
      : password
    writeFileSync(CREDS_PATH, JSON.stringify({ u: username, p }))
  } catch (e) {
    console.error('[Auth] save credentials:', e.message)
  }
})

ipcMain.handle('quit-app', () => app.quit())
ipcMain.handle('confirm-close', () => {
  if (!mainWindow) return
  closingConfirmed = true
  mainWindow.destroy()
})

ipcMain.handle('delete-all-content', async () => {
  try {
    const mediaRoot = join(app.getPath('appData'), 'oRoi', 'media')
    await rm(mediaRoot, { recursive: true, force: true })
    await mkdir(mediaRoot, { recursive: true })
    const userData = app.getPath('userData')
    const entries = await readdir(userData)
    await Promise.all(
      entries.filter(e => e.startsWith('playlists-') && e.endsWith('.json'))
             .map(e => unlink(join(userData, e)).catch(() => {}))
    )
    return { ok: true }
  } catch (e) {
    console.error('[Content] delete-all:', e.message)
    return { ok: false, error: e.message }
  }
})

ipcMain.handle('load-playlists', (_, userId) => {
  try {
    return JSON.parse(readFileSync(join(app.getPath('userData'), `playlists-${userId}.json`), 'utf8'))
  } catch { return [] }
})

ipcMain.handle('save-playlists', (_, { userId, playlists }) => {
  try {
    writeFileSync(join(app.getPath('userData'), `playlists-${userId}.json`), JSON.stringify(playlists))
  } catch (e) {
    console.error('[Playlists] save:', e.message)
  }
})

ipcMain.handle('set-current-user', async (_, userId) => {
  currentUserId = String(userId)
  await ensureMediaFolders()
})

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

ipcMain.handle('api-record-session', async (_, { customerId, centroId, subusuarioId }) => {
  try {
    return await sendSessionStats(apiFetch, { customerId, centroId, subusuarioId, deviceId, startedAt: localNow() })
  } catch (e) {
    console.error('[API] recordSession:', e.message)
    return null
  }
})

ipcMain.handle('api-update-session', async (_, { sessionId }) => {
  try {
    return await apiFetch('/api/v2/sessions/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id:       sessionId,
        ended_at: localNow(),
      }),
    })
  } catch (e) {
    console.error('[API] updateSession:', e.message)
    return null
  }
})

ipcMain.handle('api-record-participant', async (_, params) => {
  try {
    return await sendParticipantStats(apiFetch, params)
  } catch (e) {
    console.error('[API] recordParticipant:', e.message)
    return null
  }
})

ipcMain.handle('list-all-downloaded', async () => {
  const media = getMediaFolder()
  let entries
  try { entries = await readdir(media, { withFileTypes: true }) }
  catch { return [] }
  const dirs = []
  for (const e of entries) { if (e.isDirectory()) dirs.push(e.name) }
  const all = await Promise.all(dirs.map(id => scanFolder(join(media, id), id)))

  const activeByPath = new Map()
  for (const [videoId, meta] of activeDownloadMeta) activeByPath.set(meta.path, String(videoId))

  return all.flat().map(v => {
    const dvid = activeByPath.get(v.path)
    return dvid !== undefined ? { ...v, downloading: true, downloadVideoId: dvid } : v
  })
})

ipcMain.handle('download-video', async (event, { url, categoryId, videoId, videoName }) => {
  const controller = new AbortController()
  downloadAborts.set(videoId, controller)

  const destDir = join(getMediaFolder(), String(categoryId))
  await mkdir(destDir, { recursive: true })
  const destPath = join(destDir, `${sanitizeName(videoName ?? String(videoId))}.oroi`)

  activeDownloadMeta.set(videoId, { path: destPath, name: videoName ?? String(videoId) })
  event.sender.send('download-progress', { videoId, progress: 0, bytesWritten: 0, totalBytes: 0, path: destPath })

  try {
    const head = await fetch(url, { method: 'HEAD', signal: controller.signal })
    const totalBytes = head.ok ? parseInt(head.headers.get('content-length') ?? '0', 10) : 0

    const resp = await fetch(url, { signal: controller.signal })
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` }

    const fh = await open(destPath, 'w')
    try {
      await fh.write(OROI_PREFIX, 0, OROI_PREFIX.length, 0)
      const reader = resp.body.getReader()
      let pos = OROI_PREFIX.length
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        await fh.write(value, 0, value.length, pos)
        pos += value.length
        const videoBytes = pos - OROI_PREFIX.length
        event.sender.send('download-progress', {
          videoId,
          progress:     totalBytes > 0 ? Math.min(99, Math.round((videoBytes / totalBytes) * 100)) : -1,
          bytesWritten: videoBytes,
          totalBytes,
          path:         destPath,
        })
      }
      activeDownloadMeta.delete(videoId)
      const finalBytes = pos - OROI_PREFIX.length
      event.sender.send('download-progress', { videoId, progress: 100, bytesWritten: finalBytes, totalBytes, path: destPath })
      return { ok: true, path: destPath }
    } finally {
      fh.close().catch(e => console.error('[Download] close error:', e))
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
    activeDownloadMeta.delete(videoId)
  }
})

ipcMain.handle('abort-download', (_, videoId) => {
  const controller = downloadAborts.get(videoId)
  if (controller) controller.abort()
  return { ok: true }
})

ipcMain.handle('get-active-downloads', () => {
  const result = {}
  for (const [id, meta] of activeDownloadMeta) result[id] = { ...meta, progress: 0 }
  return result
})

ipcMain.handle('delete-downloaded', async (_, filePath) => {
  try {
    await closeStreamsForPath(filePath)
    await unlink(filePath)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e.message }
  }
})
