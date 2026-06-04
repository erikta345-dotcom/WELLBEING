import { useState, useEffect, useRef, useCallback } from 'react'
import { buildCategoriesFromSet } from './categories'
import TopBar            from './components/TopBar'
import CategoryGrid      from './components/CategoryGrid'
import NavGrid           from './components/NavGrid'
import VideoGrid         from './components/VideoGrid'
import DownloadedList    from './components/DownloadedList'
import VideoPlayer360    from './components/VideoPlayer360'
import PlayerControls    from './components/PlayerControls'
import LoginScreen       from './components/LoginScreen'
import SubuserPicker     from './components/SubuserPicker'
import AddToPlaylistModal from './components/AddToPlaylistModal'
import NowPlayingQueue   from './components/NowPlayingQueue'
import { Button } from '@/components/ui/button'
import { cdnUrl } from '@/lib/utils'
import { applyBranding } from '@/lib/branding'
import { norm, findLocal as findLocalNode } from '@/lib/treeUtils'
import { calcGameTime } from '@/lib/watchTime'
import { useT } from '@/lib/i18n'
import { addVideoToPlaylist, addAllToPlaylist, createPlaylist } from '@/lib/playlists'

function loadFavorites() {
  try { return JSON.parse(localStorage.getItem('oroi-favorites') || '{}') }
  catch { return {} }
}

function loadPlaylists(userId) {
  return window.oRoi.loadPlaylists(userId)
}

function findLocal(name, nodes = []) {
  return findLocalNode(name, nodes)
}

