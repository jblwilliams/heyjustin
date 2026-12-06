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

// Keep the natural, backlit iOS 6 rain-on-glass aesthetic by default.
const ENABLE_THUNDER = parseFlag(import.meta.env.VITE_WALLPAPER_THUNDER, false);
const ENABLE_ZOOM = parseFlag(import.meta.env.VITE_WALLPAPER_ZOOM, false);
const FADE_SECONDS = parseNumber(import.meta.env.VITE_WALLPAPER_FADE_SECONDS, 0.6);
const STATIC_PREVIEW_TIME = 14.0;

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

        // Backlit transmissive lens shading for flat, natural water droplets on glass.
        // Matches real windowpane photography:
        // - Zero detached drop shadow (no floating 3D marble / ornament look)
        // - Flat-bottomed / smeared irregular water contours
        // - Crisp inverted mirror optics: deep slate-teal upper interior,
        //   luminous curved sky crescent hugging the lower inner rim, and a
        //   razor-clean dark meniscus edge.
        void applyLensDrop(
          inout vec3 col,
          vec2 delta,
          float r,
          vec2 stretch,
          float flattenBottom,
          float smearTilt,
          float organicSeed,
          float opacity,
          float contrastScale,
          vec2 screenUv
        ) {
          if (r <= 0.0001 || opacity <= 0.001) return;

          // Subtle organic rotation for resting smeared pools; vertical for sliders.
          vec2 q = rot2(smearTilt) * (delta / r);
          q /= stretch;

          // Softly flatten and broaden the lower resting pool while gently compressing
          // the upper crown so drops sit flat on the glass rather than puffing up like globes.
          float lowerHalf = smoothstep(0.15, -0.78, q.y);
          float upperHalf = smoothstep(-0.08, 0.88, q.y);
          q.y -= lowerHalf * flattenBottom * 0.16 * (0.45 + 0.55 * (1.0 - min(abs(q.x), 1.0)));
          q.y += upperHalf * flattenBottom * 0.05;
          q.x *= 1.0 - lowerHalf * flattenBottom * 0.10 + upperHalf * flattenBottom * 0.07;

          // Asymmetric hand-painted / real-surface-tension contour irregularity
          // (kidney-bean, flattened pebble, slightly smeared blotches).
          float ang = atan(q.y, q.x);
          float s1 = organicSeed * TAU;
          float s2 = fract(organicSeed * 17.3) * TAU;
          float s3 = fract(organicSeed * 43.1) * TAU;
          float contourNoise =
            0.095 * sin(2.0 * ang + s1) +
            0.058 * cos(3.0 * ang + s2) +
            0.026 * sin(4.0 * ang + s3);
          float d = length(q) * (1.0 + contourNoise);

          // Razor-clean optical edge against the softly defocused glass.
          float dropMask = smoothstep(1.0, 0.89, d) * opacity;
          if (dropMask <= 0.001) return;

          // Upright screen-aligned internal coordinate for consistent gravity optics
          // even when the drop's smeared blob contour is tilted.
          vec2 qUpright = rot2(-smearTilt) * q;

          // Sharp mip-0 inverted atmospheric refraction inside the water lens.
          vec2 refrOffset = vec2(qUpright.x * 0.15, qUpright.y * 0.28) + uPointer * 0.014;
          vec2 refrUv = clamp(screenUv - refrOffset, 0.005, 0.995);
          vec3 refr = texLod(iChannel0, refrUv, 0.0).rgb;

          // Crisp dark outer meniscus ring (total internal reflection along the perimeter).
          float meniscus = smoothstep(0.71, 0.96, d);

          // Upper inverted horizon/ground mirror: rich cool slate-teal filling the upper
          // interior like backlit rain on overcast glass (flat lens, never a 3D sphere).
          float upperDark =
            smoothstep(-0.20, 0.40, qUpright.y) *
            smoothstep(1.01, 0.50, d);

          // Luminous inverted overcast sky crescent hugging the lower inner rim.
          float lowerCrescent =
            smoothstep(0.10, -0.56, qUpright.y) *
            smoothstep(0.94, 0.52, d) *
            smoothstep(0.14, 0.66, d);

          // Subtle directional shift in the sky crescent as the cursor moves.
          float glareBias = clamp(1.0 - (qUpright.x - uPointer.x * 0.35) * 0.22, 0.72, 1.25);

          // Sample actual upper-sky tone from the backdrop so the mirror matches the scene.
          vec3 skyColor = texLod(
            iChannel0,
            vec2(clamp(screenUv.x - qUpright.x * 0.16, 0.02, 0.98), 0.96),
            0.8
          ).rgb;
          vec3 luminousSky = mix(skyColor, vec3(0.94, 0.97, 1.0), 0.68);

          // Compose crisp backlit water optics:
          // Deep slate-teal upper mirror + bright curved lower sky reflection.
          vec3 deepTone = refr * vec3(0.30, 0.38, 0.46);
          vec3 dropCol = mix(refr, deepTone, upperDark * 0.74 * contrastScale);
          dropCol = mix(dropCol, luminousSky, clamp(lowerCrescent * 0.86 * glareBias * contrastScale, 0.0, 0.92));

          // Crisp dark outer meniscus + whisper-thin bright sliver along the lower inner arc.
          float bottomEdgeSpark =
            smoothstep(0.70, 0.89, d) *
            smoothstep(0.97, 0.87, d) *
            smoothstep(0.02, -0.55, qUpright.y);
          float topInnerSliver =
            smoothstep(0.68, 0.87, d) *
            smoothstep(0.96, 0.85, d) *
            smoothstep(0.24, 0.78, qUpright.y) *
            smoothstep(0.45, -0.45, qUpright.x - uPointer.x * 0.3);

          dropCol *= 1.0 - meniscus * (0.44 * contrastScale);
          dropCol += vec3(0.95, 0.98, 1.0) * (bottomEdgeSpark * 0.38 + topInnerSliver * 0.15) * contrastScale;

          col = mix(col, dropCol, dropMask);
        }

        // Compute where active sliding rivulets have recently swept clear paths
        // across the glass so static condensation drops are wiped cleanly out of their wake.
        float computeSlidingSweep(
          vec2 uv,
          vec2 grid,
          float baseRadius,
          float speedScale,
          float spawnThreshold,
          float layerSeed,
          float t
        ) {
          float colId = floor(uv.x * grid.x);
          vec3 colRand = hash23(vec2(colId, layerSeed));
          float colSpeed = mix(0.68, 1.32, colRand.x) * speedScale;
          float colShift = colRand.y * 12.0;

          vec2 uvScroll = uv;
          uvScroll.y += t * 0.105 * colSpeed + colShift;

          vec2 id = floor(uvScroll * grid);
          vec2 st = fract(uvScroll * grid) - 0.5;
          vec3 n = hash23(id + layerSeed * 19.3);

          if (n.z < spawnThreshold) return 0.0;

          float ti = fract(t * 0.078 * colSpeed + n.z);
          float stickSlip = ti - 0.062 * sin(ti * TAU * 2.0);
          float dropY = mix(0.36, -0.36, stickSlip);
          float life = smoothstep(0.0, 0.14, ti) * smoothstep(1.0, 0.84, ti);

          float wy = uv.y * 17.0 + n.x * 24.0;
          float wiggle = (sin(wy) * 0.52 + sin(wy * 2.3 + n.y * TAU) * 0.24) * 0.20;
          float dropX = (n.x - 0.5) * 0.38 + wiggle;

          float trailDist = st.y - dropY;
          if (trailDist < -0.02) return 0.0;

          float trailFade =
            smoothstep(-0.02, 0.02, trailDist) *
            smoothstep(0.48, 0.0, trailDist) *
            life;
          float dxIso = abs((st.x - dropX) / grid.x);
          float rMain = baseRadius * mix(0.80, 1.22, n.y);
          return smoothstep(rMain * 1.15, rMain * 0.35, dxIso) * trailFade;
        }

        // Dense rotated single-cell layer of natural flattened / smeared clinging drops.
        void applyClingingLayer(
          inout vec3 col,
          vec2 uv,
          float scale,
          float angle,
          float densityThreshold,
          float minR,
          float maxR,
          float flattenAmount,
          float maxTilt,
          float contrastScale,
          float seedOffset,
          float zoomScale,
          float topBias,
          float sweepClear,
          float t,
          vec2 screenUv
        ) {
          vec2 ruv = rot2(angle) * uv * scale + seedOffset;
          vec2 id = floor(ruv);
          vec2 st = fract(ruv) - 0.5;
          vec3 n = hash23(id + seedOffset * 13.7);

          // Per-cell vertical position keeps density gate & radius constant across the cell.
          vec2 cellUv = (rot2(-angle) * ((id + 0.5 - seedOffset) / scale)) / zoomScale;
          float cellScreenY = clamp((cellUv.y * 900.0) / max(uCssSize.y, 1.0) + 0.5, 0.0, 1.0);

          float yWeight = mix(1.0 - topBias, 1.0 + topBias * 0.4, cellScreenY);
          if (n.z < densityThreshold / max(yWeight, 0.25)) return;

          // Subtle slow condensation swell on a subset of drops.
          float breathe = 0.94 + 0.06 * sin(t * (0.14 + n.x * 0.14) + n.y * TAU);
          float sizeFrac = n.x * n.x;
          float r = mix(minR, maxR, sizeFrac) * mix(0.88, 1.14, cellScreenY * topBias) * breathe;

          // Wider smeared shapes (natural puddles sitting flat on glass, NOT tall ornaments).
          float aspectRand = fract(n.x * 19.7 + n.y * 7.3);
          vec2 stretch = vec2(
            mix(0.98, 1.34, aspectRand),
            mix(0.78, 1.04, fract(n.y * 29.1))
          );

          // Bound radius and center jitter so stretched organic blobs never clip cell edges.
          float maxExtent = max(stretch.x, stretch.y) * 1.18;
          r = min(r, 0.44 / maxExtent);
          float maxOffset = max(0.0, 0.46 - r * maxExtent);
          vec2 center = (vec2(n.y, fract(n.x * 37.3 + n.z * 19.1)) - 0.5) * 2.0 * maxOffset;

          float smearTilt = (fract(n.z * 23.7 + n.x * 11.1) - 0.5) * 2.0 * maxTilt;
          float opacity = (1.0 - sweepClear * 0.85) * mix(0.84, 0.97, n.z);

          // Rotate delta into upright screen coordinates.
          vec2 delta = rot2(-angle) * (st - center);
          applyLensDrop(
            col,
            delta,
            r,
            stretch,
            flattenAmount * mix(0.55, 1.10, sizeFrac),
            smearTilt,
            fract(n.x * 13.7 + n.y * 9.1),
            opacity,
            contrastScale,
            screenUv
          );
        }

        // Streaming raindrop layer: thin meandering clear rivulet, pinned wake beads,
        // and a heavy, bottom-flattened sliding droplet head.
        void applySlidingLayer(
          inout vec3 col,
          vec2 uv,
          vec2 grid,
          float baseRadius,
          float speedScale,
          float spawnThreshold,
          float layerSeed,
          float t,
          vec2 screenUv
        ) {
          float colId = floor(uv.x * grid.x);
          vec3 colRand = hash23(vec2(colId, layerSeed));
          float colSpeed = mix(0.68, 1.32, colRand.x) * speedScale;
          float colShift = colRand.y * 12.0;

          vec2 uvScroll = uv;
          uvScroll.y += t * 0.105 * colSpeed + colShift;

          vec2 id = floor(uvScroll * grid);
          vec2 st = fract(uvScroll * grid) - 0.5;
          vec3 n = hash23(id + layerSeed * 19.3);

          if (n.z < spawnThreshold) return;

          // Smooth monotonic stick-slip motion: pauses under surface tension, then glides.
          float ti = fract(t * 0.078 * colSpeed + n.z);
          float stickSlip = ti - 0.062 * sin(ti * TAU * 2.0);
          float vel = 1.0 - 0.78 * cos(ti * TAU * 2.0);
          float dropY = mix(0.36, -0.36, stickSlip);
          float life = smoothstep(0.0, 0.14, ti) * smoothstep(1.0, 0.84, ti);

          // World-Y organic meander so the thin wet rivulet & wake beads stay pinned
          // to the exact jagged path on the glass.
          float wy = uv.y * 17.0 + n.x * 24.0;
          float wiggle = (sin(wy) * 0.52 + sin(wy * 2.3 + n.y * TAU) * 0.24) * 0.20;
          float dropX = (n.x - 0.5) * 0.38 + wiggle;

          vec2 deltaIso = (st - vec2(dropX, dropY)) / grid;
          float rMain = baseRadius * mix(0.80, 1.22, n.y) * (0.45 + 0.55 * life);

          float trailDist = st.y - dropY;
          if (trailDist > 0.0) {
            float trailFade =
              smoothstep(0.0, 0.025, trailDist) *
              smoothstep(0.46, 0.0, trailDist) *
              life;
            float dxIso = (st.x - dropX) / grid.x;

            // Delicate, uneven liquid filament that pinches and glistens softly along
            // its swept track without looking like uniform double-rail lines.
            float widthPinch = 0.55 + 0.45 * sin(uv.y * 54.0 + n.y * TAU) * cos(uv.y * 23.0 + n.x * TAU);
            float rivuletWidth = rMain * mix(0.07, 0.17, smoothstep(0.28, 0.0, trailDist)) * widthPinch;
            float absDx = abs(dxIso);
            float rivuletCore = smoothstep(rivuletWidth, rivuletWidth * 0.15, absDx) * trailFade;
            float rivuletRim =
              smoothstep(rivuletWidth * 1.55, rivuletWidth * 0.65, absDx) *
              (1.0 - rivuletCore) *
              trailFade;
            float sideBias = smoothstep(-rivuletWidth, rivuletWidth, dxIso);
            vec3 clearGlass = texLod(iChannel0, screenUv, 0.25).rgb;
            col = mix(col, clearGlass * 1.03 + vec3(0.015, 0.022, 0.03), rivuletCore * 0.42);
            col *= 1.0 - rivuletRim * mix(0.075, 0.02, sideBias);
            col += vec3(0.04, 0.05, 0.06) * rivuletRim * sideBias;

            // Stationary tiny wake droplets left behind along the meandering path.
            float beadPitch = 54.0;
            float beadId = floor(uv.y * beadPitch);
            float beadLocalY = (fract(uv.y * beadPitch) - 0.5) / beadPitch;
            vec3 bn = hash23(vec2(colId * 31.0 + beadId, layerSeed * 11.0 + id.y * 7.0));

            if (bn.z > 0.36 && trailFade > 0.02) {
              float jitterX = (bn.x - 0.5) * rMain * 0.30;
              float jitterY = (bn.y - 0.5) * (0.38 / beadPitch);
              float rBead = rMain * mix(0.16, 0.33, bn.x) * sqrt(trailFade);
              vec2 beadDelta = vec2(dxIso - jitterX, beadLocalY - jitterY);
              applyLensDrop(
                col,
                beadDelta,
                rBead,
                vec2(0.95, 1.10),
                0.35,
                0.0,
                bn.y,
                trailFade * 0.92,
                0.82,
                screenUv
              );
            }
          }

          // Sliding drop head: heavy, plump bottom contact pool with gentle top taper.
          vec2 headStretch = vec2(0.95 - vel * 0.03, 1.08 + vel * 0.12);
          applyLensDrop(
            col,
            deltaIso,
            rMain,
            headStretch,
            0.42,
            0.0,
            n.x,
            life,
            0.98,
            screenUv
          );
        }

        void main() {
          vec2 screenUv = vUv;
          float T = iTime;

          // Optional subtle zoom drift (disabled by default for stationary glass).
          float zoomScale = 1.0 + mix(0.0, -cos(T * 0.2) * 0.08, uEnableZoom);
          vec2 px = (screenUv - 0.5) * uCssSize;
          vec2 uv = (px / 900.0) * zoomScale;

          // Softly out-of-focus atmospheric glass backdrop (mip 3.0) so sharp mip-0
          // backlit lens drops stand out with natural mirror-like clarity.
          vec3 col = texLod(iChannel0, screenUv, 3.0).rgb;

          // Pre-compute swept wake mask from sliding drops so clinging condensation
          // clears naturally wherever a rivulet has just streamed down.
          float sweepClear = max(
            computeSlidingSweep(uv, vec2(12.0, 2.1), 0.0082, 0.88, 0.48, 4.3, T),
            computeSlidingSweep(uv, vec2(7.2, 1.45), 0.0128, 1.0, 0.44, 13.9, T)
          );

          // Layer 1: Dense field of tiny crisp pinhead micro-droplets across the glass.
          applyClingingLayer(
            col, uv, 76.0, 0.14, 0.20, 0.10, 0.22, 0.30, 0.35, 0.66, 2.3, zoomScale, 0.08, sweepClear, T, screenUv
          );

          // Layer 2: Dense small irregular clinging drops filling the glass naturally.
          applyClingingLayer(
            col, uv, 42.0, 0.34, 0.26, 0.11, 0.22, 0.50, 0.42, 0.80, 9.7, zoomScale, 0.14, sweepClear, T, screenUv
          );

          // Layer 3: Medium flattened / smeared drops with organic contours.
          applyClingingLayer(
            col, uv, 24.0, -0.47, 0.38, 0.11, 0.23, 0.68, 0.38, 0.90, 19.4, zoomScale, 0.20, sweepClear, T, screenUv
          );

          // Layer 4: Larger smeared & bottom-flattened puddles scattered naturally.
          applyClingingLayer(
            col, uv, 14.0, 0.22, 0.54, 0.12, 0.24, 0.82, 0.30, 0.98, 31.8, zoomScale, 0.26, sweepClear, T, screenUv
          );

          // Layer 5: Secondary streaming rivulets & wake micro-beads.
          applySlidingLayer(
            col, uv, vec2(12.0, 2.1), 0.0082, 0.88, 0.48, 4.3, T, screenUv
          );

          // Layer 6: Primary streaming rivulets & heavy sliding drop heads.
          applySlidingLayer(
            col, uv, vec2(7.2, 1.45), 0.0128, 1.0, 0.44, 13.9, T, screenUv
          );

          // Optional thunder tint/flash (opt-in via VITE_WALLPAPER_THUNDER=true).
          if (uEnableThunder > 0.5) {
            float t2 = (T + 3.0) * 0.5;
            float colFade = sin(t2 * 0.2) * 0.5 + 0.5;
            col *= mix(vec3(1.0), vec3(0.84, 0.92, 1.24), colFade);
            float lightning = pow(max(0.0, sin(t2 + sin(t2))), 10.0);
            col *= 1.0 + lightning * 0.3;
          }

          // Subtle edge vignette preserving icon legibility and atmospheric depth.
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

  // Track subtle cursor position for gentle specular reflection shift inside drops.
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
