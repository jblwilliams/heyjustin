import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import type { Album, Photo } from '@/data/albums'
import './PhotoViewer.css'

const IOS6_EASE = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
const OPEN_DURATION = 320
const CLOSE_DURATION = 300
const REDUCED_DURATION = 180

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

interface PhotoViewerProps {
  album: Album
  initialPhoto: Photo
  gridSizeKey: 'thumb' | 'medium'
  getThumbnailRect: (photoId: number, ensureVisible?: boolean) => DOMRect | null
  getContainerRect: () => DOMRect | null
  onActivePhotoChange: (photoId: number | null) => void
  onClosed: () => void
}

const computeFitRect = (photo: Photo, containerW: number, containerH: number): Rect => {
  const natW = photo.dimensions.large.width || photo.width || 1
  const natH = photo.dimensions.large.height || photo.height || 1
  const scale = Math.min(containerW / natW, containerH / natH)
  const width = natW * scale
  const height = natH * scale
  return {
    width,
    height,
    left: (containerW - width) / 2,
    top: (containerH - height) / 2,
  }
}

export function PhotoViewer({
  album,
  initialPhoto,
  gridSizeKey,
  getThumbnailRect,
  getContainerRect,
  onActivePhotoChange,
  onClosed,
}: PhotoViewerProps): React.JSX.Element {
  const initialIndex = Math.max(
    0,
    album.photos.findIndex(p => p.id === initialPhoto.id),
  )
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex)
  const [chromeVisible, setChromeVisible] = useState<boolean>(true)
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing'>('opening')
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => {
    const rect = getContainerRect()
    return { width: rect?.width ?? 0, height: rect?.height ?? 0 }
  })

  const viewerRef = useRef<HTMLDivElement | null>(null)
  const backdropRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const topBarRef = useRef<HTMLDivElement | null>(null)
  const bottomBarRef = useRef<HTMLDivElement | null>(null)
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null)
  const slideDirRef = useRef<-1 | 0 | 1>(0)
  const didSwipeRef = useRef<boolean>(false)
  const isClosingRef = useRef<boolean>(false)

  const currentPhoto = album.photos[currentIndex] ?? initialPhoto
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < album.photos.length - 1

  useEffect(() => {
    onActivePhotoChange(currentPhoto.id)
  }, [currentPhoto.id, onActivePhotoChange])

  // Keep fitted photo geometry synced on viewport resize.
  useLayoutEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    const update = (): void => {
      setStageSize({ width: viewer.clientWidth, height: viewer.clientHeight })
    }
    update()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(viewer)
    return () => observer.disconnect()
  }, [])

  // Hero FLIP open transition from the tapped grid thumbnail to centered fullscreen.
  useLayoutEffect(() => {
    const frame = frameRef.current
    const backdrop = backdropRef.current
    const containerRect = getContainerRect()
    if (!frame || !backdrop || !containerRect || containerRect.width <= 0 || containerRect.height <= 0) {
      setPhase('open')
      return
    }

    const reduced = prefersReducedMotion()
    const fitRect = computeFitRect(initialPhoto, containerRect.width, containerRect.height)
    const thumbRect = getThumbnailRect(initialPhoto.id, false)

    const animations: Animation[] = []
    let cancelled = false

    const duration = reduced ? REDUCED_DURATION : OPEN_DURATION

    if (!reduced && thumbRect && fitRect.width > 0) {
      const thumbCx = thumbRect.left - containerRect.left + thumbRect.width / 2
      const thumbCy = thumbRect.top - containerRect.top + thumbRect.height / 2
      const destCx = fitRect.left + fitRect.width / 2
      const destCy = fitRect.top + fitRect.height / 2
      const dx = thumbCx - destCx
      const dy = thumbCy - destCy
      const scale = thumbRect.width / fitRect.width

      animations.push(
        frame.animate(
          [
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
              boxShadow: '0 0 0 3px #fff',
            },
            {
              transform: 'translate3d(0, 0, 0) scale(1)',
              boxShadow: '0 0 0 0px rgba(255, 255, 255, 0)',
            },
          ],
          { duration, easing: IOS6_EASE, fill: 'both' },
        ),
      )
    } else {
      animations.push(
        frame.animate(
          [
            { opacity: 0, transform: reduced ? 'translate3d(0, 0, 0)' : 'translate3d(0, 0, 0) scale(0.92)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration, easing: IOS6_EASE, fill: 'both' },
        ),
      )
    }

    animations.push(
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: reduced ? REDUCED_DURATION : 280,
        easing: 'ease-out',
        fill: 'both',
      }),
    )

    const chromeNodes = [topBarRef.current, bottomBarRef.current].filter(Boolean) as HTMLElement[]
    chromeNodes.forEach((bar) => {
      animations.push(
        bar.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: reduced ? REDUCED_DURATION : 220,
          delay: reduced ? 0 : 70,
          easing: 'ease-out',
          fill: 'both',
        }),
      )
    })

    Promise.all(animations.map(a => a.finished))
      .then(() => {
        if (cancelled) return
        animations.forEach(a => a.cancel())
        setPhase('open')
      })
      .catch(() => {
        // Cancelled on unmount or early close.
      })

    return () => {
      cancelled = true
      animations.forEach(a => a.cancel())
    }
    // Only run once on mount for the opening hero transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Directional micro-slide when switching photos inside the viewer.
  useLayoutEffect(() => {
    const dir = slideDirRef.current
    if (dir === 0 || phase !== 'open') return
    slideDirRef.current = 0

    const frame = frameRef.current
    if (!frame || prefersReducedMotion()) return

    const anim = frame.animate(
      [
        { transform: `translate3d(${dir * 42}px, 0, 0)`, opacity: 0.72 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ],
      { duration: 220, easing: IOS6_EASE },
    )
    return () => anim.cancel()
  }, [currentIndex, phase])

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return
    isClosingRef.current = true
    setPhase('closing')

    const frame = frameRef.current
    const backdrop = backdropRef.current
    const containerRect = getContainerRect()

    if (!frame || !backdrop || !containerRect || containerRect.width <= 0 || containerRect.height <= 0) {
      onActivePhotoChange(null)
      onClosed()
      return
    }

    const reduced = prefersReducedMotion()
    const fitRect = computeFitRect(currentPhoto, containerRect.width, containerRect.height)
    const thumbRect = getThumbnailRect(currentPhoto.id, true)
    const duration = reduced ? REDUCED_DURATION : CLOSE_DURATION
    const animations: Animation[] = []

    // Cancel any residual WAAPI animations on the elements first.
    frame.getAnimations().forEach(a => a.cancel())
    backdrop.getAnimations().forEach(a => a.cancel())

    if (!reduced && thumbRect && fitRect.width > 0) {
      const thumbCx = thumbRect.left - containerRect.left + thumbRect.width / 2
      const thumbCy = thumbRect.top - containerRect.top + thumbRect.height / 2
      const destCx = fitRect.left + fitRect.width / 2
      const destCy = fitRect.top + fitRect.height / 2
      const dx = thumbCx - destCx
      const dy = thumbCy - destCy
      const scale = thumbRect.width / fitRect.width

      animations.push(
        frame.animate(
          [
            {
              transform: 'translate3d(0, 0, 0) scale(1)',
              boxShadow: '0 0 0 0px rgba(255, 255, 255, 0)',
            },
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
              boxShadow: '0 0 0 3px #fff',
            },
          ],
          { duration, easing: IOS6_EASE, fill: 'forwards' },
        ),
      )
    } else {
      animations.push(
        frame.animate(
          [
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            { opacity: 0, transform: reduced ? 'translate3d(0, 0, 0)' : 'translate3d(0, 0, 0) scale(0.88)' },
          ],
          { duration, easing: IOS6_EASE, fill: 'forwards' },
        ),
      )
    }

    animations.push(
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: reduced ? REDUCED_DURATION : 260,
        easing: 'ease-out',
        fill: 'forwards',
      }),
    )

    const chromeNodes = [topBarRef.current, bottomBarRef.current].filter(Boolean) as HTMLElement[]
    chromeNodes.forEach((bar) => {
      bar.getAnimations().forEach(a => a.cancel())
      const startOpacity = Number.parseFloat(window.getComputedStyle(bar).opacity)
      animations.push(
        bar.animate([{ opacity: Number.isFinite(startOpacity) ? startOpacity : 1 }, { opacity: 0 }], {
          duration: reduced ? 120 : 180,
          easing: 'ease-out',
          fill: 'forwards',
        }),
      )
    })

    Promise.all(animations.map(a => a.finished))
      .then(() => {
        onActivePhotoChange(null)
        onClosed()
      })
      .catch(() => {
        onActivePhotoChange(null)
        onClosed()
      })
  }, [currentPhoto, getContainerRect, getThumbnailRect, onActivePhotoChange, onClosed])

  const goPrev = useCallback(() => {
    if (phase !== 'open' || !hasPrev) return
    slideDirRef.current = -1
    setCurrentIndex(i => Math.max(0, i - 1))
  }, [hasPrev, phase])

  const goNext = useCallback(() => {
    if (phase !== 'open' || !hasNext) return
    slideDirRef.current = 1
    setCurrentIndex(i => Math.min(album.photos.length - 1, i + 1))
  }, [album.photos.length, hasNext, phase])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        handleClose()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrev()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrev, handleClose])

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (phase !== 'open') return
    swipeStartRef.current = { x: event.clientX, y: event.clientY }
    didSwipeRef.current = false
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const start = swipeStartRef.current
    swipeStartRef.current = null
    if (!start || phase !== 'open') return

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      didSwipeRef.current = true
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  const handleStageClick = (): void => {
    if (phase !== 'open') return
    if (didSwipeRef.current) {
      didSwipeRef.current = false
      return
    }
    setChromeVisible(visible => !visible)
  }

  const fitRect =
    stageSize.width > 0 && stageSize.height > 0
      ? computeFitRect(currentPhoto, stageSize.width, stageSize.height)
      : null

  const chromeClass = chromeVisible ? 'photos-viewer__bar--visible' : 'photos-viewer__bar--hidden'

  return (
    <div
      ref={viewerRef}
      className={`photos-viewer photos-viewer--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${currentIndex + 1} of ${album.photos.length}`}
    >
      <div ref={backdropRef} className="photos-viewer__backdrop" />

      <div
        ref={topBarRef}
        className={`photos-viewer__top-bar ${chromeClass}`}
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          className="photos-viewer__back"
          onClick={handleClose}
          disabled={phase === 'closing'}
        >
          Done
        </button>
        <span className="photos-viewer__title">
          {currentIndex + 1} of {album.photos.length}
        </span>
      </div>

      <div
        className="photos-viewer__content"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onClick={handleStageClick}
      >
        <div
          ref={frameRef}
          className="photos-viewer__frame"
          style={
            fitRect
              ? {
                  width: fitRect.width,
                  height: fitRect.height,
                  left: fitRect.left,
                  top: fitRect.top,
                }
              : undefined
          }
        >
          <img
            className="photos-viewer__preview"
            src={currentPhoto.sources[gridSizeKey]}
            alt=""
            aria-hidden="true"
          />
          <img
            key={currentPhoto.id}
            className="photos-viewer__image"
            src={currentPhoto.sources.large}
            srcSet={`${currentPhoto.sources.medium} 1600w, ${currentPhoto.sources.large} 2600w`}
            sizes="100vw"
            alt={currentPhoto.alt}
          />
        </div>
      </div>

      {album.photos.length > 1 && (
        <div
          ref={bottomBarRef}
          className={`photos-viewer__bottom-bar ${chromeClass}`}
          onClick={e => e.stopPropagation()}
        >
          <button
            type="button"
            className="photos-viewer__action"
            onClick={goPrev}
            disabled={!hasPrev || phase !== 'open'}
            aria-label="Previous photo"
          >
            ‹
          </button>
          <button
            type="button"
            className="photos-viewer__action"
            onClick={goNext}
            disabled={!hasNext || phase !== 'open'}
            aria-label="Next photo"
          >
            ›
          </button>
        </div>
      )}
    </div>
  )
}
