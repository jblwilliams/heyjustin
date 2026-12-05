import { useLayoutEffect, useRef } from 'react'
import type { Photo } from '@/data/albums'
import './FanOutTransition.css'

const IOS6_PHOTO_EASE = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
const FLY_DURATION = 380
const REDUCED_DURATION = 180
const STAGGER_MS = 12
const MAX_STAGGER_MS = 60

export const STACK_MAX_PHOTO = 132

export const getStackPhotoSize = (photo: Photo): { width: number; height: number } => {
  const { width, height } = photo.dimensions.thumb
  const aspect = width / height || 1
  if (aspect >= 1) {
    return { width: STACK_MAX_PHOTO, height: STACK_MAX_PHOTO / aspect }
  }
  return { width: STACK_MAX_PHOTO * aspect, height: STACK_MAX_PHOTO }
}

export const getStackRotationForFromTop = (fromTop: number): number => {
  if (fromTop === 0) return 0
  if (fromTop === 1) return 4
  if (fromTop === 2) return -5
  return fromTop % 2 === 0 ? -2 : 2
}

export interface FanOutLayoutItem {
  photo: Photo
  width: number
  height: number
  x: number
  y: number
}

interface FanOutTransitionProps {
  origin: { x: number; y: number; width: number; height: number }
  gridLayout: FanOutLayoutItem[]
  direction?: 'open' | 'close'
  onComplete: () => void
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function FanOutTransition({
  origin,
  gridLayout,
  direction = 'open',
  onComplete,
}: FanOutTransitionProps) {
  const photoRefs = useRef<(HTMLDivElement | null)[]>([])
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useLayoutEffect(() => {
    const total = gridLayout.length
    if (total === 0) {
      onCompleteRef.current()
      return
    }

    const reduced = prefersReducedMotion()
    const animations: Animation[] = []
    let cancelled = false

    gridLayout.forEach((item, index) => {
      const node = photoRefs.current[index]
      if (!node) return

      // Album cover stack shows the last 3 photos with the last photo on top.
      const fromTop = total - 1 - index
      const isHiddenInStack = fromTop >= 3
      const stackRotation = getStackRotationForFromTop(fromTop)
      const stackSize = getStackPhotoSize(item.photo)

      // Exact uniform scale: stack photo preserves the photo's natural aspect
      // ratio, matching item.width / item.height with zero crop or border jump.
      const stackScale = item.width > 0 ? stackSize.width / item.width : 0.5

      const stackX = origin.x - item.width / 2
      const stackY = origin.y - item.height / 2

      const stackTransform = `translate3d(${stackX}px, ${stackY}px, 0) scale(${stackScale}) rotate(${stackRotation}deg)`
      const gridTransform = `translate3d(${item.x}px, ${item.y}px, 0) scale(1) rotate(0deg)`

      // Peel from top card down on open; rebuild stack bottom-to-top on close.
      const delay = reduced
        ? 0
        : Math.min(
            (direction === 'open' ? fromTop : total - 1 - fromTop) * STAGGER_MS,
            MAX_STAGGER_MS,
          )

      let keyframes: Keyframe[]
      if (reduced) {
        keyframes =
          direction === 'open'
            ? [
                { transform: `translate3d(${item.x}px, ${item.y}px, 0) scale(0.96)`, opacity: 0 },
                { transform: gridTransform, opacity: 1 },
              ]
            : [
                { transform: gridTransform, opacity: 1 },
                { transform: `translate3d(${item.x}px, ${item.y}px, 0) scale(0.96)`, opacity: 0 },
              ]
      } else if (direction === 'open') {
        keyframes = isHiddenInStack
          ? [
              { transform: stackTransform, opacity: 0, offset: 0 },
              { opacity: 1, offset: 0.25 },
              { transform: gridTransform, opacity: 1, offset: 1 },
            ]
          : [
              { transform: stackTransform, opacity: 1 },
              { transform: gridTransform, opacity: 1 },
            ]
      } else {
        keyframes = isHiddenInStack
          ? [
              { transform: gridTransform, opacity: 1, offset: 0 },
              { opacity: 1, offset: 0.72 },
              { transform: stackTransform, opacity: 0, offset: 1 },
            ]
          : [
              { transform: gridTransform, opacity: 1 },
              { transform: stackTransform, opacity: 1 },
            ]
      }

      const anim = node.animate(keyframes, {
        duration: reduced ? REDUCED_DURATION : FLY_DURATION,
        delay,
        easing: IOS6_PHOTO_EASE,
        fill: 'both',
      })
      animations.push(anim)
    })

    if (animations.length === 0) {
      onCompleteRef.current()
      return
    }

    Promise.all(animations.map(a => a.finished))
      .then(() => {
        if (!cancelled) onCompleteRef.current()
      })
      .catch(() => {
        // Animation cancelled on unmount.
      })

    return () => {
      cancelled = true
      animations.forEach(a => a.cancel())
    }
  }, [direction, gridLayout, origin])

  const total = gridLayout.length

  return (
    <div className="fan-out-transition" aria-hidden="true">
      {gridLayout.map((item, index) => {
        const fromTop = total - 1 - index
        const zIndex = fromTop < 3 ? 3 - fromTop : 0

        return (
          <div
            key={item.photo.id}
            ref={(el) => {
              photoRefs.current[index] = el
            }}
            className="fan-out-transition__photo"
            style={{
              width: item.width,
              height: item.height,
              zIndex,
            }}
          >
            <img
              src={item.photo.sources.thumb}
              alt=""
              className="fan-out-transition__image"
              decoding="sync"
            />
          </div>
        )
      })}
    </div>
  )
}

