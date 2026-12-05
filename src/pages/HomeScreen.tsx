import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import AppIcon from '../components/AppIcon'
import './HomeScreen.css'

interface AppConfig {
  id: string
  name: string
  path: string
  icon: string
}

interface HomeScreenProps {
  /**
   * Whether the home screen is currently the active view
   * Used to control interactions when apps are open
   */
  isHome: boolean

  /**
   * Whether the SpringBoard icons and dock are currently scattered off-screen
   * (true while an app is opening or open; false when closing or idle at home)
   */
  scattered: boolean

  /**
   * Current OS transition phase so icons animate only during active
   * opening/closing transitions (never on deep-link mount or window resize)
   */
  transitionState: 'idle' | 'opening' | 'closing'

  /**
   * Handler to open an app
   */
  onOpenApp: (appName: string, path: string, event: MouseEvent<HTMLElement>) => void
}

const apps: AppConfig[] = [
  {
    id: 'notes',
    name: 'Notes',
    path: '/notes',
    icon: 'notes',
  },
  {
    id: 'photos',
    name: 'Photos',
    path: '/photos',
    icon: 'photos',
  },
  {
    id: 'about',
    name: 'About',
    path: '/about',
    icon: 'about',
  },
  {
    id: 'portfolio',
    name: 'Portfolio',
    path: '/portfolio',
    icon: 'portfolio',
  },
  {
    id: 'talks',
    name: 'Talks',
    path: '/talks',
    icon: 'talks',
  },
]

function HomeScreen({
  isHome,
  scattered,
  transitionState,
  onOpenApp,
}: HomeScreenProps): React.JSX.Element {
  const screenRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const screen = screenRef.current
    const grid = gridRef.current
    if (!screen || !grid) return

    // Compute each icon's 2D radial scatter vector from screen center using
    // transform-immune offset geometry so icons fly smoothly off-screen in
    // authentic iOS 6 SpringBoard fashion even after viewport resizes.
    const updateScatterVectors = (): void => {
      const width = screen.clientWidth
      const height = screen.clientHeight
      if (width <= 0 || height <= 0) return

      const centerX = width / 2
      const centerY = height / 2
      const radialPush = Math.min(width, height) * 0.42
      const gridLeft = grid.offsetLeft
      const gridTop = grid.offsetTop

      for (const child of Array.from(grid.children)) {
        const iconEl = child as HTMLElement
        const iconCenterX = gridLeft + iconEl.offsetLeft + iconEl.offsetWidth / 2
        const iconCenterY = gridTop + iconEl.offsetTop + iconEl.offsetHeight / 2

        const dx = iconCenterX - centerX
        const dy = iconCenterY - centerY
        const dist = Math.hypot(dx, dy)
        const ux = dist > 1 ? dx / dist : 0
        const uy = dist > 1 ? dy / dist : -1

        const scatterX = Math.round(dx * 1.15 + ux * radialPush)
        const scatterY = Math.round(dy * 1.15 + uy * radialPush)

        iconEl.style.setProperty('--scatter-x', `${scatterX}px`)
        iconEl.style.setProperty('--scatter-y', `${scatterY}px`)
      }
    }

    updateScatterVectors()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateScatterVectors)
    observer.observe(screen)
    return () => observer.disconnect()
  }, [])

  const classes = [
    'home-screen',
    !isHome ? 'home-screen--inactive' : '',
    scattered ? 'home-screen--scattered' : '',
    transitionState !== 'idle' ? `home-screen--${transitionState}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={screenRef} className={classes}>
      <div ref={gridRef} className="home-screen__grid">
        {apps.map((app) => (
          <AppIcon
            key={app.id}
            name={app.name}
            icon={app.icon}
            onClick={(event) => onOpenApp(app.name, app.path, event)}
          />
        ))}
      </div>
      {/* role is required for the label to be exposed at all - aria-label on a
          role-less div is ignored by assistive tech. */}
      <div className="dock" role="group" aria-label="Dock" />
    </div>
  )
}

export default HomeScreen
