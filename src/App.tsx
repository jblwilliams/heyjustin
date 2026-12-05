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

const IOS6_SPRINGBOARD_EASE = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
const APP_OPEN_DURATION = 320
const APP_CLOSE_DURATION = 300
const REDUCED_MOTION_DURATION = 180
const LAUNCH_MIN_SCALE = 0.14

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function AppContent(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const appContainerRef = useRef<HTMLDivElement | null>(null)
  const baseTitleRef = useRef<string>(document.title)
  const activeAnimationRef = useRef<Animation | null>(null)
  const latestLocationRef = useRef<Location>(location)

  const [time, setTime] = useState<Date>(new Date())
  const [displayedLocation, setDisplayedLocation] = useState<Location>(location)
  const [transitionState, setTransitionState] = useState<TransitionState>('idle')
  const [homeScattered, setHomeScattered] = useState<boolean>(location.pathname !== '/')

  latestLocationRef.current = location

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const isHome = location.pathname === '/'
  const isDisplayedHome = displayedLocation.pathname === '/'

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
  // share one consistent, interruptible iOS 6 SpringBoard transition.
  useLayoutEffect(() => {
    if (location.key === displayedLocation.key && location.pathname === displayedLocation.pathname) {
      return
    }

    const wasHome = displayedLocation.pathname === '/'
    const goingHome = location.pathname === '/'

    if (goingHome && !wasHome) {
      // Keep the current app mounted in displayedLocation while it shrinks away.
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

  // Execute pure GPU-composited transform + opacity WAAPI animations for the app
  // window, synchronized with HomeScreen's radial icon scatter.
  useLayoutEffect(() => {
    const node = appContainerRef.current
    if (!node || transitionState === 'idle') return

    const reduced = prefersReducedMotion()
    let cancelled = false
    let rafId = 0

    // Snapshot any in-flight transform/opacity so mid-transition interrupts
    // reverse smoothly from the current visual frame rather than snapping.
    let interruptedTransform: string | null = null
    let interruptedOpacity: number | null = null
    if (activeAnimationRef.current) {
      const computed = window.getComputedStyle(node)
      interruptedTransform = computed.transform === 'none' ? 'translate3d(0, 0, 0) scale(1)' : computed.transform
      interruptedOpacity = Number.parseFloat(computed.opacity)
      activeAnimationRef.current.cancel()
      activeAnimationRef.current = null
    }

    if (transitionState === 'opening') {
      const startTransform =
        interruptedTransform ??
        (reduced ? 'translate3d(0, 0, 0) scale(1)' : `translate3d(0, 0, 0) scale(${LAUNCH_MIN_SCALE})`)
      const startOpacity = interruptedOpacity !== null && Number.isFinite(interruptedOpacity) ? interruptedOpacity : 0

      // Hold the newly mounted app at its initial frame while React's commit
      // and initial layout settle, so frame 0 of the animation never drops.
      node.style.transform = startTransform
      node.style.opacity = String(startOpacity)

      const startAnimation = (): void => {
        if (cancelled) return

        // Scatter the SpringBoard icons in the exact same animation frame.
        setHomeScattered(true)

        const keyframes: Keyframe[] = reduced
          ? [
              { opacity: startOpacity },
              { opacity: 1 },
            ]
          : [
              { transform: startTransform, opacity: startOpacity, offset: 0 },
              { opacity: 1, offset: 0.24 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 1 },
            ]

        const anim = node.animate(keyframes, {
          duration: reduced ? REDUCED_MOTION_DURATION : APP_OPEN_DURATION,
          easing: IOS6_SPRINGBOARD_EASE,
          fill: 'forwards',
        })
        activeAnimationRef.current = anim

        anim.finished
          .then(() => {
            if (cancelled) return
            node.style.transform = ''
            node.style.opacity = ''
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
        if (activeAnimationRef.current) {
          activeAnimationRef.current.cancel()
          activeAnimationRef.current = null
        }
        node.style.transform = ''
        node.style.opacity = ''
      }
    }

    // transitionState === 'closing'
    const startTransform = interruptedTransform ?? 'translate3d(0, 0, 0) scale(1)'
    const startOpacity = interruptedOpacity !== null && Number.isFinite(interruptedOpacity) ? interruptedOpacity : 1

    // Swoop SpringBoard icons back in simultaneously with the app collapsing.
    setHomeScattered(false)

    const keyframes: Keyframe[] = reduced
      ? [
          { opacity: startOpacity },
          { opacity: 0 },
        ]
      : [
          { transform: startTransform, opacity: startOpacity, offset: 0 },
          { opacity: startOpacity, offset: 0.7 },
          { transform: `translate3d(0, 0, 0) scale(${LAUNCH_MIN_SCALE})`, opacity: 0, offset: 1 },
        ]

    const anim = node.animate(keyframes, {
      duration: reduced ? REDUCED_MOTION_DURATION : APP_CLOSE_DURATION,
      easing: IOS6_SPRINGBOARD_EASE,
      fill: 'forwards',
    })
    activeAnimationRef.current = anim

    anim.finished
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
      // Cleanup runs after React applies app-container--hidden on close finish,
      // preventing any 1-frame flash when releasing the forwards fill.
      if (activeAnimationRef.current) {
        activeAnimationRef.current.cancel()
        activeAnimationRef.current = null
      }
      node.style.transform = ''
      node.style.opacity = ''
    }
  }, [transitionState])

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

  const getAppContainerClasses = (): string => {
    const classes = ['app-container']
    if (transitionState === 'opening') classes.push('app-container--opening')
    else if (transitionState === 'closing') classes.push('app-container--closing')
    if (isWindowHidden) classes.push('app-container--hidden')
    return classes.join(' ')
  }

  return (
    <DeviceFrame time={time} isHome={isHome} onHomePress={closeApp}>
      <div className="device-screen">
        <Wallpaper dropCount={200} seed={2007} paused={isWallpaperPaused} />
        <HomeScreen
          isHome={isHome}
          scattered={homeScattered}
          transitionState={transitionState}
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
