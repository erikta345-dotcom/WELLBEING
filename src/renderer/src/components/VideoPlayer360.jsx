import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react'
import * as THREE from 'three'

const AUTO_ROTATE_SPEED    = 0.0004
const ARROW_STEP           = 0.04
const PROGRESS_THROTTLE_MS = 250   // Limita re-renders de la barra de progreso

const VideoPlayer360 = forwardRef(function VideoPlayer360({ url, isPlaying, autoRotate, onTimeUpdate, onEnded, onPlayerClick, volume = 1 }, ref) {
  const containerRef  = useRef(null)
  const stateRef      = useRef(null)
  const isPlayingRef  = useRef(isPlaying)
  const autoRotateRef = useRef(autoRotate)  // FIX #4: ref en lugar de closure

  const [status,   setStatus]   = useState('cargando')
  const [buffered, setBuffered] = useState(0)
  const [progress, setProgress] = useState(0)

  // Mantener refs sincronizadas sin re-ejecutar el efecto principal
  useEffect(() => { isPlayingRef.current  = isPlaying  }, [isPlaying])
  useEffect(() => { autoRotateRef.current = autoRotate }, [autoRotate])

  useEffect(() => {
    if (!url) return  // FIX #10: cleanup explícito si url vuelve a null

    const container = containerRef.current
    setStatus('cargando')
    setBuffered(0)
    setProgress(0)

    let cleaned          = false
    let lastProgressTime = 0
    let bufferTimer      = null
    let hasPlayedOnce    = false

    // ── Three.js ──────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const W = container.clientWidth  || window.innerWidth
    const H = container.clientHeight || window.innerHeight
    renderer.setSize(W, H)
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%!important;height:100%!important'
    container.appendChild(renderer.domElement)

    const scene  = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000)
    // Offset mínimo en Z para evitar artefactos de clipping en el centro exacto de la esfera
    camera.position.set(0, 0, 0.01)

    // ── Elemento <video> ──────────────────────────────────────────────────
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'  // Permite que WebGL lea los frames (CORS con el stream server)
    video.loop        = false
    video.playsInline = true
    video.preload     = 'auto'
    video.volume = volume
    video.muted = volume === 0
    video.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:320px;height:180px;pointer-events:none'
    document.body.appendChild(video)

    // FIX #1: safePlay comprueba estado real del vídeo antes de llamar a play()
    const safePlay = () => {
      if (!isPlayingRef.current || cleaned) return
      if (video.readyState < video.HAVE_FUTURE_DATA) return  // Aún no hay datos suficientes
      video.play().catch(err => {
        if (cleaned) return
        // AbortError es normal cuando play() es interrumpido por pause() o src change
        if (err.name !== 'AbortError') {
          console.error('[Video] play() rechazado:', err)
          setStatus('error')
        }
      })
    }

    video.addEventListener('error', () => {
      if (cleaned) return
      console.error('[Video] Error código', video.error?.code, video.error?.message ?? 'desconocido')
      setStatus('error')
    })

    video.addEventListener('loadedmetadata', () => {
      if (cleaned) return
    })

    video.addEventListener('progress', () => {
      if (cleaned || !video.buffered.length || !video.duration) return
      const pct = (video.buffered.end(video.buffered.length - 1) / video.duration) * 100
      setBuffered(Math.round(pct))
    })

    video.addEventListener('canplay', () => {
      if (cleaned) return
      clearTimeout(bufferTimer)
      if (!hasPlayedOnce) setStatus('buffering')
      safePlay()
    })

    video.addEventListener('playing', () => {
      if (cleaned) return
      clearTimeout(bufferTimer)
      hasPlayedOnce = true
      setStatus('playing')
    })

    video.addEventListener('waiting', () => {
      if (cleaned) return
      clearTimeout(bufferTimer)
      bufferTimer = setTimeout(() => { if (!cleaned) setStatus('buffering') }, 400)
    })

    // FIX #7: throttle en timeupdate para evitar re-renders excesivos (~4/s → 4/s máx pero controlado)
    video.addEventListener('timeupdate', () => {
      if (cleaned || !video.duration) return
      const now = performance.now()
      if (now - lastProgressTime < PROGRESS_THROTTLE_MS) return
      lastProgressTime = now
      setProgress((video.currentTime / video.duration) * 100)
      onTimeUpdate?.({ currentTime: video.currentTime, duration: video.duration })
    })

    video.addEventListener('ended', () => {
      if (cleaned) return
      onEnded?.(video.duration)
      video.currentTime = 0
      if (isPlayingRef.current) {
        video.play().catch(err => {
          if (err.name !== 'AbortError') console.error('[Video] replay rechazado:', err)
        })
      }
    })

    // FIX #3: eliminado el fetch HEAD inútil — no bloqueaba el flujo ni corregía nada
    video.src = url
    video.load()

    // ── Textura y esfera 360° ─────────────────────────────────────────────
    const texture = new THREE.VideoTexture(video)
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const geometry = new THREE.SphereGeometry(500, 128, 64)
    geometry.scale(-1, 1, 1)
    const material = new THREE.MeshBasicMaterial({ map: texture })
    scene.add(new THREE.Mesh(geometry, material))

    // ── Estado de interacción ─────────────────────────────────────────────
    const CLICK_THRESHOLD = 6
    const state = {
      rotX: 0, rotY: 0,
      isDragging: false,
      prevX: 0, prevY: 0,
      clickStartX: 0, clickStartY: 0, hasMoved: false,
      touchStartX: 0, touchStartY: 0, touchMoved: false,
      pinchDist: null,
      fov: 75,
      animId: null,
      video,
    }
    stateRef.current = state

    // ── Eventos de ratón ──────────────────────────────────────────────────
    const onMouseDown = (e) => {
      state.isDragging  = true
      state.hasMoved    = false
      state.clickStartX = e.clientX
      state.clickStartY = e.clientY
      state.prevX = e.clientX
      state.prevY = e.clientY
      renderer.domElement.style.cursor = 'grabbing'
    }
    const onMouseMove = (e) => {
      if (!state.isDragging) return
      const dx = e.clientX - state.clickStartX
      const dy = e.clientY - state.clickStartY
      if (Math.sqrt(dx * dx + dy * dy) > CLICK_THRESHOLD) state.hasMoved = true
      state.rotY += (e.clientX - state.prevX) * 0.003
      state.rotX  = clamp(state.rotX + (e.clientY - state.prevY) * 0.003, -Math.PI / 2, Math.PI / 2)
      state.prevX = e.clientX
      state.prevY = e.clientY
    }
    const onMouseUp = () => {
      if (!state.hasMoved) onPlayerClick?.()
      state.isDragging = false
      renderer.domElement.style.cursor = 'grab'
    }

    // Zoom con rueda del ratón
    const onWheel = (e) => {
      e.preventDefault()
      state.fov = clamp(state.fov + e.deltaY * 0.05, 30, 100)
      camera.fov = state.fov
      camera.updateProjectionMatrix()
    }

    const onKeyDown = (e) => {
      switch (e.key) {
        case 'ArrowLeft':  state.rotY += ARROW_STEP; e.preventDefault(); break
        case 'ArrowRight': state.rotY -= ARROW_STEP; e.preventDefault(); break
        case 'ArrowUp':    state.rotX = clamp(state.rotX - ARROW_STEP, -Math.PI/2, Math.PI/2); e.preventDefault(); break
        case 'ArrowDown':  state.rotX = clamp(state.rotX + ARROW_STEP, -Math.PI/2, Math.PI/2); e.preventDefault(); break
        default: break
      }
    }

    // FIX #6: touch con soporte de pinch-to-zoom
    const getPinchDist = (touches) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
      )

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        state.pinchDist = getPinchDist(e.touches)
      } else {
        state.pinchDist   = null
        state.touchMoved  = false
        state.touchStartX = e.touches[0].clientX
        state.touchStartY = e.touches[0].clientY
        state.prevX = e.touches[0].clientX
        state.prevY = e.touches[0].clientY
      }
    }

    const onTouchMove = (e) => {
      e.preventDefault()
      if (e.touches.length === 2) {
        const dist = getPinchDist(e.touches)
        if (state.pinchDist !== null) {
          state.fov = clamp(state.fov - (dist - state.pinchDist) * 0.1, 30, 100)
          camera.fov = state.fov
          camera.updateProjectionMatrix()
        }
        state.pinchDist = dist
      } else {
        state.pinchDist = null
        const dx = e.touches[0].clientX - state.touchStartX
        const dy = e.touches[0].clientY - state.touchStartY
        if (Math.sqrt(dx * dx + dy * dy) > CLICK_THRESHOLD) state.touchMoved = true
        state.rotY += (e.touches[0].clientX - state.prevX) * 0.003
        state.rotX  = clamp(state.rotX + (e.touches[0].clientY - state.prevY) * 0.003, -Math.PI/2, Math.PI/2)
        state.prevX = e.touches[0].clientX
        state.prevY = e.touches[0].clientY
      }
    }

    const onTouchEnd = () => {
      if (!state.touchMoved && state.pinchDist === null) onPlayerClick?.()
      state.pinchDist = null
    }

    const onResize = () => {
      renderer.setPixelRatio(window.devicePixelRatio)
      camera.aspect = container.clientWidth / container.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(container.clientWidth, container.clientHeight)
    }

    const resizeObserver = new ResizeObserver(onResize)

    renderer.domElement.addEventListener('mousedown',  onMouseDown)
    renderer.domElement.addEventListener('wheel',      onWheel, { passive: false })
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup',   onMouseUp)
    window.addEventListener('keydown',   onKeyDown)
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true })
    renderer.domElement.addEventListener('touchmove',  onTouchMove,  { passive: false })
    renderer.domElement.addEventListener('touchend',   onTouchEnd,   { passive: true })
    window.addEventListener('resize', onResize)
    resizeObserver.observe(container)

    // ── Loop de animación ─────────────────────────────────────────────────
    const euler = new THREE.Euler(0, 0, 0, 'YXZ')
    function animate() {
      state.animId = requestAnimationFrame(animate)
      // FIX #4: usa autoRotateRef para leer siempre el valor actual de la prop
      if (autoRotateRef.current && !state.isDragging) state.rotY += AUTO_ROTATE_SPEED
      euler.set(state.rotX, state.rotY, 0, 'YXZ')
      camera.quaternion.setFromEuler(euler)
      texture.update()
      renderer.render(scene, camera)
    }
    animate()

    // ── Cleanup ───────────────────────────────────────────────────────────
    return () => {
      cleaned = true
      clearTimeout(bufferTimer)
      cancelAnimationFrame(state.animId)

      // FIX #2: pausa segura — evita excepciones si el vídeo está en medio de load()
      if (!video.paused) video.pause()
      video.removeAttribute('src')
      video.load()   // Aborta peticiones de red pendientes

      if (document.body.contains(video)) document.body.removeChild(video)
      stateRef.current = null

      renderer.domElement.removeEventListener('mousedown',  onMouseDown)
      renderer.domElement.removeEventListener('wheel',      onWheel)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup',   onMouseUp)
      window.removeEventListener('keydown',   onKeyDown)
      renderer.domElement.removeEventListener('touchstart', onTouchStart)
      renderer.domElement.removeEventListener('touchmove',  onTouchMove)
      renderer.domElement.removeEventListener('touchend',   onTouchEnd)
      window.removeEventListener('resize', onResize)
      resizeObserver.disconnect()

      geometry.dispose()
      material.dispose()
      texture.dispose()
      renderer.dispose()

      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement)
    }
  }, [url])  // url es la única dependencia real — las props isPlaying/autoRotate se leen por ref

  useEffect(() => {
    const s = stateRef.current
    if (!s) return
    s.video.volume = volume
    s.video.muted  = volume === 0
  }, [volume])

  // FIX #2 / #9: play/pause controlado correctamente, con AbortError ignorado
  useEffect(() => {
    const s = stateRef.current
    if (!s) return
    if (isPlaying) {
      s.video.play().catch(err => {
        if (err.name !== 'AbortError') console.error('[Video] play() rechazado:', err)
      })
    } else {
      s.video.pause()
    }
  }, [isPlaying])

  useImperativeHandle(ref, () => ({
    seekTo(seconds) {
      const s = stateRef.current
      if (!s) return
      s.video.currentTime = seconds
    }
  }))

  const showOverlay = status !== 'playing'

  return (
    <div style={{ position: 'relative', flex: 1, width: '100%', minHeight: 0 }}>
      <div
        ref={containerRef}
        className="player360"
        tabIndex={0}
        aria-label="Visor 360°. Usa las flechas del teclado o arrastra para mirar alrededor."
      />

      {showOverlay && (
        <div className="loading-overlay">
          {status === 'error' ? (
            <p className="loading-text" style={{ color: '#e05555' }}>Error al cargar el vídeo</p>
          ) : (
            <>
              <div className="loading-spinner" />
              <p className="loading-text">
                {status === 'cargando' ? 'Preparando vídeo…' : `Cargando… ${buffered}%`}
              </p>
              <div className="loading-bar-track">
                <div className="loading-bar-fill" style={{ width: `${buffered}%` }} />
              </div>
            </>
          )}
        </div>
      )}

      {status === 'playing' && (
        <div className="progress-bar-track">
          <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  )
})

export default VideoPlayer360

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)) }