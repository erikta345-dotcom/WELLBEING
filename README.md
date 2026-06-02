# oRoi 360° — Wellbeing Desktop App

Electron desktop application for immersive 360° wellbeing video therapy. Designed for care centers: operators log in, select a resident (subuser), and play curated 360° videos with usage analytics sent to the backend.

---

## Stack

| Layer | Technology |
|-------|-----------|
| Desktop runtime | Electron 31 |
| Frontend | React 18 + Vite 5 (electron-vite 2) |
| CSS | Tailwind v4 (CSS-first, no tailwind.config.js) |
| UI components | shadcn-ui (Radix UI primitives) |
| 3D / 360° video | Three.js 0.165 |
| Icons | Lucide React |
| Testing | Vitest 4 (dual env: Node + jsdom) |
| Backend | Laravel/PHP (Docker, separate repo) |
| CDN | AWS CloudFront (`d6xpyia01b0ek.cloudfront.net`) |
| Storage | AWS S3 (`wellbeing-pc-demo`, `eu-west-3`) |
| Build output | NSIS installer + portable `.exe` (electron-builder) |

---

## Project Structure

```
oroi-360/
├── src/
│   ├── main/               # Electron main process (Node.js)
│   │   ├── index.js        # App lifecycle, window, IPC handlers
│   │   ├── streamServer.js # Local HTTP server for video streaming
│   │   ├── utils.js        # API payload helpers, sanitization
│   │   └── __tests__/
│   ├── preload/
│   │   └── index.js        # contextBridge — exposes window.oRoi to renderer
│   └── renderer/
│       ├── index.html      # CSP, Google Fonts, app entry
│       └── src/
│           ├── App.jsx             # Root component, global state
│           ├── categories.js       # Category tree builder
│           ├── components/         # All UI components
│           │   └── ui/             # shadcn base components
│           ├── lib/                # Utilities (i18n, playlists, branding…)
│           └── styles/globals.css  # Tailwind + CSS vars
├── scripts/
│   └── encrypt-video.js    # CLI tool: MP4 → .oroi (adds 9-byte prefix)
├── electron.vite.config.mjs
├── vitest.config.mjs
├── components.json         # shadcn config
└── package.json
```

---

## Prerequisites

- Node.js 20+
- npm 10+
- Git
- (Optional) Docker — for local Laravel backend

---

## Setup

```bash
git clone https://gitlab.com/interns48/oroi_360-wellbeing.git
cd oroi_360-wellbeing
npm install
```

Copy environment file and fill in AWS credentials:

```bash
cp .env.example .env
```

`.env` variables:

```
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
VITE_CDN_BASE=https://d6xpyia01b0ek.cloudfront.net/data/
```

---

## Development

```bash
npm run dev
```

Starts Electron with hot-reload (Vite HMR). DevTools open automatically.
 
  - .exe instalado → app.isPackaged = true → isDev = false → usa https://backend.oroi eu                                                                                                          
  - npm run dev → app.isPackaged = false → isDev = true → usa localhost:8080 
---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev mode with Electron + DevTools |
| `npm run build` | Build renderer artifacts to `out/` |
| `npm test` | Run all tests |
| `npm run test:unit` | Unit tests only (no live API calls) |
| `npm run test:watch` | Watch mode |
| `npm run dist` | Full pipeline: test → build → package `.exe` |
| `npm run encrypt` | Encrypt an MP4 to `.oroi` format |

---

## Architecture

### Electron Security Model

Electron splits the app into two isolated processes:

```
┌─────────────────────────────────────────────────────┐
│  Main Process (Node.js)                             │
│  - File system access                               │
│  - Network requests to backend/S3                   │
│  - IPC handler registration                         │
│  - streamServer (local HTTP for video files)        │
└──────────────────┬──────────────────────────────────┘
                   │ IPC (contextBridge)
┌──────────────────▼──────────────────────────────────┐
│  Renderer Process (Chromium — sandboxed)            │
│  - React UI                                         │
│  - Three.js 360° viewer                             │
│  - NO direct Node/fs access                         │
│  - Calls window.oRoi.* to talk to main              │
└─────────────────────────────────────────────────────┘
```

Context isolation and sandbox are enabled. The renderer never touches the filesystem or network directly.

### Video Streaming

The main process starts a local HTTP server on a dynamic port:

- `GET /stream?file=<path>` — serves `.oroi` files, skipping the 9-byte `oRoi-2018` prefix, with `Range` header support (seek support).
- `GET /stream-remote?url=<cdnUrl>` — proxies CloudFront requests, forwarding `Range` headers.

The renderer's `VideoPlayer360.jsx` uses this port via `window.oRoi.getStreamPort()` to build its video `src`.

### IPC Channels

All renderer→main communication goes through `window.oRoi.*` (defined in `preload/index.js`):

