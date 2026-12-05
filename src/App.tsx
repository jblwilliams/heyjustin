import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
} from 'react'
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
  type Location,
} from 'react-router-dom'
import DeviceFrame from './components/DeviceFrame'
import HomeScreen from './pages/HomeScreen'
import NotesApp from './pages/NotesApp'
import AboutApp from './pages/AboutApp'
import PhotosApp from './pages/PhotosApp'
import PortfolioApp from './pages/PortfolioApp'
import TalksApp from './pages/TalksApp'
import { notes } from '@/data/notes'
import { getTalkBySlug } from '@/data/talks'
import { Wallpaper } from './components/Wallpaper'
import './styles/variables.css'
import './App.css'

type TransitionState = 'idle' | 'opening' | 'closing'

interface IconGeometry {
  screenW: number
  screenH: number
  iconW: number
  iconH: number
  dx: number
  dy: number
  scale: number
  cropX0: number
  cropY0: number
  radius: number
}

const APP_OPEN_EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)'
const APP_CLOSE_EASE = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
const APP_OPEN_DURATION = 360
const APP_CLOSE_DURATION = 340
const REDUCED_MOTION_DURATION = 180
const MORPH_STEPS = 8

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const getAppIdFromPath = (pathname: string): string | null => {
  if (pathname === '/') return null
  if (pathname === '/notes' || pathname.startsWith('/notes/')) return 'notes'
  if (pathname === '/photos' || pathname.startsWith('/photos/')) return 'photos'
  if (pathname === '/about' || pathname.startsWith('/about/')) return 'about'
  if (pathname === '/portfolio' || pathname.startsWith('/portfolio/')) return 'portfolio'
  if (pathname === '/talks' || pathname.startsWith('/talks/')) return 'talks'
  return null
}

const measureIconGeometry = (
  screenEl: HTMLElement | null,
  appId: string | null,
): IconGeometry | null => {
  if (!screenEl || !appId) return null
  const iconEl = screenEl.querySelector<HTMLElement>(`[data-app-id="${appId}"] .app-icon__image`)
  if (!iconEl) return null

  const screenRect = screenEl.getBoundingClientRect()
  const iconRect = iconEl.getBoundingClientRect()
  if (
    screenRect.width <= 0 ||
    screenRect.height <= 0 ||
    iconRect.width <= 0 ||
    iconRect.height <= 0
  ) {
    return null
  }

  const screenW = screenRect.width
  const screenH = screenRect.height
  const iconW = iconRect.width
  const iconH = iconRect.height
  const iconX = iconRect.left - screenRect.left
  const iconY = iconRect.top - screenRect.top

  // Uniform scale keeps app content completely undistorted while covering the
  // square icon footprint; clip-path crops the longer axis symmetrically.
  const scale = Math.max(iconW / screenW, iconH / screenH)
  const dx = iconX + iconW / 2 - screenW / 2
  const dy = iconY + iconH / 2 - screenH / 2
  const cropX0 = Math.max(0, (screenW - iconW / scale) / 2)
  const cropY0 = Math.max(0, (screenH - iconH / scale) / 2)
  const parsedRadius = Number.parseFloat(window.getComputedStyle(iconEl).borderTopLeftRadius)
  const radius = Number.isFinite(parsedRadius) ? parsedRadius : 10.5

  return {
    screenW,
    screenH,
    iconW,
    iconH,
    dx,
    dy,
    scale,
    cropX0,
    cropY0,
    radius,
  }
}

