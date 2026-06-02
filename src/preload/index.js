import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('oRoi', {
  getStreamPort:       ()           => ipcRenderer.invoke('get-stream-port'),
  getMediaFolder:      ()           => ipcRenderer.invoke('get-media-folder'),
  getApiBase:          ()           => ipcRenderer.invoke('get-api-base'),
  listAllDownloaded:   ()           => ipcRenderer.invoke('list-all-downloaded'),
  deleteDownloaded:    (path)       => ipcRenderer.invoke('delete-downloaded', path),
  apiGetCategories:    ()           => ipcRenderer.invoke('api-get-categories'),
  apiGetSubcategories: (levelId)    => ipcRenderer.invoke('api-get-subcategories', levelId),
  apiGetVideos:        (categoryId) => ipcRenderer.invoke('api-get-videos', categoryId),
  s3GetUrl:            (key)        => ipcRenderer.invoke('s3-get-url', key),
  downloadVideo:       (params)     => ipcRenderer.invoke('download-video', params),
  cancelDownload:      (videoId)    => ipcRenderer.invoke('abort-download', videoId),
  getActiveDownloads:  ()           => ipcRenderer.invoke('get-active-downloads'),
  onDownloadProgress:  (cb)         => {
    const handler = (_, data) => cb(data)
    ipcRenderer.on('download-progress', handler)
    return () => ipcRenderer.removeListener('download-progress', handler)
  },
  recordSession:       (params)     => ipcRenderer.invoke('api-record-session', params),
  updateSession:       (params)     => ipcRenderer.invoke('api-update-session', params),
  recordParticipant:   (params)     => ipcRenderer.invoke('api-record-participant', params),
  setCurrentUser:      (userId)     => ipcRenderer.invoke('set-current-user', userId),
  login:               (creds)      => ipcRenderer.invoke('api-login', creds),
  loadCredentials:     ()           => ipcRenderer.invoke('load-credentials'),
  saveCredentials:     (creds)      => ipcRenderer.invoke('save-credentials', creds),
  loadPlaylists:       (userId)     => ipcRenderer.invoke('load-playlists', userId),
  savePlaylists:       (userId, playlists) => ipcRenderer.invoke('save-playlists', { userId, playlists }),
  deleteAllContent:    ()           => ipcRenderer.invoke('delete-all-content'),
  quitApp:             ()           => ipcRenderer.invoke('quit-app'),
  confirmClose:        ()           => ipcRenderer.invoke('confirm-close'),
  onCloseRequested:    (cb)         => {
    ipcRenderer.removeAllListeners('app-close-requested')
    const handler = () => cb()
    ipcRenderer.on('app-close-requested', handler)
    return () => ipcRenderer.removeListener('app-close-requested', handler)
  },
})
