import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AppHeader from '@/components/AppHeader'
import { getTalkBySlug, talks, type Talk } from '@/data/talks'
import './TalksApp.css'

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

interface FullscreenDocument extends Document {
  webkitExitFullscreen?: () => Promise<void> | void
  webkitFullscreenElement?: Element | null
}

function TalksApp(): React.JSX.Element {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const talk = slug ? getTalkBySlug(slug) : undefined

  return talk ? (
    <TalkViewer talk={talk} onBack={() => navigate('/talks')} />
  ) : (
    <TalkLibrary onSelect={(selectedTalk) => navigate(`/talks/${selectedTalk.slug}`)} />
  )
}

function TalkLibrary({ onSelect }: { onSelect: (talk: Talk) => void }): React.JSX.Element {
  return (
    <div className="talks-app talks-library">
      <AppHeader title="Talks" variant="blue" />
      <main className="talks-library__body">
        <div className="talks-library__grid">
          {talks.map((talk) => (
            <button
              key={talk.slug}
              className="talk-card"
              onClick={() => onSelect(talk)}
              aria-label={`Open ${talk.title}`}
            >
              <span className="talk-card__document">
                <img src={talk.coverSrc} alt="" loading="eager" decoding="sync" />
                <span className="talk-card__page-count">{talk.slideCount}</span>
              </span>
              <span className="talk-card__title">{talk.title}</span>
              <span className="talk-card__subtitle">{talk.event}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

function TalkViewer({
  talk,
  onBack,
}: {
  talk: Talk
  onBack: () => void
}): React.JSX.Element {
  const [slideIndex, setSlideIndex] = useState(0)
  const [isZoomed, setIsZoomed] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const filmstripRef = useRef<HTMLDivElement | null>(null)
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  const goToSlide = useCallback((nextIndex: number): void => {
    setSlideIndex(Math.max(0, Math.min(talk.slideCount - 1, nextIndex)))
    setIsZoomed(false)
  }, [talk.slideCount])

  const goPrevious = useCallback((): void => {
    setSlideIndex((current) => {
      if (current === 0) return current
      setIsZoomed(false)
      return current - 1
    })
  }, [])

  const goNext = useCallback((): void => {
    setSlideIndex((current) => {
      if (current === talk.slideCount - 1) return current
      setIsZoomed(false)
      return current + 1
    })
  }, [talk.slideCount])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'ArrowLeft') goPrevious()
      if (event.key === 'ArrowRight' || event.key === ' ') goNext()
      if (event.key === 'Home') goToSlide(0)
      if (event.key === 'End') goToSlide(talk.slideCount - 1)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrevious, goToSlide, talk.slideCount])

  useEffect(() => {
    const candidates = [slideIndex - 1, slideIndex + 1]
      .filter((index) => index >= 0 && index < talk.slideCount)

    candidates.forEach((index) => {
      const image = new Image()
      image.src = talk.getSlideSrc(index + 1)
    })
  }, [slideIndex, talk])

  useEffect(() => {
    const activeThumbnail = filmstripRef.current?.querySelector<HTMLElement>('[aria-current="true"]')
    activeThumbnail?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [slideIndex])

  useEffect(() => {
    const handleFullscreenChange = (): void => {
      const fullscreenDocument = document as FullscreenDocument
      setIsFullscreen(Boolean(document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement))
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
    }
  }, [])

  const toggleFullscreen = async (): Promise<void> => {
    const fullscreenDocument = document as FullscreenDocument
    if (document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement) {
      if (document.exitFullscreen) await document.exitFullscreen()
      else await fullscreenDocument.webkitExitFullscreen?.()
      return
    }

    const stage = stageRef.current as FullscreenElement | null
    if (stage?.requestFullscreen) await stage.requestFullscreen()
    else await stage?.webkitRequestFullscreen?.()
  }

  const downloadPdf = (): void => {
    const link = document.createElement('a')
    link.href = talk.pdfSrc
    link.download = `${talk.slug}.pdf`
    link.click()
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>): void => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null
    touchStartY.current = event.changedTouches[0]?.clientY ?? null
  }

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>): void => {
    if (isZoomed || touchStartX.current === null || touchStartY.current === null) return

    const endTouch = event.changedTouches[0]
    if (!endTouch) return

    const deltaX = endTouch.clientX - touchStartX.current
    const deltaY = endTouch.clientY - touchStartY.current
    touchStartX.current = null
    touchStartY.current = null

    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) return
    if (deltaX > 0) goPrevious()
    else goNext()
  }

  const slideNumber = slideIndex + 1

  return (
    <div className="talks-app talks-viewer">
      {!isFullscreen && (
        <AppHeader
          title={talk.shortTitle}
          variant="dark"
          onBack={onBack}
          backLabel="Talks"
          rightAction={{ label: 'PDF', onClick: downloadPdf }}
        />
      )}

      <main
        ref={stageRef}
        className={`talks-stage ${isZoomed ? 'talks-stage--zoomed' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="talks-stage__rotate-hint" aria-hidden="true">
          <span className="talks-stage__phone" />
          Rotate for a larger view
        </div>

        <div className="talks-stage__viewport">
          <div
            className="talks-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${slideNumber} of ${talk.slideCount}: ${talk.slideTitles[slideIndex]}`}
          >
            <img
              key={slideNumber}
              src={talk.getSlideSrc(slideNumber)}
              alt={`Slide ${slideNumber}: ${talk.slideTitles[slideIndex]}`}
              draggable={false}
              decoding="sync"
            />
          </div>
        </div>

        <button
          type="button"
          className="talks-stage__tap-zone talks-stage__tap-zone--previous"
          onClick={goPrevious}
          disabled={slideIndex === 0}
          aria-label="Previous slide"
        />
        <button
          type="button"
          className="talks-stage__tap-zone talks-stage__tap-zone--next"
          onClick={goNext}
          disabled={slideIndex === talk.slideCount - 1}
          aria-label="Next slide"
        />

        <div className="talks-toolbar">
          <button
            type="button"
            className="talks-toolbar__button talks-toolbar__button--previous"
            onClick={goPrevious}
            disabled={slideIndex === 0}
            aria-label="Previous slide"
          >
            ‹
          </button>
          <div className="talks-toolbar__counter" aria-live="polite">
            <strong>{slideNumber}</strong>
            <span>of {talk.slideCount}</span>
          </div>
          <button
            type="button"
            className={`talks-toolbar__button ${isZoomed ? 'is-active' : ''}`}
            onClick={() => setIsZoomed((zoomed) => !zoomed)}
            aria-pressed={isZoomed}
            aria-label={isZoomed ? 'Fit slide to screen' : 'Zoom slide'}
          >
            {isZoomed ? '−' : '+'}
          </button>
          <button
            type="button"
            className={`talks-toolbar__button talks-toolbar__fullscreen ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            <span aria-hidden="true" />
          </button>
          <button
            type="button"
            className="talks-toolbar__button talks-toolbar__button--next"
            onClick={goNext}
            disabled={slideIndex === talk.slideCount - 1}
            aria-label="Next slide"
          >
            ›
          </button>
        </div>

        <div ref={filmstripRef} className="talks-filmstrip" aria-label="Slide thumbnails">
          {Array.from({ length: talk.slideCount }, (_, index) => (
            <button
              key={index}
              type="button"
              className="talks-filmstrip__item"
              onClick={() => goToSlide(index)}
              aria-label={`Go to slide ${index + 1}: ${talk.slideTitles[index]}`}
              aria-current={index === slideIndex}
            >
              <img
                src={talk.getSlideSrc(index + 1)}
                alt=""
                loading={index < 4 ? 'eager' : 'lazy'}
                decoding="async"
              />
              <span>{index + 1}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

export default TalksApp