| Method | Channel | Purpose |
|--------|---------|---------|
| `login(creds)` | `api-login` | Authenticate against backend |
| `loadCredentials()` | `load-credentials` | Load OS-encrypted saved credentials |
| `saveCredentials(u,p)` | `save-credentials` | Encrypt and persist credentials |
| `getCategories()` | `api-get-categories` | Root category list |
| `getSubcategories(id)` | `api-get-subcategories` | Children of a category |
| `getVideos(id)` | `api-get-videos` | Videos in a category |
| `downloadVideo(v)` | `download-video` | Download + save `.oroi` file |
| `abortDownload(id)` | `abort-download` | Cancel in-progress download |
| `deleteDownloaded(id)` | `delete-downloaded` | Remove `.oroi` file |
| `listAllDownloaded()` | `list-all-downloaded` | Scan media folder |
| `getS3Url(key)` | `s3-get-url` | Generate S3 presigned URL |
| `recordSession(d)` | `api-record-session` | Start analytics session |
| `updateSession(d)` | `api-update-session` | End analytics session |
| `recordParticipant(d)` | `api-record-participant` | Log watch time |
| `loadPlaylists()` | `load-playlists` | Load playlists from disk |
| `savePlaylists(p)` | `save-playlists` | Persist playlists |
| `setCurrentUser(id)` | `set-current-user` | Switch active user folder |
| `deleteAllContent()` | `delete-all-content` | Wipe all downloaded data |
| `getStreamPort()` | `get-stream-port` | Get local stream server port |
| `getMediaFolder()` | `get-media-folder` | Get media root path |
| `quitApp()` | `quitApp` | Graceful exit |

### File Storage

Downloaded videos are stored per-user:

```
C:\Users\{user}\AppData\Roaming\oRoi\media\{userId}\{categoryId}\{filename}.oroi
```

Playlists are stored as JSON in the same `userData` directory.

### .oroi File Format

`.oroi` files are MP4 containers with a 9-byte magic prefix (`oRoi-2018`) prepended. The stream server strips this prefix before serving. The `scripts/encrypt-video.js` tool converts MP4 → `.oroi`.

---

## Backend API

Base URL: `https://backend.oroi.eu` (dev: `http://localhost:8080`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v2/wellbeing/login` | Authenticate user |
| GET | `/api/oroitv/categories` | Root categories |
| GET | `/api/oroitv/levels/categories` | Subcategories for a level |
| GET | `/api/oroitv/categories/videos` | Videos in a category |
| POST | `/api/v2/sessions/record` | Start session |
| POST | `/api/v2/sessions/update` | End session |
| POST | `/api/v2/participants/record` | Log participant watch time |

---

## Testing

Tests split into two Vitest projects:

```bash
npm test           # run all
npm run test:unit  # skip live tests (no backend/S3 needed)
```

- `src/main/__tests__/` — Node environment (file I/O, IPC logic)
- `src/renderer/src/**/__tests__/` — jsdom environment (React components)
- Live tests (`*.live.test.js`) hit real backend — require running Docker stack

---

## Building for Distribution

```bash
npm run dist
```

Outputs to `dist/`:
- `oRoi-360-Setup-{version}.exe` — NSIS installer
- `oRoi-360-{version}-portable.exe` — standalone portable

App ID: `eu.oroi.360`

---

## Electron Developer Guide

### How IPC Works

Electron's security model forbids the renderer from calling Node APIs directly. All privileged operations go through IPC:

**1. Register handler in main process** (`src/main/index.js`):
```js
ipcMain.handle('my-channel', async (event, arg) => {
  // Node.js code here — fs, net, etc.
  return result;
});
```

**2. Expose in preload** (`src/preload/index.js`):
```js
contextBridge.exposeInMainWorld('oRoi', {
  myMethod: (arg) => ipcRenderer.invoke('my-channel', arg),
});
```

**3. Call from renderer** (any React component):
```js
const result = await window.oRoi.myMethod(arg);
```

### Adding a New IPC Channel

1. Add handler in `src/main/index.js` inside the existing `ipcMain.handle` block pattern.
2. Add the exposed method in `src/preload/index.js` inside `contextBridge.exposeInMainWorld`.
3. Call it from the renderer via `window.oRoi.yourNewMethod()`.
4. Add a unit test in `src/main/__tests__/`.

### Accessing App Paths

In the main process, use Electron's `app` module:

```js
import { app } from 'electron';
app.getPath('userData')   // C:\Users\{user}\AppData\Roaming\oRoi
app.getPath('downloads')  // system downloads folder
```

### Dev vs Production Backend

The backend URL is resolved in `src/main/index.js`:

```js
const API_BASE = isDev ? 'http://localhost:8080' : 'https://backend.oroi.eu'
```

`isDev` is `app.isPackaged === false` — Electron sets this automatically. No manual `NODE_ENV` needed. Running `npm run dev` → dev mode → localhost. Running the installed `.exe` built with `npm run dist` → production URL.

### Debugging

- Main process: DevTools console shows renderer logs. For main process logs, check terminal output.
- In dev mode (`npm run dev`), DevTools open automatically.
- Add `mainWindow.webContents.openDevTools()` to open DevTools programmatically.
- Use `console.log` in main process — output appears in the terminal, not browser console.

### Hot Reload Caveats

- Renderer changes (React components, CSS) — hot-reload via Vite HMR, no restart needed.
- Main process changes (`src/main/`) — requires full restart (`Ctrl+C`, `npm run dev`).
- Preload changes — requires full restart.

### Environment Variables

- `VITE_*` prefixed variables are available in the renderer via `import.meta.env.VITE_*`.
- Non-`VITE_` variables (like AWS keys) are only available in the main process via `process.env.*`.
- Never expose AWS credentials to the renderer.

---

## Branching Strategy

| Branch | Purpose |
|--------|---------|
| `master` | Active development, latest work |
| `dev` | Integration / staging branch |

---

## Key Contacts

- Backend API: `https://backend.oroi.eu`
- CDN: CloudFront distribution `d6xpyia01b0ek`
- GitLab: `https://gitlab.com/interns48/oroi_360-wellbeing`
