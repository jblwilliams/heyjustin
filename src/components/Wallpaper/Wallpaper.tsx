/**
 * Wallpaper Component
 *
 * A scalable WebGL recreation of the iconic iOS 6 water droplet wallpaper.
 * VITE_WALLPAPER_THUNDER=true/false - Opt-in lightning/thunder accent (default: false)
 * VITE_WALLPAPER_FADE_SECONDS=0.6 - Fade-in duration (0 disables)
 * VITE_WALLPAPER_ZOOM=true/false - Opt-in subtle zoom drift (default: false)
 */

import React from 'react';
import './Wallpaper.css';
import { RainPhysicsRenderer } from './renderers/RainPhysicsRenderer';
import type { WallpaperProps } from './types';

/**
 * Main Wallpaper Component
 *
 * Renders the iOS 6 raindrop wallpaper.
 */
export const Wallpaper: React.FC<WallpaperProps> = ({
  children,
  className,
  variant = 'default',
  paused = false,
}) => {
  const containerClasses = [
    'wallpaper-container',
    variant === 'dark' ? 'wallpaper-container--dark' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses}>
      <RainPhysicsRenderer paused={paused} />

      {/* Content layer */}
      {children && <div className="wallpaper__content">{children}</div>}
    </div>
  );
};

export default Wallpaper;
