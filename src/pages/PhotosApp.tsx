import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { albums, type Album, type Photo } from '@/data/albums'
import {
  FanOutTransition,
  getStackPhotoSize,
  getStackRotationForFromTop,
  type FanOutLayoutItem,
} from '@/components/FanOutTransition'
import { PhotoViewer } from '@/components/PhotoViewer'
import './PhotosApp.css'

type GridSizeKey = 'thumb' | 'medium'

interface LayoutItem {
  photo: Photo
  width: number
  height: number
}

interface LayoutRow {
  height: number
  items: LayoutItem[]
}

const rowGap = 24

const buildFixedRows = (
  photos: Photo[],
  sizeKey: GridSizeKey,
  containerWidth: number,
  columns: number,
  gap: number,
): LayoutRow[] => {
  if (containerWidth <= 0) return []

  const columnWidth = (containerWidth - gap * (columns - 1)) / columns

  const rows: LayoutRow[] = []
  let rowItems: LayoutItem[] = []

  for (const photo of photos) {
    const size = photo.dimensions[sizeKey]
    const aspect = size.width / size.height || 1
    const itemWidth = columnWidth
    const itemHeight = itemWidth / aspect
    rowItems.push({ photo, width: itemWidth, height: itemHeight })

    if (rowItems.length === columns) {
      const rowHeight = rowItems.reduce((max, item) => Math.max(max, item.height), 0)
      rows.push({ height: rowHeight, items: rowItems })
      rowItems = []
    }
  }

  if (rowItems.length) {
    const rowHeight = rowItems.reduce((max, item) => Math.max(max, item.height), 0)
    rows.push({ height: rowHeight, items: rowItems })
  }

  return rows
}

