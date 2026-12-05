import { useState, type CSSProperties, type MouseEvent } from 'react'
import './AppIcon.css'

interface AppIconProps {
  /**
   * Display name shown below the icon
   */
  name: string

  /**
   * Icon style variant (notes, about, photos, etc.)
   */
  icon: string

  /**
   * Click handler when icon is tapped or activated via keyboard
   */
  onClick: (event: MouseEvent<HTMLButtonElement>) => void

  /**
   * Optional inline CSS variables (e.g., SpringBoard scatter offsets)
   */
  style?: CSSProperties
}

/**
 * AppIcon Component
 *
 * Renders an iOS 6-style app icon with glossy overlay,
 * rounded corners, drop shadows, and authentic press dimming.
 */
function AppIcon({
  name,
  icon,
  onClick,
  style,
}: AppIconProps): React.JSX.Element {
  const [isPressed, setIsPressed] = useState<boolean>(false)

  const handlePressStart = (): void => setIsPressed(true)
  const handlePressEnd = (): void => setIsPressed(false)

  return (
    <button
      type="button"
      className={`app-icon ${isPressed ? 'app-icon--pressed' : ''}`}
      onPointerDown={handlePressStart}
      onPointerUp={handlePressEnd}
      onPointerLeave={handlePressEnd}
      onPointerCancel={handlePressEnd}
      onClick={onClick}
      style={style}
      aria-label={`Open ${name}`}
    >
      {/* The former app-icon__highlight sibling is gone - the top edge light is
          an inset in the image's own box-shadow, which follows the corner arc
          instead of stepping in brightness where a straight 1px bar met it. */}
      <div className={`app-icon__image app-icon__image--${icon}`}>
        <div className="app-icon__gloss" aria-hidden="true" />
      </div>
      <span className="app-icon__label">{name}</span>
    </button>
  )
}

export default AppIcon
