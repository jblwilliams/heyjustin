import * as THREE from 'three';

const readCssVar = (name: string, fallback: string): string => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const wallpaperElement = document.querySelector('.wallpaper-container');
  const source = (wallpaperElement instanceof Element ? wallpaperElement : document.documentElement) as Element;
  const value = getComputedStyle(source).getPropertyValue(name).trim();
  return value || fallback;
};

export const createWallpaperGradientTexture = (width = 512, height = 1024) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  // Mirror `src/components/Wallpaper/Wallpaper.css` so the CSS fallback and the
  // shader renderer share the exact iOS 6 teal-to-silver palette.
  gradient.addColorStop(0.0, readCssVar('--wallpaper-top', '#4fa5b5'));
  gradient.addColorStop(0.06, readCssVar('--wallpaper-upper', '#6aacb8'));
  gradient.addColorStop(0.16, readCssVar('--wallpaper-mid-upper', '#88b5bb'));
  gradient.addColorStop(0.36, readCssVar('--wallpaper-mid', '#a0baba'));
  gradient.addColorStop(0.56, readCssVar('--wallpaper-mid-lower', '#afbfbf'));
  gradient.addColorStop(0.76, readCssVar('--wallpaper-lower', '#b8c2c2'));
  gradient.addColorStop(0.92, readCssVar('--wallpaper-bottom', '#bec6c6'));

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle painterly atmospheric light & overcast bokeh so clear droplets have
  // genuine soft-vs-sharp optical refraction and mirror reflection to pick up.
  const drawAtmosphereGlow = (
    cx: number,
    cy: number,
    r: number,
    innerColor: string,
    outerColor: string,
  ) => {
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    glow.addColorStop(0, innerColor);
    glow.addColorStop(1, outerColor);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  };

  // Soft overcast sky break near upper-left & upper-right
  drawAtmosphereGlow(
    width * 0.28,
    height * 0.14,
    width * 0.62,
    'rgba(218, 242, 246, 0.16)',
    'rgba(218, 242, 246, 0)',
  );
  drawAtmosphereGlow(
    width * 0.78,
    height * 0.24,
    width * 0.55,
    'rgba(195, 228, 234, 0.12)',
    'rgba(195, 228, 234, 0)',
  );
  // Subtle cool-slate misty depth near middle and lower corners
  drawAtmosphereGlow(
    width * 0.62,
    height * 0.58,
    width * 0.68,
    'rgba(78, 108, 118, 0.08)',
    'rgba(78, 108, 118, 0)',
  );
  drawAtmosphereGlow(
    width * 0.2,
    height * 0.78,
    width * 0.58,
    'rgba(225, 234, 236, 0.10)',
    'rgba(225, 234, 236, 0)',
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  // Mipmaps let the glass background sample softly out-of-focus while droplets
  // focus sharp inverted reflections at mip 0.
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};
