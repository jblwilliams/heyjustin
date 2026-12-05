/**
 * Wallpaper Types
 *
 * Shared TypeScript interfaces for the iOS 6 raindrop wallpaper
 * and its WebGL renderer.
 */

/**
 * Props for the WebGL raindrop renderer
 */
export interface RendererProps {
  /** Optional CSS class name */
  className?: string;
  /** Pause continuous animation frames when wallpaper is occluded */
  paused?: boolean;
}

/**
 * Props for the main Wallpaper component
 */
export interface WallpaperProps {
  /** Content to render on top of wallpaper */
  children?: React.ReactNode;
  /** Optional CSS class name */
  className?: string;
  /** Color variant */
  variant?: 'default' | 'dark';
  /** Pause continuous animation frames when wallpaper is occluded */
  paused?: boolean;
}
