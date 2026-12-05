import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '@/utils/motion';
import type { RendererProps } from '../types';
import { createWallpaperGradientTexture } from './gradientTexture';

const parseFlag = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') {
    return false;
  }
  return fallback;
};

const parseNumber = (value: string | undefined, fallback: number): number => {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

// Keep the calm, painterly iOS 6 water-on-glass aesthetic by default.
const ENABLE_THUNDER = parseFlag(import.meta.env.VITE_WALLPAPER_THUNDER, false);
const ENABLE_ZOOM = parseFlag(import.meta.env.VITE_WALLPAPER_ZOOM, false);
const FADE_SECONDS = parseNumber(import.meta.env.VITE_WALLPAPER_FADE_SECONDS, 0.6);
const STATIC_PREVIEW_TIME = 12.0;

interface RainPlaneProps {
  paused: boolean;
  reducedMotion: boolean;
}

const RainPlane: React.FC<RainPlaneProps> = ({ paused, reducedMotion }) => {
  const { size, invalidate } = useThree();
  const targetPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const windowTexture = useMemo(() => createWallpaperGradientTexture(), []);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        iTime: { value: reducedMotion ? STATIC_PREVIEW_TIME : 0 },
        uCssSize: { value: new THREE.Vector2(640, 960) },
        uPointer: { value: new THREE.Vector2(0, 0) },
        iChannel0: { value: windowTexture },
        uEnableThunder: { value: ENABLE_THUNDER ? 1 : 0 },
        uEnableZoom: { value: ENABLE_ZOOM ? 1 : 0 },
        uFadeSeconds: { value: reducedMotion ? 0 : Math.max(0, FADE_SECONDS) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;

        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D iChannel0;
        uniform vec2 uCssSize;
        uniform vec2 uPointer;
        uniform float iTime;
        uniform float uEnableThunder;
        uniform float uEnableZoom;
        uniform float uFadeSeconds;

        varying vec2 vUv;

        const float TAU = 6.28318530718;

        vec3 hash23(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yxz + 33.33);
          return fract((p3.xxy + p3.yzz) * p3.zyx);
        }

        mat2 rot2(float a) {
          float c = cos(a);
          float s = sin(a);
          return mat2(c, -s, s, c);
        }

        vec4 texLod(sampler2D sampler, vec2 uv, float lod) {
          return texture2DLodEXT(sampler, uv, clamp(lod, 0.0, 8.0));
        }

        // Low-profile, painterly water-on-glass shading with natural teardrop
        // silhouettes and mirror-like inverted atmospheric refraction.
        void applyDrop(
          inout vec3 col,
          vec2 delta,
          float r,
          vec2 stretch,
          float teardrop,
          float organicSeed,
          float opacity,
          float shadowStrength,
          vec2 screenUv,
          vec3 lightDir
        ) {
          if (r <= 0.0001 || opacity <= 0.001) return;

          vec2 q = (delta / r) / stretch;

          // Natural gravity-weighted water contour (rounded teardrop, never pointy):
          // upper half narrows smoothly with a rounded dome while the lower belly
          // sits fuller and heavier against the glass.
          float upperTaper = smoothstep(-0.25, 1.0, q.y);
          float lowerBelly = smoothstep(0.15, -0.82, q.y);
          q.x *= 1.0 + teardrop * (upperTaper * 0.62 - lowerBelly * 0.14);
          q.y *= 1.0 - teardrop * upperTaper * 0.16;

          // Subtle organic hand-painted contour variation so resting droplets
          // feel natural rather than geometric circles.
          float ang = atan(q.y, q.x);
          float wobble =
            0.055 * sin(2.0 * ang + organicSeed * TAU) +
            0.032 * cos(3.0 * ang - organicSeed * 9.7);
          float d = length(q) * (1.0 + wobble * (0.45 + 0.55 * (1.0 - teardrop)));

          // Feather edge softly so droplets sit flush on the glass like real liquid.
          float dropMask = smoothstep(1.0, 0.87, d) * opacity;

          // Tight, understated contact shadow hugging the heavy bottom edge
          // (no detached dark cartoon drop-shadow halo).
          vec2 contactOffset = vec2(-lightDir.x * 0.08, -0.12 - teardrop * 0.03);
          float sd = length((q - contactOffset) * vec2(0.96, 1.04));
          float contactShadow = smoothstep(1.05, 0.60, sd) * (1.0 - dropMask) * opacity;
          col *= 1.0 - contactShadow * 0.10 * shadowStrength;

          if (dropMask <= 0.001) return;

          // Low-profile analytical dome normal (flatter water contact angle
          // avoids the thick spherical marble / cartoon bubble look).
          float r2 = min(d * d, 0.999);
          float nz = sqrt(1.0 - r2);
          vec3 N = normalize(vec3(q.x * 0.72, q.y * 0.72, nz + 0.32));

          // Painterly mirror/lens effect:
          // Outside the drop the glass is softly misty; inside, the clear
          // convex water film acts like a sharp tiny mirror reflecting the
          // inverted sky/atmosphere at crisp mip 0.
          vec2 refrOffset = vec2(q.x * 0.16, q.y * 0.28) + uPointer * 0.015;
          vec2 refrUv = clamp(screenUv - refrOffset, 0.005, 0.995);
          vec3 refr = texLod(iChannel0, refrUv, 0.0).rgb;

          // Inverted vertical atmospheric mirror:
          // - Upper inner crescent reflects deeper cool horizon tone
          // - Lower inner belly catches luminous overcast sky reflection
          float upperReflect = smoothstep(-0.12, 0.82, q.y) * smoothstep(0.16, 0.94, d);
          float lowerSkyMirror = smoothstep(0.06, -0.78, q.y) * smoothstep(0.98, 0.30, d);

          // Sample the actual bright upper-sky tint for authentic mirror continuity.
          vec3 skyTint = texLod(iChannel0, vec2(clamp(screenUv.x - q.x * 0.18, 0.02, 0.98), 0.96), 1.0).rgb;
          vec3 mirrorBright = mix(skyTint, vec3(0.88, 0.94, 0.97), 0.48);

          vec3 dropCol = refr;
          dropCol *= 1.0 - upperReflect * 0.18;
          dropCol = mix(dropCol, mirrorBright, lowerSkyMirror * 0.36);

          // Whisper-thin liquid Fresnel edge (crisp painterly glass meniscus).
          float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.8);
          float thinRim = smoothstep(0.84, 0.97, d) * (1.0 - smoothstep(0.97, 1.0, d));
          dropCol *= 1.0 - thinRim * 0.12;
          dropCol += mirrorBright * fresnel * 0.10;

          // Delicate, tight realistic grazing glint on the upper curved shoulder.
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(lightDir + V);
          float specGlint = pow(max(dot(N, H), 0.0), 104.0);
          float specSheen = pow(max(dot(N, H), 0.0), 14.0);
          vec3 lowerBounce = normalize(vec3(-lightDir.x * 0.6, -lightDir.y * 0.85, 0.7));
          float bounceGlint = pow(max(dot(N, normalize(lowerBounce + V)), 0.0), 36.0);

          dropCol += vec3(0.96, 0.99, 1.0) * (specGlint * 0.34 + specSheen * 0.03 + bounceGlint * 0.10);

          col = mix(col, dropCol, dropMask);
        }

        // Rotated single-cell static/condensing droplet layer.
        // Radius, jitter, and threshold are evaluated strictly per-cell so neither
        // drops nor their contact shadows ever clip or split at cell edges.
        void applyCondensationLayer(
          inout vec3 col,
          vec2 uv,
          float scale,
          float angle,
          float densityThreshold,
          float minR,
          float maxR,
          float teardropAmount,
          float shadowStrength,
          float seedOffset,
          float zoomScale,
          float topBias,
          float t,
          vec2 screenUv,
          vec3 lightDir
        ) {
          vec2 ruv = rot2(angle) * uv * scale + seedOffset;
          vec2 id = floor(ruv);
          vec2 st = fract(ruv) - 0.5;
          vec3 n = hash23(id + seedOffset * 13.7);

          // Evaluate vertical screen position at cell center (constant per cell).
          vec2 cellUv = (rot2(-angle) * ((id + 0.5 - seedOffset) / scale)) / zoomScale;
          float cellScreenY = clamp((cellUv.y * 900.0) / max(uCssSize.y, 1.0) + 0.5, 0.0, 1.0);

          float yWeight = mix(1.0 - topBias, 1.0 + topBias * 0.45, cellScreenY);
          if (n.z < densityThreshold / max(yWeight, 0.25)) return;

          // Subtle slow condensation breathing on a subset of drops.
          float breathe = 0.93 + 0.07 * sin(t * (0.14 + n.x * 0.14) + n.y * TAU);
          float sizeFrac = n.x * n.x;
          float r = mix(minR, maxR, sizeFrac) * mix(0.86, 1.14, cellScreenY * topBias) * breathe;
          r = min(r, 0.185);

          // Keep the slightly elongated teardrop tail + contact shadow strictly inside cell.
          float maxOffset = max(0.0, 0.47 - r * 1.65);
          vec2 center = (vec2(n.y, fract(n.x * 37.3 + n.z * 19.1)) - 0.5) * 2.0 * maxOffset;

          // Larger clinging drops sag slightly more into a natural pear/teardrop shape.
          float localTeardrop = teardropAmount * mix(0.55, 1.15, sizeFrac);
          vec2 stretch = vec2(
            mix(0.88, 1.02, fract(n.x * 17.1)),
            mix(1.02, 1.24, fract(n.y * 23.7))
          );

          // Rotate delta back into upright screen coordinates so gravity points straight down.
          vec2 delta = rot2(-angle) * (st - center);
          applyDrop(
            col,
            delta,
            r,
            stretch,
            localTeardrop,
            fract(n.x * 11.3 + n.y * 5.7),
            0.90,
            shadowStrength,
            screenUv,
            lightDir
          );
        }

        // Gravity-driven stick-slip sliding teardrop layer with pinned wake micro-beads.
        void applySlidingLayer(
          inout vec3 col,
          vec2 uv,
          vec2 grid,
          float baseRadius,
          float speedScale,
          float spawnThreshold,
          float layerSeed,
          float t,
          vec2 screenUv,
          vec3 lightDir
        ) {
          float colId = floor(uv.x * grid.x);
          vec3 colRand = hash23(vec2(colId, layerSeed));
          float colSpeed = mix(0.68, 1.32, colRand.x) * speedScale;
          float colShift = colRand.y * 12.0;

          vec2 uvScroll = uv;
          uvScroll.y += t * 0.11 * colSpeed + colShift;

          vec2 id = floor(uvScroll * grid);
          vec2 st = fract(uvScroll * grid) - 0.5;
          vec3 n = hash23(id + layerSeed * 19.3);

          if (n.z < spawnThreshold) return;

          // Smooth monotonic stick-slip cycle: surface-tension pauses alternate
          // with smooth gravity glides, fading cleanly at cell entry and exit.
          float ti = fract(t * 0.08 * colSpeed + n.z);
          float stickSlip = ti - 0.062 * sin(ti * TAU * 2.0);
          float vel = 1.0 - 0.78 * cos(ti * TAU * 2.0);
          float dropY = mix(0.34, -0.34, stickSlip);
          float life = smoothstep(0.0, 0.14, ti) * smoothstep(1.0, 0.84, ti);

          // World-Y horizontal meander so trailing wake beads stay pinned on the
          // exact curved path the sliding teardrop traveled across the glass.
          float wy = uv.y * 14.5 + n.x * 24.0;
          float wiggle = (sin(wy) * 0.55 + sin(wy * 2.15 + n.y * TAU) * 0.25) * 0.21;
          float dropX = (n.x - 0.5) * 0.36 + wiggle;

          vec2 deltaIso = (st - vec2(dropX, dropY)) / grid;
          float rMain = baseRadius * mix(0.78, 1.22, n.y) * (0.45 + 0.55 * life);

          // Clear wet wake track + stationary teardrop micro-beads behind the sliding drop.
          float trailDist = st.y - dropY;
          if (trailDist > 0.0) {
            float trailFade =
              smoothstep(0.0, 0.025, trailDist) *
              smoothstep(0.45, 0.0, trailDist) *
              life;
            float dxIso = (st.x - dropX) / grid.x;

            // The sliding drop wipes the subtle mist, leaving a clearer glassy film track.
            float trackMask = smoothstep(rMain * 0.62, 0.0, abs(dxIso)) * trailFade;
            vec3 clearTrack = texLod(iChannel0, screenUv, 0.5).rgb;
            col = mix(col, clearTrack * 1.02 + vec3(0.015, 0.02, 0.025), trackMask * 0.45);

            // Pinned wake micro-beads quantized in world Y.
            float beadPitch = 44.0;
            float beadId = floor(uv.y * beadPitch);
            float beadLocalY = (fract(uv.y * beadPitch) - 0.5) / beadPitch;
            vec3 bn = hash23(vec2(colId * 31.0 + beadId, layerSeed * 11.0 + id.y * 7.0));

            if (bn.z > 0.44 && trailFade > 0.02) {
              float jitterX = (bn.x - 0.5) * rMain * 0.30;
              float jitterY = (bn.y - 0.5) * (0.40 / beadPitch);
              float rBead = rMain * mix(0.17, 0.32, bn.x) * sqrt(trailFade);
              vec2 beadDelta = vec2(dxIso - jitterX, beadLocalY - jitterY);
              applyDrop(
                col,
                beadDelta,
                rBead,
                vec2(0.88, 1.22),
                0.55,
                bn.y,
                trailFade * 0.88,
                0.7,
                screenUv,
                lightDir
              );
            }
          }

          // Pronounced natural teardrop silhouette that elongates as velocity increases.
          float slideTeardrop = clamp(0.72 + vel * 0.20, 0.65, 1.0);
          vec2 stretch = vec2(0.86 - vel * 0.03, 1.18 + vel * 0.18);
          applyDrop(
            col,
            deltaIso,
            rMain,
            stretch,
            slideTeardrop,
            n.x,
            life,
            0.95,
            screenUv,
            lightDir
          );
        }

        void main() {
          vec2 screenUv = vUv;
          float T = iTime;

          // Optional subtle zoom drift (disabled by default for stationary glass).
          float zoomScale = 1.0 + mix(0.0, -cos(T * 0.2) * 0.08, uEnableZoom);
          vec2 px = (screenUv - 0.5) * uCssSize;
          vec2 uv = (px / 900.0) * zoomScale;

          // Softly defocused misty glass backdrop (mip 2.8) so sharp mip-0 droplets
          // stand out with a natural painterly mirror/lens contrast.
          vec3 col = texLod(iChannel0, screenUv, 2.8).rgb;

          // Soft overhead light with subtle damped cursor response.
          vec3 lightDir = normalize(vec3(
            -0.30 + uPointer.x * 0.20,
            0.68 + uPointer.y * 0.16,
            0.86
          ));

          // Layer 1: Fine condensation mist across the glass (subtle, organic).
          applyCondensationLayer(
            col, uv, 38.0, 0.19, 0.38, 0.048, 0.115, 0.18, 0.45, 3.1, zoomScale, 0.15, T, screenUv, lightDir
          );

          // Layer 2: Medium natural gravity-weighted clinging drops.
          applyCondensationLayer(
            col, uv, 17.5, 0.42, 0.64, 0.075, 0.16, 0.36, 0.75, 11.7, zoomScale, 0.30, T, screenUv, lightDir
          );

          // Layer 3: Larger gravity-weighted clinging teardrops (rounded pear contour).
          applyCondensationLayer(
            col, uv, 10.8, -0.33, 0.76, 0.095, 0.18, 0.52, 0.90, 27.4, zoomScale, 0.42, T, screenUv, lightDir
          );

          // Layer 4: Secondary finer sliding teardrops with wake micro-beads.
          applySlidingLayer(
            col, uv, vec2(12.5, 2.2), 0.0078, 0.88, 0.56, 4.3, T, screenUv, lightDir
          );

          // Layer 5: Primary sliding teardrops with stick-slip motion and wake beads.
          applySlidingLayer(
            col, uv, vec2(7.5, 1.5), 0.0122, 1.0, 0.52, 13.9, T, screenUv, lightDir
          );

          // Optional thunder tint/flash (opt-in via VITE_WALLPAPER_THUNDER=true).
          if (uEnableThunder > 0.5) {
            float t2 = (T + 3.0) * 0.5;
            float colFade = sin(t2 * 0.2) * 0.5 + 0.5;
            col *= mix(vec3(1.0), vec3(0.84, 0.92, 1.24), colFade);
            float lightning = pow(max(0.0, sin(t2 + sin(t2))), 10.0);
            col *= 1.0 + lightning * 0.3;
          }

          // Very gentle corner vignette preserving edge brightness and icon legibility.
          vec2 vc = screenUv - 0.5;
          col *= 1.0 - dot(vc, vc) * 0.14;

          float fade = uFadeSeconds <= 0.0 ? 1.0 : smoothstep(0.0, uFadeSeconds, T);
          gl_FragColor = linearToOutputTexel(vec4(col, fade));
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    // Only instantiate once; reducedMotion uniform updates cleanly in effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowTexture]);

  // Dispose GPU resources cleanly on unmount.
  useEffect(() => {
    return () => {
      material.dispose();
      windowTexture.dispose();
    };
  }, [material, windowTexture]);

  // Update CSS size uniform only when viewport dimensions change.
  useEffect(() => {
    material.uniforms.uCssSize.value.set(Math.max(1, size.width), Math.max(1, size.height));
    invalidate();
  }, [invalidate, material, size.height, size.width]);

  // Sync reduced-motion mode to a crisp, fully formed static frame.
  useEffect(() => {
    if (reducedMotion) {
      material.uniforms.iTime.value = STATIC_PREVIEW_TIME;
      material.uniforms.uFadeSeconds.value = 0;
      material.uniforms.uPointer.value.set(0, 0);
      invalidate();
    } else {
      material.uniforms.uFadeSeconds.value = Math.max(0, FADE_SECONDS);
    }
  }, [invalidate, material, reducedMotion]);

  // Track subtle cursor position for gentle specular highlight glint on glass beads.
  useEffect(() => {
    if (paused || reducedMotion) {
      targetPointerRef.current = { x: 0, y: 0 };
      return;
    }

    const handlePointerMove = (event: PointerEvent): void => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      targetPointerRef.current = {
        x: (event.clientX / w) * 2 - 1,
        y: -((event.clientY / h) * 2 - 1),
      };
    };

    const handlePointerLeave = (): void => {
      targetPointerRef.current = { x: 0, y: 0 };
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [paused, reducedMotion]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const clampedDelta = Math.min(delta, 1 / 30);
    material.uniforms.iTime.value += clampedDelta;

    const pointer = material.uniforms.uPointer.value as THREE.Vector2;
    const target = targetPointerRef.current;
    const damp = 1 - Math.exp(-clampedDelta * 5.5);
    pointer.x += (target.x - pointer.x) * damp;
    pointer.y += (target.y - pointer.y) * damp;
  });

  return (
    <mesh material={material} position={[0, 0, 0]}>
      <planeGeometry args={[Math.max(1, size.width), Math.max(1, size.height)]} />
    </mesh>
  );
};

export const RainPhysicsRenderer: React.FC<RendererProps> = ({
  className,
  paused = false,
}) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent): void => setReducedMotion(event.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const demandOnly = paused || reducedMotion;

  return (
    <div
      className={className}
      style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
    >
      <Canvas
        frameloop={demandOnly ? 'demand' : 'always'}
        orthographic
        camera={{ position: [0, 0, 10], zoom: 1 }}
        dpr={[1, 2]}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
        style={{ width: '100%', height: '100%' }}
      >
        <RainPlane paused={paused} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
};

export default RainPhysicsRenderer;
