import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type MouseEvent,
  type CSSProperties,
} from 'react'
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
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

type AnimationState = 'idle' | 'opening' | 'closing'
type Origin = {
  x: number
  y: number
  scaleX: number
  scaleY: number
  uniform: number
  standLeft: number
  standTop: number
  standWidth: number
  standHeight: number
  radius: string
} | null

function AppContent(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const screenRef = useRef<HTMLDivElement | null>(null)
  const appContainerRef = useRef<HTMLDivElement | null>(null)
  const baseTitleRef = useRef<string>(document.title)

  const [time, setTime] = useState<Date>(new Date())
  const [animationState, setAnimationState] = useState<AnimationState>('idle')
  const [activeApp, setActiveApp] = useState<string | null>(null)
  const [origin, setOrigin] = useState<Origin>(null)

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const isHome = location.pathname === '/'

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

  const openApp = useCallback(
    (appName: string, path: string, event: MouseEvent<HTMLElement>): void => {
      // Measure the icon glyph, not the button - the button also wraps the label,
      // which would push the origin below the icon and overstate its width.
      const button = event.currentTarget as HTMLElement
      const iconEl = button.querySelector('.app-icon__image') ?? button
      const iconRect = iconEl.getBoundingClientRect()
      const screenRect = screenRef.current?.getBoundingClientRect()

      // A zero-sized rect (hidden tab, not yet laid out) would make the scale
      // divisions non-finite; fall back to the keyframes' own defaults instead.
      if (screenRect && screenRect.width > 0 && screenRect.height > 0) {
        // Icon geometry in the screen's own coordinate space
        const iconX = iconRect.left - screenRect.left
        const iconY = iconRect.top - screenRect.top
        const scaleX = iconRect.width / screenRect.width
        const scaleY = iconRect.height / screenRect.height

        // The content scales by a single factor so it never deforms. Take the
        // larger axis so it still covers the collapsed frame.
        const uniform = Math.max(scaleX, scaleY)

        // Scaling about the icon's CENTRE does not land the box on the icon - it
        // holds that point at the same *fractional* position inside the shrinking
        // box, so the box settles near the icon rather than onto it. Solving
        // left = originX * (1 - scaleX) for left === iconX gives the origin that
        // makes the collapsed frame coincide with the icon exactly.
        const originX = iconX / (1 - scaleX)
        const originY = iconY / (1 - scaleY)

        // The frame and the content share that origin, so together they compose
        // to a uniform scale of `uniform` about it. Inverting that mapping gives
        // where the stand-in must sit to land on the icon.
        setOrigin({
          x: originX,
          y: originY,
          scaleX,
          scaleY,
          uniform,
          standLeft: originX + (iconX - originX) / uniform,
          standTop: originY + (iconY - originY) / uniform,
          standWidth: iconRect.width / uniform,
          standHeight: iconRect.height / uniform,
          // Read the icon's own radius rather than assuming the token - it steps
          // up from 13px to 15px at the tablet breakpoint.
          radius: window.getComputedStyle(iconEl).borderTopLeftRadius,
        })
      } else {
        setOrigin(null)
      }

      setActiveApp(appName.toLowerCase())
      setAnimationState('opening')
      navigate(path)
    },
    [navigate],
  )

  // Note: We don't reset animationState after closing - keeping 'closing' preserves
  // the animation end state (via CSS forwards) which prevents a flash.
  const closeApp = useCallback((): void => {
    if (isHome) return
    setAnimationState('closing')
  }, [isHome])

  // Let the CSS animations run to completion rather than racing them with
  // timeouts - dropping the class early would snap the window to its end state.
  useEffect(() => {
    const node = appContainerRef.current
    if (!node || animationState === 'idle') return

    const finish = (): void => {
      if (animationState === 'opening') setAnimationState('idle')
      else navigate('/')
    }

    const expected = animationState === 'opening' ? 'appOpen' : 'appClose'
    const handleAnimationEnd = (event: AnimationEvent): void => {
      if (event.target !== node) return
      if (event.animationName !== expected) return
      finish()
    }

    node.addEventListener('animationend', handleAnimationEnd)

    // Safety net for when the animation never fires at all - a backgrounded tab,
    // or animations disabled. Derived from the stylesheet's own duration so the
    // two can't drift apart.
    const style = window.getComputedStyle(node)
    const declared =
      (parseFloat(style.animationDuration) + parseFloat(style.animationDelay)) * 1000
    const fallback = window.setTimeout(finish, (Number.isFinite(declared) ? declared : 400) + 80)

    return () => {
      node.removeEventListener('animationend', handleAnimationEnd)
      window.clearTimeout(fallback)
    }
  }, [animationState, navigate])

  // The window and the icon are two halves of one object, so exactly one of them
  // is ever visible: whenever the window is on screen the icon steps aside, and
  // the moment the window hides the icon comes back - in the same commit, so
  // there's no frame where both or neither is showing.
  const isWindowHidden = isHome && animationState !== 'opening'
  const vacatedIcon = isWindowHidden ? null : activeApp

  const getAppContainerClasses = (): string => {
    const classes = ['app-container']
    if (animationState === 'opening') classes.push('app-container--opening')
    else if (animationState === 'closing') classes.push('app-container--closing')
    if (activeApp) classes.push(`app-container--${activeApp}`)
    if (isWindowHidden) classes.push('app-container--hidden')
    return classes.join(' ')
  }

  const getAppContainerStyle = (): CSSProperties | undefined => {
    if (!origin) return undefined
    return {
      '--app-origin-x': `${origin.x}px`,
      '--app-origin-y': `${origin.y}px`,
      '--app-start-scale-x': origin.scaleX,
      '--app-start-scale-y': origin.scaleY,
      '--app-start-uniform': origin.uniform,
      '--app-stand-left': `${origin.standLeft}px`,
      '--app-stand-top': `${origin.standTop}px`,
      '--app-stand-width': `${origin.standWidth}px`,
      '--app-stand-height': `${origin.standHeight}px`,
      '--app-icon-radius': origin.radius,
    } as CSSProperties
  }

  return (
    <DeviceFrame time={time} isHome={isHome} onHomePress={closeApp}>
      <div ref={screenRef} className="device-screen">
        <Wallpaper dropCount={200} seed={2007} />
        <HomeScreen isHome={isHome} onOpenApp={openApp} vacatedIcon={vacatedIcon} />
        <div
          ref={appContainerRef}
          className={getAppContainerClasses()}
          style={getAppContainerStyle()}
        >
          <div className="app-container__viewport">
            <Routes>
              <Route path="/notes" element={<NotesApp />} />
              <Route path="/notes/:slug" element={<NotesApp />} />
              <Route path="/about" element={<AboutApp />} />
              <Route path="/photos" element={<PhotosApp />} />
              <Route path="/portfolio" element={<PortfolioApp />} />
              <Route path="/talks" element={<TalksApp />} />
              <Route path="/talks/:slug" element={<TalksApp />} />
            </Routes>
            {/* Needs the measured icon geometry to size itself, so it only
                renders when we actually have an origin to morph from. */}
            {activeApp && origin && (
              <div
                className={`app-container__icon app-icon__image--${activeApp}`}
                aria-hidden="true"
              >
                <div className="app-icon__gloss" />
                <div className="app-icon__highlight" />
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
