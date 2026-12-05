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

// Keep the iconic calm iOS 6 droplet aesthetic by default; allow opt-in via env flags.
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

        // Physically inspired optical shading for a single water droplet dome
        // using exact analytical hemisphere normals (no finite-difference re-evals).
        void applyDrop(
          inout vec3 col,
          vec2 delta,
          float r,
          vec2 stretch,
          float opacity,
          float shadowStrength,
          vec2 screenUv,
          vec3 lightDir
        ) {
          if (r <= 0.0001 || opacity <= 0.001) return;

          vec2 q = (delta / r) / stretch;
          // Subtle gravity sag: slightly narrower at top, fuller near the bottom.
          q.x *= 1.0 + 0.07 * clamp(q.y, -1.0, 1.0);

          float d = length(q);

          // Offset cast shadow opposite the overhead light lifts each bead off the glass.
          vec2 shadowOffset = vec2(-lightDir.x, -lightDir.y) * 0.34;
          float sd = length(q - shadowOffset);
          float dropMask = smoothstep(1.0, 0.85, d) * opacity;
          float castShadow = smoothstep(1.16, 0.32, sd) * (1.0 - dropMask) * opacity;
          col *= 1.0 - castShadow * 0.25 * shadowStrength;

          if (dropMask <= 0.001) return;

          // Exact analytical hemisphere normal.
          float r2 = min(dot(q, q), 0.999);
          vec3 N = normalize(vec3(q.x, q.y, sqrt(1.0 - r2)));

          // Inverted spherical refraction of the teal-to-grey glass backdrop.
          vec2 refrUv = clamp(screenUv - q * 0.055, 0.004, 0.996);
          vec3 refr = texture2D(iChannel0, refrUv).rgb;

          // Classic iOS 6 water-bead lensing: shaded upper dome, bright lower caustic,
          // and a crisp dark meniscus edge from total internal reflection.
          float topShade = smoothstep(-0.12, 0.92, q.y) * (0.35 + 0.65 * d);
          float bottomCaustic = smoothstep(0.12, -0.88, q.y) * smoothstep(1.0, 0.42, d);
          float meniscus = smoothstep(0.68, 0.96, d) * (1.0 - smoothstep(0.96, 1.0, d));

          vec3 dropCol = refr;
          dropCol *= 1.0 - topShade * 0.28 - meniscus * 0.24;
          dropCol += vec3(0.88, 0.96, 0.99) * bottomCaustic * 0.26;

          // Primary crisp pinpoint specular + soft dome sheen + opposite internal bounce.
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(lightDir + V);
          float specTight = pow(max(dot(N, H), 0.0), 54.0);
          float specSoft = pow(max(dot(N, H), 0.0), 9.0);
          vec3 bounceDir = normalize(vec3(-lightDir.x * 0.85, -lightDir.y * 0.9, 0.55));
          float specBounce = pow(max(dot(N, normalize(bounceDir + V)), 0.0), 22.0);

          dropCol += vec3(1.0) * (specTight * 0.64 + specSoft * 0.07 + specBounce * 0.16);

          col = mix(col, dropCol, dropMask);
        }

        // Rotated single-cell static/condensing droplet layer.
        // Radius, jitter, and threshold are evaluated strictly per-cell so neither
        // drops nor their cast shadows ever clip or split at cell edges.
        void applyCondensationLayer(
          inout vec3 col,
          vec2 uv,
          float scale,
          float angle,
          float densityThreshold,
          float minR,
          float maxR,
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

          // Evaluate vertical screen position at the cell center (constant per cell)
          // so the density gate and radius never vary across pixels of the same drop.
          vec2 cellUv = (rot2(-angle) * ((id + 0.5 - seedOffset) / scale)) / zoomScale;
          float cellScreenY = clamp((cellUv.y * 900.0) / max(uCssSize.y, 1.0) + 0.5, 0.0, 1.0);

          // Slightly higher density and size toward the upper half like iOS 6.
          float yWeight = mix(1.0 - topBias, 1.0 + topBias * 0.45, cellScreenY);
          if (n.z < densityThreshold / max(yWeight, 0.25)) return;

          // Gentle slow condensation breathing on a subset of beads.
          float breathe = 0.9 + 0.1 * sin(t * (0.18 + n.x * 0.18) + n.y * TAU);
          float r = mix(minR, maxR, n.x * n.x) * mix(0.85, 1.15, cellScreenY * topBias) * breathe;
          r = min(r, 0.205);

          float maxOffset = max(0.0, 0.48 - r * 1.55);
          vec2 center = (vec2(n.y, fract(n.x * 37.3 + n.z * 19.1)) - 0.5) * 2.0 * maxOffset;

          vec2 stretch = vec2(
            mix(0.93, 1.07, fract(n.x * 17.1)),
            mix(0.94, 1.08, fract(n.y * 23.7))
          );

          // Rotate delta back into screen orientation so light & gravity stay upright.
          vec2 delta = rot2(-angle) * (st - center);
          applyDrop(col, delta, r, stretch, 0.92, shadowStrength, screenUv, lightDir);
        }

        // Gravity-driven stick-slip sliding raindrop layer with pinned wake micro-beads.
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
          float colSpeed = mix(0.7, 1.35, colRand.x) * speedScale;
          float colShift = colRand.y * 12.0;

          vec2 uvScroll = uv;
          uvScroll.y += t * 0.12 * colSpeed + colShift;

          vec2 id = floor(uvScroll * grid);
          vec2 st = fract(uvScroll * grid) - 0.5;
          vec3 n = hash23(id + layerSeed * 19.3);

          if (n.z < spawnThreshold) return;

          // Smooth monotonic stick-slip cycle: surface-tension pauses alternate
          // with smooth gravity glides, fading cleanly at cell entry and exit.
          float ti = fract(t * 0.085 * colSpeed + n.z);
          float stickSlip = ti - 0.062 * sin(ti * TAU * 2.0);
          float vel = 1.0 - 0.78 * cos(ti * TAU * 2.0);
          float dropY = mix(0.35, -0.35, stickSlip);
          float life = smoothstep(0.0, 0.14, ti) * smoothstep(1.0, 0.84, ti);

          // World-Y horizontal meander so trailing micro-beads stay pinned on the
          // exact path the sliding drop traveled across the glass.
          float wy = uv.y * 15.0 + n.x * 24.0;
          float wiggle = (sin(wy) * 0.55 + sin(wy * 2.15 + n.y * TAU) * 0.25) * 0.21;
          float dropX = (n.x - 0.5) * 0.36 + wiggle;

          // Isotropic coordinates keep both main drop and trail beads truly circular.
          vec2 deltaIso = (st - vec2(dropX, dropY)) / grid;
          float rMain = baseRadius * mix(0.78, 1.24, n.y) * (0.45 + 0.55 * life);

          // Wet sheen + stationary trailing micro-beads left behind the drop.
          float trailDist = st.y - dropY;
          if (trailDist > 0.0) {
            float trailFade =
              smoothstep(0.0, 0.025, trailDist) *
              smoothstep(0.46, 0.0, trailDist) *
              life;
            float dxIso = (st.x - dropX) / grid.x;

            // Subtle clear wet track along the wake.
            float wetSheen = smoothstep(rMain * 0.55, 0.0, abs(dxIso)) * trailFade;
            col += vec3(0.9, 0.96, 0.99) * wetSheen * 0.032;

            // Pinned wake micro-beads quantized in world Y.
            float beadPitch = 46.0;
            float beadId = floor(uv.y * beadPitch);
            float beadLocalY = (fract(uv.y * beadPitch) - 0.5) / beadPitch;
            vec3 bn = hash23(vec2(colId * 31.0 + beadId, layerSeed * 11.0 + id.y * 7.0));

            if (bn.z > 0.44 && trailFade > 0.02) {
              float jitterX = (bn.x - 0.5) * rMain * 0.34;
              float jitterY = (bn.y - 0.5) * (0.42 / beadPitch);
              float rBead = rMain * mix(0.18, 0.34, bn.x) * sqrt(trailFade);
              vec2 beadDelta = vec2(dxIso - jitterX, beadLocalY - jitterY);
              applyDrop(
                col,
                beadDelta,
                rBead,
                vec2(0.98, 1.04),
                trailFade * 0.9,
                0.75,
                screenUv,
                lightDir
              );
            }
          }

          // Dynamic teardrop elongation proportional to instantaneous slide speed.
          vec2 stretch = vec2(1.0 - vel * 0.035, 1.0 + vel * 0.13);
          applyDrop(col, deltaIso, rMain, stretch, life, 1.05, screenUv, lightDir);
        }

        void main() {
          vec2 screenUv = vUv;
          float T = iTime;

          // Optional subtle zoom drift (disabled by default for stationary glass).
          float zoomScale = 1.0 + mix(0.0, -cos(T * 0.2) * 0.08, uEnableZoom);
          vec2 px = (screenUv - 0.5) * uCssSize;
          vec2 uv = (px / 900.0) * zoomScale;

          // Sample matching iOS 6 teal-to-grey base gradient.
          vec3 col = texture2D(iChannel0, screenUv).rgb;

          // Overhead top-left light with subtle damped cursor response.
          vec3 lightDir = normalize(vec3(
            -0.36 + uPointer.x * 0.22,
            0.64 + uPointer.y * 0.18,
            0.84
          ));

          // Layer 1: Fine sparkling condensation mist across the glass.
          applyCondensationLayer(
            col, uv, 36.0, 0.19, 0.36, 0.055, 0.135, 0.55, 3.1, zoomScale, 0.15, T, screenUv, lightDir
          );

          // Layer 2: Medium iOS 6 condensation droplets (rotated to avoid grid lines).
          applyCondensationLayer(
            col, uv, 17.5, 0.42, 0.62, 0.085, 0.185, 0.85, 11.7, zoomScale, 0.32, T, screenUv, lightDir
          );

          // Layer 3: Larger hero iOS 6 water beads (sparse, slightly biased upward).
          applyCondensationLayer(
            col, uv, 10.5, -0.33, 0.74, 0.105, 0.20, 1.0, 27.4, zoomScale, 0.45, T, screenUv, lightDir
          );

          // Layer 4: Secondary finer sliding drops with wake micro-beads.
          applySlidingLayer(
            col, uv, vec2(12.5, 2.2), 0.0085, 0.9, 0.56, 4.3, T, screenUv, lightDir
          );

          // Layer 5: Primary hero sliding drops with stick-slip motion and wake beads.
          applySlidingLayer(
            col, uv, vec2(7.5, 1.5), 0.0135, 1.05, 0.52, 13.9, T, screenUv, lightDir
          );

          // Optional thunder tint/flash (opt-in via VITE_WALLPAPER_THUNDER=true).
          if (uEnableThunder > 0.5) {
            float t2 = (T + 3.0) * 0.5;
            float colFade = sin(t2 * 0.2) * 0.5 + 0.5;
            col *= mix(vec3(1.0), vec3(0.84, 0.92, 1.24), colFade);
            float lightning = pow(max(0.0, sin(t2 + sin(t2))), 10.0);
            col *= 1.0 + lightning * 0.3;
          }

          // Very gentle corner vignette that preserves edge brightness and icon legibility.
          vec2 vc = screenUv - 0.5;
          col *= 1.0 - dot(vc, vc) * 0.16;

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