function PhotosApp(): React.JSX.Element {
  const appRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const gridViewRef = useRef<HTMLDivElement | null>(null)
  const lastStackOriginRef = useRef<{
    x: number
    y: number
    width: number
    height: number
  } | null>(null)

  const [currentView, setCurrentView] = useState<'albums' | 'grid'>('albums')
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null)
  const [headerAlbumTitle, setHeaderAlbumTitle] = useState<string>('')
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null)
  const [viewerActivePhotoId, setViewerActivePhotoId] = useState<number | null>(null)

  const [gridWidth, setGridWidth] = useState(0)
  const [gridDpr, setGridDpr] = useState(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  )

  const [isAnimating, setIsAnimating] = useState(false)
  const [animationDirection, setAnimationDirection] = useState<'open' | 'close'>('open')
  const [closeRevealActive, setCloseRevealActive] = useState(false)
  const [animationOrigin, setAnimationOrigin] = useState<{
    x: number
    y: number
    width: number
    height: number
  } | null>(null)
  const [animationLayout, setAnimationLayout] = useState<FanOutLayoutItem[]>([])
  const [pendingOpen, setPendingOpen] = useState<{
    album: Album
    origin: { x: number; y: number; width: number; height: number }
  } | null>(null)

  // Observe the always-mounted scroll container so gridWidth is already exact
  // before the user taps an album (eliminates scrollbar-induced layout shifts).
  useLayoutEffect(() => {
    const scrollContainer = gridViewRef.current
    if (!scrollContainer) return

    const update = (): void => {
      const innerWidth = Math.max(0, scrollContainer.clientWidth - rowGap * 2)
      setGridWidth(innerWidth)
      setGridDpr(window.devicePixelRatio || 1)
    }

    update()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(scrollContainer)
    return () => observer.disconnect()
  }, [])

  const toBodySpace = useCallback((rect: DOMRect) => {
    const bodyRect = bodyRef.current?.getBoundingClientRect()
    if (!bodyRect) return null
    return {
      x: rect.left + rect.width / 2 - bodyRect.left,
      y: rect.top + rect.height / 2 - bodyRect.top,
      width: rect.width,
      height: rect.height,
    }
  }, [])

  const findAlbumOrigin = useCallback(
    (albumId: string) => {
      const stack = bodyRef.current?.querySelector(`[data-album-id="${albumId}"] .album-stack`)
      const rect = stack?.getBoundingClientRect()
      if (!rect) return null
      return toBodySpace(rect)
    },
    [toBodySpace],
  )

  // Measure the actual rendered `.photos-justified__item` DOM rects relative to
  // `.photos-body` for 0px error between FanOutTransition and the real grid.
  const measureRenderedGridItems = useCallback((album: Album): FanOutLayoutItem[] | null => {
    const body = bodyRef.current
    const grid = gridRef.current
    if (!body || !grid) return null

    const bodyRect = body.getBoundingClientRect()
    const items: FanOutLayoutItem[] = []

    for (const photo of album.photos) {
      const el = grid.querySelector<HTMLElement>(`[data-photo-id="${photo.id}"]`)
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) continue

      items.push({
        photo,
        width: rect.width,
        height: rect.height,
        x: rect.left - bodyRect.left,
        y: rect.top - bodyRect.top,
      })
    }

    return items.length > 0 ? items : null
  }, [])

  useLayoutEffect(() => {
    if (!pendingOpen || isAnimating) return

    const openRequest = pendingOpen
    const positions = measureRenderedGridItems(openRequest.album)

    if (!positions || positions.length === 0) {
      setCurrentView('grid')
      setPendingOpen(null)
      return
    }

    setAnimationLayout(positions)
    setAnimationOrigin(openRequest.origin)
    setAnimationDirection('open')
    setCurrentView('grid')
    setIsAnimating(true)
    setPendingOpen(null)
  }, [isAnimating, measureRenderedGridItems, pendingOpen])

  // Trigger smooth album shelf fade-in on the frame after close starts so
  // sibling albums glide back in during the second half of stack collapse.
  useEffect(() => {
    if (!isAnimating || animationDirection !== 'close') {
      setCloseRevealActive(false)
      return
    }

    const rafId = window.requestAnimationFrame(() => {
      setCloseRevealActive(true)
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [animationDirection, isAnimating])

  const openAlbum = (album: Album, event: React.MouseEvent<HTMLButtonElement>): void => {
    if (isAnimating || pendingOpen) return

    if (gridViewRef.current) {
      gridViewRef.current.scrollTop = 0
    }

    const button = event.currentTarget
    const stackElement = button.querySelector('.album-stack')
    const rect = stackElement?.getBoundingClientRect()

    setHeaderAlbumTitle(album.title)

    if (!rect) {
      setSelectedAlbum(album)
      setCurrentView('grid')
      return
    }

    const origin = toBodySpace(rect)
    if (!origin) {
      setSelectedAlbum(album)
      setCurrentView('grid')
      return
    }

    lastStackOriginRef.current = origin
    setSelectedAlbum(album)
    setPendingOpen({ album, origin })
  }

  const closeAlbum = (): void => {
    if (!selectedAlbum || isAnimating || selectedPhoto) return

    const positions = measureRenderedGridItems(selectedAlbum)
    const origin = findAlbumOrigin(selectedAlbum.id) ?? lastStackOriginRef.current

    if (!origin || !positions || positions.length === 0) {
      setCurrentView('albums')
      setSelectedAlbum(null)
      return
    }

    setCloseRevealActive(false)
    setAnimationLayout(positions)
    setAnimationOrigin(origin)
    setAnimationDirection('close')
    setCurrentView('albums')
    setIsAnimating(true)
  }

  const handleFanOutComplete = useCallback(() => {
    setIsAnimating(false)
    setAnimationOrigin(null)
    setAnimationLayout([])
    setCloseRevealActive(false)

    if (animationDirection === 'close') {
      setSelectedAlbum(null)
    }
  }, [animationDirection])

  const openPhoto = (photo: Photo): void => {
    if (isAnimating || pendingOpen) return
    setViewerActivePhotoId(photo.id)
    setSelectedPhoto(photo)
  }

  const handlePhotoClosed = useCallback(() => {
    setSelectedPhoto(null)
    setViewerActivePhotoId(null)
  }, [])

  const getThumbnailRect = useCallback((photoId: number, ensureVisible = false): DOMRect | null => {
    const el = gridRef.current?.querySelector<HTMLElement>(`[data-photo-id="${photoId}"]`)
    if (!el) return null
    if (ensureVisible) {
      el.scrollIntoView({ block: 'nearest' })
    }
    return el.getBoundingClientRect()
  }, [])

  const getContainerRect = useCallback((): DOMRect | null => {
    return appRef.current?.getBoundingClientRect() ?? null
  }, [])

  const gridSizeKey: GridSizeKey = gridDpr > 1.4 ? 'medium' : 'thumb'
  const gridColumns = gridWidth <= 640 ? 2 : gridWidth <= 1024 ? 3 : 4
  const rows = useMemo(() => {
    if (!selectedAlbum) return []
    return buildFixedRows(selectedAlbum.photos, gridSizeKey, gridWidth, gridColumns, rowGap)
  }, [gridColumns, gridSizeKey, gridWidth, selectedAlbum])

  const isBusy = isAnimating || pendingOpen !== null
  const isOpening = pendingOpen !== null || (isAnimating && animationDirection === 'open')
  const isClosing = isAnimating && animationDirection === 'close'
  const albumsViewVisible = currentView === 'albums' || isOpening
  const gridViewVisible = currentView === 'grid' && !isAnimating
  const activeAlbumId = selectedAlbum?.id ?? pendingOpen?.album.id ?? null
  const inGridHeader = currentView === 'grid'

  return (
    <div ref={appRef} className="photos-app">
      <header className="photos-header">
        <div className="photos-header__texture" aria-hidden="true" />
        <div className="photos-header__gloss" aria-hidden="true" />
        <div className="photos-header__left">
          <button
            type="button"
            className={`photos-header__back ${inGridHeader ? 'photos-header__back--visible' : ''}`}
            onClick={closeAlbum}
            disabled={!inGridHeader || isAnimating}
            tabIndex={inGridHeader ? 0 : -1}
            aria-hidden={!inGridHeader}
          >
            Albums
          </button>
        </div>
        <div className="photos-header__titles" aria-live="polite">
          <h1
            className={`photos-header__title photos-header__title--albums ${
              inGridHeader ? 'photos-header__title--pushed' : 'photos-header__title--active'
            }`}
          >
            Albums
          </h1>
          <h1
            className={`photos-header__title photos-header__title--album ${
              inGridHeader ? 'photos-header__title--active' : 'photos-header__title--incoming'
            }`}
            aria-hidden={!inGridHeader}
          >
            {headerAlbumTitle}
          </h1>
        </div>
        <div className="photos-header__right" />
        <div className="photos-header__border" aria-hidden="true" />
      </header>

      <div className="photos-body" ref={bodyRef}>
        <div
          className={`photos-view ${albumsViewVisible ? 'photos-view--active' : 'photos-view--hidden'}`}
        >
          <div className="albums-list">
            {albums.map((album) => {
              const isTarget = album.id === activeAlbumId
              const hideStack = isTarget && (isAnimating || pendingOpen !== null)
              const stackPhotos = album.photos.slice(-3)

              const itemClasses = [
                'album-item',
                hideStack ? 'album-item--stack-hidden' : '',
                isOpening && !isTarget ? 'album-item--fading-out' : '',
                isOpening && isTarget ? 'album-item--label-out' : '',
                isClosing && !closeRevealActive && !isTarget ? 'album-item--close-enter' : '',
                isClosing && closeRevealActive && !isTarget ? 'album-item--close-enter-active' : '',
                isClosing && !closeRevealActive && isTarget ? 'album-item--label-enter' : '',
                isClosing && closeRevealActive && isTarget ? 'album-item--label-enter-active' : '',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <button
                  type="button"
                  key={album.id}
                  className={itemClasses}
                  data-album-id={album.id}
                  onClick={event => openAlbum(album, event)}
                  disabled={isBusy}
                >
                  <div className="album-stack">
                    {stackPhotos.map((photo, index) => {
                      const fromTop = stackPhotos.length - 1 - index
                      const size = getStackPhotoSize(photo)
                      const rotation = getStackRotationForFromTop(fromTop)
                      const isTop = fromTop === 0

                      return (
                        <div
                          key={photo.id}
                          className={`album-stack__photo ${isTop ? 'album-stack__photo--top' : ''}`}
                          style={{
                            width: size.width,
                            height: size.height,
                            zIndex: 3 - fromTop,
                            backgroundImage: `url("${photo.sources.thumb}")`,
                            '--stack-rot': `${rotation}deg`,
                          } as React.CSSProperties}
                        />
                      )
                    })}
                  </div>
                  <div className="album-info">
                    <div className="album-title">{album.title}</div>
                    <div className="album-count">({album.count})</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div
          ref={gridViewRef}
          className={`photos-view ${gridViewVisible ? 'photos-view--active' : 'photos-view--hidden'}`}
        >
          {selectedAlbum && (
            <div
              className="photos-justified"
              ref={gridRef}
              style={{ '--photos-gap': `${rowGap}px` } as React.CSSProperties}
            >
              {rows.map((row, rowIndex) => (
                <div
                  key={`${selectedAlbum.id}-row-${rowIndex}`}
                  className="photos-justified__row"
                  style={{ height: row.height }}
                >
                  {row.items.map((item) => {
                    const isHiddenForViewer = viewerActivePhotoId === item.photo.id
                    return (
                      <button
                        type="button"
                        key={item.photo.id}
                        data-photo-id={item.photo.id}
                        className={`photos-justified__item ${
                          isHiddenForViewer ? 'photos-justified__item--hidden' : ''
                        }`}
                        onClick={() => openPhoto(item.photo)}
                        style={{
                          width: item.width,
                          height: item.height,
                          backgroundImage: `url("${item.photo.sources.thumb}")`,
                        }}
                      >
                        <img
                          className="photos-justified__image"
                          src={item.photo.sources[gridSizeKey]}
                          alt={item.photo.alt}
                          loading="eager"
                          decoding="async"
                        />
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {isAnimating && animationOrigin && animationLayout.length > 0 && (
          <FanOutTransition
            origin={animationOrigin}
            gridLayout={animationLayout}
            direction={animationDirection}
            onComplete={handleFanOutComplete}
          />
        )}
      </div>

      {selectedPhoto && selectedAlbum && (
        <PhotoViewer
          album={selectedAlbum}
          initialPhoto={selectedPhoto}
          gridSizeKey={gridSizeKey}
          getThumbnailRect={getThumbnailRect}
          getContainerRect={getContainerRect}
          onActivePhotoChange={setViewerActivePhotoId}
          onClosed={handlePhotoClosed}
        />
      )}
    </div>
  )
}

export default PhotosApp