const buildIconMorphKeyframes = (
  geom: IconGeometry,
  direction: 'opening' | 'closing',
): Keyframe[] => {
  const frames: Keyframe[] = []

  for (let i = 0; i <= MORPH_STEPS; i++) {
    const t = i / MORPH_STEPS
    const k = direction === 'opening' ? t : 1 - t
    const scale = geom.scale + (1 - geom.scale) * k
    const tx = geom.dx * (1 - k)
    const ty = geom.dy * (1 - k)
    const visW = geom.iconW + (geom.screenW - geom.iconW) * k
    const visH = geom.iconH + (geom.screenH - geom.iconH) * k
    const cropX = Math.max(0, (geom.screenW - visW / scale) / 2)
    const cropY = Math.max(0, (geom.screenH - visH / scale) / 2)
    const localR = (geom.radius * (1 - k)) / scale

    frames.push({
      transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
      clipPath: `inset(${cropY}px ${cropX}px ${cropY}px ${cropX}px round ${localR}px)`,
      offset: t,
    })
  }

  return frames
}

function AppContent(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const screenRef = useRef<HTMLDivElement | null>(null)
  const appContainerRef = useRef<HTMLDivElement | null>(null)
  const standInRef = useRef<HTMLDivElement | null>(null)
  const baseTitleRef = useRef<string>(document.title)
  const activeAnimationsRef = useRef<Animation[]>([])
  const activeAnimAppRef = useRef<string | null>(null)
  const latestLocationRef = useRef<Location>(location)

  const [time, setTime] = useState<Date>(new Date())
  const [displayedLocation, setDisplayedLocation] = useState<Location>(location)
  const [transitionState, setTransitionState] = useState<TransitionState>('idle')
  const [homeReceded, setHomeReceded] = useState<boolean>(location.pathname !== '/')

  latestLocationRef.current = location

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const isHome = location.pathname === '/'
  const isDisplayedHome = displayedLocation.pathname === '/'
  const displayedAppId = getAppIdFromPath(displayedLocation.pathname)

  useEffect(() => {
    const baseTitle = baseTitleRef.current || 'Justin Williams'

    const setTitle = (prefix?: string): void => {
      document.title = prefix ? `${prefix} — ${baseTitle}` : baseTitle
    }

    if (location.pathname === '/') return setTitle()
    if (location.pathname === '/about') return setTitle('About')
    if (location.pathname === '/photos') return setTitle('Photos')
    if (location.pathname === '/notes') return setTitle('Notes')
    if (location.pathname === '/portfolio') return setTitle('Portfolio')
    if (location.pathname === '/talks') return setTitle('Talks')

    if (location.pathname.startsWith('/talks/')) {
      const rawSlug = location.pathname.slice('/talks/'.length)
      const slug = (() => {
        try {
          return decodeURIComponent(rawSlug)
        } catch {
          return rawSlug
        }
      })()

      const talk = getTalkBySlug(slug)
      return setTitle(talk?.title ?? 'Talks')
    }

    if (location.pathname.startsWith('/notes/')) {
      const rawSlug = location.pathname.slice('/notes/'.length)
      const slug = (() => {
        try {
          return decodeURIComponent(rawSlug)
        } catch {
          return rawSlug
        }
      })()

      const note = notes.find(n => n.slug === slug)
      return setTitle(note?.title ?? 'Notes')
    }

    return setTitle()
  }, [location.pathname])

  // Drive OS launch/minimize transitions directly from router location changes so
  // Home button presses, icon taps, deep links, and browser Back/Forward all
  // share one consistent, interruptible icon-to-window morph.
  useLayoutEffect(() => {
    if (location.key === displayedLocation.key && location.pathname === displayedLocation.pathname) {
      return
    }

    const wasHome = displayedLocation.pathname === '/'
    const goingHome = location.pathname === '/'

    if (goingHome && !wasHome) {
      // Keep the current app mounted in displayedLocation while it shrinks into its icon.
      setTransitionState('closing')
      return
    }

    if (!goingHome && (wasHome || transitionState === 'closing')) {
      setDisplayedLocation(location)
      setTransitionState('opening')
      return
    }

    // Intra-app navigation (e.g. /notes -> /notes/:slug) updates immediately.
    setDisplayedLocation(location)
  }, [location, displayedLocation, transitionState])

  // Execute WAAPI transform + clip-path icon morph + stand-in crossfade.
  // Live-measures the icon by appId right before animating so deep links and
  // post-resize closes always land squarely on the current icon tile.
  useLayoutEffect(() => {
    const node = appContainerRef.current
    if (!node || transitionState === 'idle') return

    const reduced = prefersReducedMotion()
    const appId = getAppIdFromPath(displayedLocation.pathname)
    const standIn = standInRef.current
    let cancelled = false
    let rafId = 0

    // Capture progress if reversing an in-flight transition for the same app.
    let reverseProgress: number | null = null
    if (activeAnimationsRef.current.length > 0) {
      if (activeAnimAppRef.current === appId) {
        const timing = activeAnimationsRef.current[0].effect?.getComputedTiming()
        if (typeof timing?.progress === 'number' && timing.progress > 0 && timing.progress < 1) {
          reverseProgress = timing.progress
        }
      }
      activeAnimationsRef.current.forEach(a => a.cancel())
      activeAnimationsRef.current = []
    }
    activeAnimAppRef.current = appId

    const geom = !reduced ? measureIconGeometry(screenRef.current, appId) : null

    const positionStandIn = (): void => {
      if (!standIn) return
      if (!geom) {
        standIn.style.opacity = '0'
        return
      }
      standIn.style.left = `${geom.cropX0}px`
      standIn.style.top = `${geom.cropY0}px`
      standIn.style.width = `${geom.iconW / geom.scale}px`
      standIn.style.height = `${geom.iconH / geom.scale}px`
      standIn.style.setProperty('--stand-scale', String(geom.scale))
    }

    const clearInlineStyles = (): void => {
      node.style.transform = ''
      node.style.clipPath = ''
      node.style.opacity = ''
      if (standIn) {
        standIn.style.opacity = ''
      }
    }

    if (transitionState === 'opening') {
      positionStandIn()

      if (geom) {
        const startFrame = buildIconMorphKeyframes(geom, 'opening')[0]
        node.style.transform = String(startFrame.transform ?? '')
        node.style.clipPath = String(startFrame.clipPath ?? '')
        if (standIn) standIn.style.opacity = '1'
      } else {
        node.style.opacity = '0'
      }

      const startAnimation = (): void => {
        if (cancelled) return
        setHomeReceded(true)

        const duration = reduced ? REDUCED_MOTION_DURATION : APP_OPEN_DURATION
        const easing = reduced ? 'ease-out' : APP_OPEN_EASE
        const animations: Animation[] = []

        if (geom) {
          const morphAnim = node.animate(buildIconMorphKeyframes(geom, 'opening'), {
            duration,
            easing,
            fill: 'forwards',
          })
          animations.push(morphAnim)

          if (standIn) {
            const standAnim = standIn.animate(
              [
                { opacity: 1, offset: 0 },
                { opacity: 0, offset: 0.28 },
                { opacity: 0, offset: 1 },
              ],
              { duration, easing: 'linear', fill: 'forwards' },
            )
            animations.push(standAnim)
          }
        } else {
          animations.push(
            node.animate([{ opacity: 0 }, { opacity: 1 }], {
              duration,
              easing,
              fill: 'forwards',
            }),
          )
        }

        if (reverseProgress !== null) {
          const seekMs = duration * (1 - reverseProgress)
          animations.forEach((a) => {
            a.currentTime = seekMs
          })
        }

        activeAnimationsRef.current = animations

        Promise.all(animations.map(a => a.finished))
          .then(() => {
            if (cancelled) return
            clearInlineStyles()
            setTransitionState('idle')
          })
          .catch(() => {
            // Cancelled due to interruption or unmount.
          })
      }

      rafId = window.requestAnimationFrame(startAnimation)

      return () => {
        cancelled = true
        window.cancelAnimationFrame(rafId)
        activeAnimationsRef.current.forEach(a => a.cancel())
        activeAnimationsRef.current = []
        clearInlineStyles()
      }
    }

    // transitionState === 'closing'
    positionStandIn()
    setHomeReceded(false)

    const duration = reduced ? REDUCED_MOTION_DURATION : APP_CLOSE_DURATION
    const easing = reduced ? 'ease-out' : APP_CLOSE_EASE
    const animations: Animation[] = []

    if (geom) {
      const morphAnim = node.animate(buildIconMorphKeyframes(geom, 'closing'), {
        duration,
        easing,
        fill: 'forwards',
      })
      animations.push(morphAnim)

      if (standIn) {
        const standAnim = standIn.animate(
          [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: 0.72 },
            { opacity: 1, offset: 1 },
          ],
          { duration, easing: 'linear', fill: 'forwards' },
        )
        animations.push(standAnim)
      }
    } else {
      animations.push(
        node.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration,
          easing,
          fill: 'forwards',
        }),
      )
    }

    if (reverseProgress !== null) {
      const seekMs = duration * (1 - reverseProgress)
      animations.forEach((a) => {
        a.currentTime = seekMs
      })
    }

    activeAnimationsRef.current = animations

    Promise.all(animations.map(a => a.finished))
      .then(() => {
        if (cancelled) return
        setDisplayedLocation(latestLocationRef.current)
        setTransitionState('idle')
      })
      .catch(() => {
        // Cancelled due to interruption or unmount.
      })

    return () => {
      cancelled = true
      // Runs after React applies app-container--hidden and restores the real icon,
      // preventing any 1-frame flash when releasing the forwards fill.
      activeAnimationsRef.current.forEach(a => a.cancel())
      activeAnimationsRef.current = []
      clearInlineStyles()
    }
  }, [displayedLocation.pathname, transitionState])

  const openApp = useCallback(
    (_appName: string, path: string): void => {
      navigate(path)
    },
    [navigate],
  )

  const closeApp = useCallback((): void => {
    if (isHome) return
    navigate('/')
  }, [isHome, navigate])

  const isWindowHidden = isDisplayedHome && transitionState === 'idle'
  const isWallpaperPaused = !isHome && transitionState === 'idle'
  const vacatedIcon = isWindowHidden ? null : displayedAppId

  const getAppContainerClasses = (): string => {
    const classes = ['app-container']
    if (transitionState === 'opening') classes.push('app-container--opening')
    else if (transitionState === 'closing') classes.push('app-container--closing')
    if (isWindowHidden) classes.push('app-container--hidden')
    return classes.join(' ')
  }

  return (
    <DeviceFrame time={time} isHome={isHome} onHomePress={closeApp}>
      <div ref={screenRef} className="device-screen">
        <Wallpaper dropCount={200} seed={2007} paused={isWallpaperPaused} />
        <HomeScreen
          isHome={isHome}
          receded={homeReceded}
          transitionState={transitionState}
          vacatedIcon={vacatedIcon}
          onOpenApp={openApp}
        />
        <div ref={appContainerRef} className={getAppContainerClasses()}>
          <div className="app-container__viewport">
            <Routes location={displayedLocation}>
              <Route path="/" element={null} />
              <Route path="/notes" element={<NotesApp />} />
              <Route path="/notes/:slug" element={<NotesApp />} />
              <Route path="/about" element={<AboutApp />} />
              <Route path="/photos" element={<PhotosApp />} />
              <Route path="/portfolio" element={<PortfolioApp />} />
              <Route path="/talks" element={<TalksApp />} />
              <Route path="/talks/:slug" element={<TalksApp />} />
            </Routes>
            {displayedAppId && (
              <div
                ref={standInRef}
                className={`app-container__icon app-icon__image--${displayedAppId}`}
                aria-hidden="true"
              >
                <div className="app-icon__gloss" />
              </div>
            )}
          </div>
        </div>
      </div>
    </DeviceFrame>
  )
}

function App(): React.JSX.Element {
  return (
    <Router>
      <AppContent />
    </Router>
  )
}

export default App