export default function App() {
  const { t } = useT()
  const [user,           setUser]           = useState(null)
  const [savedCreds,     setSavedCreds]     = useState(undefined)
  const [streamPort,     setStreamPort]     = useState(null)
  const [navStack,       setNavStack]       = useState([])
  const [categories,     setCategories]     = useState([])
  const [showDownloaded, setShowDownloaded] = useState(false)
  const [downloadedTab,  setDownloadedTab]  = useState('videos')
  const [currentVideo,   setCurrentVideo]   = useState(null)
  const [isPlaying,      setIsPlaying]      = useState(false)
  const [autoRotate,     setAutoRotate]     = useState(true)
  const [confirmStop,    setConfirmStop]    = useState(false)
  const [confirmQuit,    setConfirmQuit]    = useState(false)
  const [videoTime,      setVideoTime]      = useState({ currentTime: 0, duration: 0 })
  const [favorites,      setFavorites]      = useState(loadFavorites)
  const [showControls,   setShowControls]   = useState(false)
  const [volume,         setVolume]         = useState(1)
  const [currentSubuser,    setCurrentSubuser]    = useState(null)
  const [showSubuserPicker, setShowSubuserPicker] = useState(false)
  const [playlists,          setPlaylists]          = useState([])
  const [activePlaylistId,   setActivePlaylistId]   = useState(null)
  const [playlistIndex,      setPlaylistIndex]      = useState(0)
  const [addToPlaylistVideo, setAddToPlaylistVideo] = useState(null)
  const [addAllVideos,       setAddAllVideos]       = useState(null)
  const [playlistToast,      setPlaylistToast]      = useState(null)
  const [showQueue,          setShowQueue]          = useState(false)
  const controlsTimer      = useRef(null)
  const playerRef          = useRef(null)
  const watchStartRef      = useRef(null)
  const elapsedWatchRef    = useRef(0)
  const sessionIdRef       = useRef(null)
  const playlistToastTimer = useRef(null)
  const playlistUserIdRef  = useRef(null)

  function saveAndSetPlaylists(updater) {
    setPlaylists(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (playlistUserIdRef.current) {
        window.oRoi.savePlaylists(playlistUserIdRef.current, next)
      }
      return next
    })
  }

  const handlePlayerClick = useCallback(() => {
    setShowControls(true)
    clearTimeout(controlsTimer.current)
    controlsTimer.current = setTimeout(() => setShowControls(false), 3000)
  }, [])

  useEffect(() => {
    window.oRoi.getStreamPort().then(setStreamPort)
    window.oRoi.loadCredentials().then(creds => setSavedCreds(creds ?? null))
    return window.oRoi.onCloseRequested(() => setConfirmQuit(true))
  }, [])

  function toggleFavorite(id) {
    setFavorites(prev => {
      const next = { ...prev, [id]: !prev[id] }
      localStorage.setItem('oroi-favorites', JSON.stringify(next))
      return next
    })
  }

  async function navigate(node) {
    let enriched = { ...node }
    if (node.level === true && !enriched.children?.length) {
      try {
        const raw = await window.oRoi.apiGetSubcategories(node.id)
        const children = raw.map(c => {
          const local = findLocal(c.name, categories)
          return { ...c, flag: local?.flag ?? c.flag, icon: local?.icon ?? c.icon }
        })
        enriched.children = children
      } catch (e) {
        console.warn('Fallback API failed, using static if available')
      }
    }
    setNavStack(prev => [...prev, enriched])
    setShowDownloaded(false)
  }

  function goBack() {
    if (showDownloaded) { setShowDownloaded(false); return }
    setNavStack(prev => prev.slice(0, -1))
  }

  function goHome() {
    setNavStack([])
    setShowDownloaded(false)
  }

  function openDownloaded() {
    setShowDownloaded(true)
    setDownloadedTab('videos')
  }

  function openPlaylists() {
    setShowDownloaded(true)
    setDownloadedTab('playlists')
  }

  function playPlaylist(playlist, startIndex = 0) {
    setActivePlaylistId(playlist.id)
    setPlaylistIndex(startIndex)
    setShowDownloaded(false)
    playVideo(playlist.videos[startIndex])
  }

  function handleAddVideoToPlaylist(playlistId) {
    if (!addToPlaylistVideo) return
    const pl = playlists.find(p => p.id === playlistId)
    const vName = addToPlaylistVideo.name
    saveAndSetPlaylists(prev => addVideoToPlaylist(prev, playlistId, addToPlaylistVideo))
    setAddToPlaylistVideo(null)
    clearTimeout(playlistToastTimer.current)
    setPlaylistToast({ video: vName, playlist: pl?.name ?? '' })
    playlistToastTimer.current = setTimeout(() => setPlaylistToast(null), 2500)
  }

  function handleAddAllToPlaylist(playlistId) {
    if (!addAllVideos) return
    const pl = playlists.find(p => p.id === playlistId)
    const count = addAllVideos.length
    saveAndSetPlaylists(prev => addAllToPlaylist(prev, playlistId, addAllVideos))
    setAddAllVideos(null)
    clearTimeout(playlistToastTimer.current)
    setPlaylistToast({ count, playlist: pl?.name ?? '' })
    playlistToastTimer.current = setTimeout(() => setPlaylistToast(null), 2500)
  }

  function createPlaylistAndAdd(name) {
    const video = addToPlaylistVideo
    const videos = addAllVideos
    saveAndSetPlaylists(prev => createPlaylist(prev, name, video ?? null))
    if (videos) {
      saveAndSetPlaylists(prev => {
        const newPl = prev[prev.length - 1]
        return addAllToPlaylist(prev, newPl.id, videos)
      })
    }
    setAddToPlaylistVideo(null)
    setAddAllVideos(null)
    clearTimeout(playlistToastTimer.current)
    const addedCount = videos?.length ?? (video ? 1 : 0)
    setPlaylistToast({ created: name, count: addedCount })
    playlistToastTimer.current = setTimeout(() => setPlaylistToast(null), 2800)
  }

  function playVideo(video) {
    if (!streamPort) return
    let url
    if (video.path) {
      url = `http://127.0.0.1:${streamPort}/stream?path=${encodeURIComponent(video.path)}`
    } else if (video.video_path || video.url) {
      const cdnSrc = video.url ?? cdnUrl(video.video_path)
      url = `http://127.0.0.1:${streamPort}/stream-remote?url=${encodeURIComponent(cdnSrc)}`
    } else {
      return
    }
    elapsedWatchRef.current = 0
    watchStartRef.current = Date.now()
    setCurrentVideo({ ...video, url })
    setIsPlaying(true)
    setAutoRotate(false)
    setShowControls(false)
  }

  function handleVideoEnded(duration) {
    const gameTime = calcGameTime(elapsedWatchRef.current, watchStartRef.current)
    elapsedWatchRef.current = 0
    watchStartRef.current = null
    if (currentVideo?.id && gameTime > 0) {
      window.oRoi.recordParticipant({
        customerId:   user.id,
        centroId:     user.centro_id,
        videoId:      currentVideo.id,
        subusuarioId: currentSubuser?.id ?? 0,
        gameTime,
        setId:        user.set?.id,
      })
    }
    if (activePlaylistId) {
      const pl = playlists.find(p => p.id === activePlaylistId)
      const nextIdx = playlistIndex + 1
      if (pl && nextIdx < pl.videos.length) {
        setPlaylistIndex(nextIdx)
        playVideo(pl.videos[nextIdx])
        return
      } else {
        setActivePlaylistId(null)
        setPlaylistIndex(0)
        setShowQueue(false)
      }
    }
    setIsPlaying(false)
    setCurrentVideo(null)
  }

  function togglePlayPause() {
    if (isPlaying) {
      if (watchStartRef.current !== null) {
        elapsedWatchRef.current += (Date.now() - watchStartRef.current) / 1000
        watchStartRef.current = null
      }
      setIsPlaying(false)
    } else {
      watchStartRef.current = Date.now()
      setIsPlaying(true)
    }
  }

  function handleStop() {
    if (isPlaying) { setConfirmStop(true); return }
    doStop()
  }

  function doStop() {
    setConfirmStop(false)
    const gameTime = calcGameTime(elapsedWatchRef.current, watchStartRef.current)
    elapsedWatchRef.current = 0
    watchStartRef.current = null
    if (currentVideo?.id && gameTime > 0) {
      window.oRoi.recordParticipant({
        customerId:   user.id,
        centroId:     user.centro_id,
        videoId:      currentVideo.id,
        subusuarioId: currentSubuser?.id ?? 0,
        gameTime,
        setId:        user.set?.id,
      })
    }
    setActivePlaylistId(null)
    setPlaylistIndex(0)
    setShowQueue(false)
    setIsPlaying(false)
    setCurrentVideo(null)
  }

  async function handleLogin(userData, creds) {
    if (creds) setSavedCreds(creds)
    applyBranding(userData.company)
    await window.oRoi.setCurrentUser(userData.id)
    if (userData.set) {
      const apiCats = buildCategoriesFromSet(userData.set)
      if (apiCats.length > 0) setCategories(apiCats)
    }
    playlistUserIdRef.current = userData.id
    setPlaylists(await loadPlaylists(userData.id))
    setUser(userData)
    setCurrentSubuser(null)
    setShowSubuserPicker(true)
  }

  async function startSession(userData, subusuarioId) {
    if (sessionIdRef.current) {
      window.oRoi.updateSession({ sessionId: sessionIdRef.current })
    }
    const session = await window.oRoi.recordSession({
      customerId:   userData.id,
      centroId:     userData.centro_id,
      subusuarioId: subusuarioId ?? 0,
    })
    sessionIdRef.current = session?.id ?? null
  }

  function handlePickSubuser(sub) {
    setCurrentSubuser(sub)
    setShowSubuserPicker(false)
    startSession(user, sub.id)
  }

  function handleSkipSubuser() {
    setCurrentSubuser(null)
    setShowSubuserPicker(false)
    startSession(user, 0)
  }

  function handleLogout() {
    if (sessionIdRef.current) {
      window.oRoi.updateSession({ sessionId: sessionIdRef.current })
      sessionIdRef.current = null
    }
    if (playlistUserIdRef.current) window.oRoi.savePlaylists(playlistUserIdRef.current, playlists)
    playlistUserIdRef.current = null
    setUser(null)
    setCategories([])
    setNavStack([])
    setShowDownloaded(false)
    setCurrentVideo(null)
    setIsPlaying(false)
    setActivePlaylistId(null)
    setPlaylistIndex(0)
    setShowQueue(false)
    setConfirmStop(false)
  }

  const quitModal = confirmQuit ? (
    <div className="stop-overlay" role="presentation" onClick={() => setConfirmQuit(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmQuit(false) }}>
      <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <p className="stop-dialog__title">{t('confirm_quit_title')}</p>
        <div className="stop-dialog__actions">
          <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmQuit(false)}>
            {t('confirm_quit_cancel')}
          </button>
          <button type="button" className="stop-btn stop-btn--confirm" onClick={() => window.oRoi.confirmClose()}>
            {t('confirm_quit_exit')}
          </button>
        </div>
      </div>
    </div>
  ) : null

  if (!user) {
    if (savedCreds === undefined) return null
    return <>{<LoginScreen onLogin={handleLogin} initialUsername={savedCreds?.username ?? ''} initialPassword={savedCreds?.password ?? ''} />}{quitModal}</>
  }

  if (showSubuserPicker) {
    return (
      <>
        <SubuserPicker
          subusuarios={user.subusuarios ?? []}
          current={currentSubuser}
          onSelect={handlePickSubuser}
          onSkip={handleSkipSubuser}
          canCancel={currentSubuser !== null}
        />
        {quitModal}
      </>
    )
  }

  const isInPlayer  = currentVideo !== null
  const currentNode = navStack.length > 0 ? navStack[navStack.length - 1] : null

  const playlistProps = {
    playlists,
    onAddToPlaylist:  (v) => setAddToPlaylistVideo(v),
    onAddAllPicker:   (vs) => setAddAllVideos(vs),
    onPlaylistsChange: saveAndSetPlaylists,
    onPlayPlaylist:   playPlaylist,
  }

  const sharedGridProps = {
    favorites,
    onToggleFavorite:  toggleFavorite,
    onBack:            goBack,
    onDownloaded:      openDownloaded,
    onPlaylists:       openPlaylists,
    onLogout:          handleLogout,
    onQuit:            () => window.oRoi.quitApp(),
    onSwitchSubuser:   () => setShowSubuserPicker(true),
    currentSubuser,
  }

  const videoUrl = currentVideo?.url ?? null

  return (
    <div className="app">
      {/* TopBar solo en la vista "Descargados" */}
      {!isInPlayer && showDownloaded && (
        <TopBar
          view="downloaded"
          canGoBack
          onHome={goHome}
          onBack={goBack}
          onDownloaded={openDownloaded}
          breadcrumb={[]}
        />
      )}

      {/* Home — grid de categorías */}
      {!isInPlayer && !showDownloaded && navStack.length === 0 && (
        <CategoryGrid
          categories={categories}
          onSelect={navigate}
          {...sharedGridProps}
        />
      )}

      {/* Nivel intermedio — subcategorías */}
      {!isInPlayer && !showDownloaded && currentNode?.children?.length > 0 && (
        <NavGrid
          items={currentNode.children}
          onSelect={navigate}
          onHome={goHome}
          {...sharedGridProps}
        />
      )}

      {/* Nivel hoja — vídeos */}
      {!isInPlayer && !showDownloaded && currentNode && !currentNode.children?.length && (currentNode.video_count ?? 1) > 0 && (
        <VideoGrid
          categoryId={currentNode.id}
          videos={currentNode.videos?.length ? currentNode.videos : undefined}
          onPlay={playVideo}
          onHome={goHome}
          onAddToPlaylist={(v) => setAddToPlaylistVideo(v)}
          {...sharedGridProps}
        />
      )}
      {!isInPlayer && !showDownloaded && currentNode && !currentNode.children?.length && (currentNode.video_count ?? 1) === 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '400px', color: 'var(--color-dim)' }}>
          Sin vídeos
        </div>
      )}

      {/* Descargados */}
      {!isInPlayer && showDownloaded && (
        <DownloadedList
          onPlay={playVideo}
          categories={categories}
          tab={downloadedTab}
          onTabChange={setDownloadedTab}
          {...playlistProps}
        />
      )}

      {/* Reproductor 360° */}
      {isInPlayer && videoUrl && (
        <>
          <VideoPlayer360
            ref={playerRef}
            url={videoUrl}
            isPlaying={isPlaying}
            autoRotate={autoRotate}
            volume={volume}
            loop={currentVideo?.loop ?? false}
            onTimeUpdate={setVideoTime}
            onEnded={handleVideoEnded}
            onPlayerClick={handlePlayerClick}
          />
          <PlayerControls
            isPlaying={isPlaying}
            autoRotate={autoRotate}
            volume={volume}
            videoName={currentVideo?.name}
            currentTime={videoTime.currentTime}
            duration={videoTime.duration}
            onPlayPause={togglePlayPause}
            onToggleAutoRotate={() => setAutoRotate(r => !r)}
            onVolumeChange={setVolume}
            onSeek={s => playerRef.current?.seekTo(s)}
            onStop={handleStop}
            visible={showControls}
            hasQueue={Boolean(activePlaylistId)}
            showQueue={showQueue}
            onToggleQueue={() => setShowQueue(v => !v)}
          />
          {activePlaylistId && (
            <NowPlayingQueue
              playlist={playlists.find(p => p.id === activePlaylistId)}
              index={playlistIndex}
              visible={showQueue}
              onJump={i => { setPlaylistIndex(i); playVideo(playlists.find(p => p.id === activePlaylistId).videos[i]) }}
              onExit={() => setShowQueue(false)}
            />
          )}
        </>
      )}

      {confirmStop && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmStop(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmStop(false) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">{t('confirm_stop_title')}</p>
            <div className="stop-dialog__actions">
              <button type="button" className="stop-btn stop-btn--cancel" onClick={() => setConfirmStop(false)}>
                {t('confirm_stop_continue')}
              </button>
              <button type="button" className="stop-btn stop-btn--confirm" onClick={doStop}>
                {t('confirm_stop_exit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {quitModal}

      {(addToPlaylistVideo || addAllVideos) && (
        <AddToPlaylistModal
          video={addToPlaylistVideo ?? undefined}
          videos={addAllVideos ?? undefined}
          playlists={playlists}
          onAdd={handleAddVideoToPlaylist}
          onAddAll={handleAddAllToPlaylist}
          onCreateAndAdd={createPlaylistAndAdd}
          onClose={() => { setAddToPlaylistVideo(null); setAddAllVideos(null) }}
        />
      )}

      {playlistToast && (
        <div style={{ position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)', background: 'rgba(14,26,40,0.97)', border: '1px solid rgb(var(--color-primary-rgb)/0.4)', borderRadius: 12, padding: '12px 28px', color: '#fff', fontSize: 15, fontWeight: 600, zIndex: 50, pointerEvents: 'none', animation: 'fadeInUp 0.2s ease', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: 'var(--color-primary)', fontSize: 18 }}>♫</span>
          <span>
            {playlistToast.created
              ? playlistToast.count > 0
                ? t('toast_playlist_created_with', { name: playlistToast.created, count: playlistToast.count, videos: t(playlistToast.count !== 1 ? 'dl_videos' : 'dl_video') })
                : t('toast_playlist_created', { name: playlistToast.created })
              : playlistToast.video
                ? t('toast_added_to_playlist', { video: playlistToast.video, playlist: playlistToast.playlist })
                : t('toast_all_added', { count: playlistToast.count, videos: t(playlistToast.count !== 1 ? 'dl_videos' : 'dl_video'), playlist: playlistToast.playlist })
            }
          </span>
        </div>
      )}
    </div>
  )
}
