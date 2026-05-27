import { useState, useEffect, useRef, useCallback } from 'react'
import { CATEGORIES, buildCategoriesFromSet } from './categories'
import TopBar         from './components/TopBar'
import CategoryGrid   from './components/CategoryGrid'
import NavGrid        from './components/NavGrid'
import VideoGrid      from './components/VideoGrid'
import DownloadedList from './components/DownloadedList'
import VideoPlayer360 from './components/VideoPlayer360'
import PlayerControls from './components/PlayerControls'
import LoginScreen    from './components/LoginScreen'
import SubuserPicker  from './components/SubuserPicker'
import { Button } from '@/components/ui/button'
import { cdnUrl } from '@/lib/utils'
import { applyBranding } from '@/lib/branding'
import { norm, findLocal as findLocalNode } from '@/lib/treeUtils'
import { calcGameTime } from '@/lib/watchTime'

function loadFavorites() {
  try { return JSON.parse(localStorage.getItem('oroi-favorites') || '{}') }
  catch { return {} }
}

function findLocal(name, nodes = CATEGORIES) {
  return findLocalNode(name, nodes)
}

export default function App() {
  const [user,           setUser]           = useState(null)
  const [savedCreds,     setSavedCreds]     = useState(undefined)
  const [streamPort,     setStreamPort]     = useState(null)
  const [navStack,       setNavStack]       = useState([])
  const [categories,     setCategories]     = useState(CATEGORIES)
  const [showDownloaded, setShowDownloaded] = useState(false)
  const [currentVideo,   setCurrentVideo]   = useState(null)
  const [isPlaying,      setIsPlaying]      = useState(false)
  const [autoRotate,     setAutoRotate]     = useState(true)
  const [confirmStop,    setConfirmStop]    = useState(false)
  const [videoTime,      setVideoTime]      = useState({ currentTime: 0, duration: 0 })
  const [favorites,      setFavorites]      = useState(loadFavorites)
  const [showControls,   setShowControls]   = useState(false)
  const [volume,         setVolume]         = useState(1)
  const [currentSubuser,    setCurrentSubuser]    = useState(null)
  const [showSubuserPicker, setShowSubuserPicker] = useState(false)
  const controlsTimer   = useRef(null)
  const playerRef       = useRef(null)
  const watchStartRef   = useRef(null)
  const elapsedWatchRef = useRef(0)
  const sessionIdRef    = useRef(null)

  const handlePlayerClick = useCallback(() => {
    setShowControls(true)
    clearTimeout(controlsTimer.current)
    controlsTimer.current = setTimeout(() => setShowControls(false), 3000)
  }, [])

  useEffect(() => {
    window.oRoi.getStreamPort().then(setStreamPort)
    window.oRoi.loadCredentials().then(creds => setSavedCreds(creds ?? null))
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
    setIsPlaying(false)
    setCurrentVideo(null)
  }

  function handleLogin(userData, creds) {
    if (creds) setSavedCreds(creds)
    applyBranding(userData.company)
    window.oRoi.setCurrentUser(userData.id)
    if (userData.set) {
      const apiCats = buildCategoriesFromSet(userData.set)
      if (apiCats.length > 0) setCategories(apiCats)
    }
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
    setUser(null)
    setCategories(CATEGORIES)
  }

  if (!user) {
    if (savedCreds === undefined) return null
    return <LoginScreen onLogin={handleLogin} initialUsername={savedCreds?.username ?? ''} initialPassword={savedCreds?.password ?? ''} />
  }

  if (showSubuserPicker) {
    return (
      <SubuserPicker
        subusuarios={user.subusuarios ?? []}
        current={currentSubuser}
        onSelect={handlePickSubuser}
        onSkip={handleSkipSubuser}
        canCancel={currentSubuser !== null}
      />
    )
  }

  const isInPlayer  = currentVideo !== null
  const currentNode = navStack.length > 0 ? navStack[navStack.length - 1] : null

  const sharedGridProps = {
    favorites,
    onToggleFavorite:  toggleFavorite,
    onBack:            goBack,
    onDownloaded:      openDownloaded,
    onLogout:          handleLogout,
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
        <DownloadedList onPlay={playVideo} />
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
            onSeek={t => playerRef.current?.seekTo(t)}
            onStop={handleStop}
            visible={showControls}
          />
        </>
      )}

      {confirmStop && (
        <div className="stop-overlay" role="presentation" onClick={() => setConfirmStop(false)} onKeyDown={e => { if (e.key === 'Escape') setConfirmStop(false) }}>
          <div className="stop-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="stop-dialog__title">¿Salir del vídeo?</p>
            <div className="stop-dialog__actions">
              <button className="stop-btn stop-btn--cancel" onClick={() => setConfirmStop(false)}>
                Continuar
              </button>
              <button className="stop-btn stop-btn--confirm" onClick={doStop}>
                Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
