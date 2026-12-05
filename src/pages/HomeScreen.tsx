import type { MouseEvent } from 'react'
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
   * Whether sibling icons should subtly recede while an app is open/opening
   */
  receded: boolean

  /**
   * Current OS transition phase so sibling icons animate only during active
   * opening/closing transitions
   */
  transitionState: 'idle' | 'opening' | 'closing'

  /**
   * Id of the app whose icon is currently being stood in for by the app window
   */
  vacatedIcon?: string | null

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
  receded,
  transitionState,
  vacatedIcon = null,
  onOpenApp,
}: HomeScreenProps): React.JSX.Element {
  const classes = [
    'home-screen',
    !isHome ? 'home-screen--inactive' : '',
    receded ? 'home-screen--receded' : '',
    transitionState !== 'idle' ? `home-screen--${transitionState}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes}>
      <div className="home-screen__grid">
        {apps.map((app) => (
          <AppIcon
            key={app.id}
            appId={app.id}
            name={app.name}
            icon={app.icon}
            vacated={app.id === vacatedIcon}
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
