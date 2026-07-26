import { useState } from 'react'
import AppHeader from '../components/AppHeader'
import { products, type Product } from '@/data/products'
import './PortfolioApp.css'

function isVideo(src: string): boolean {
  return /\.(mp4|mov|webm)$/i.test(src)
}

function PortfolioApp(): React.JSX.Element {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false)
  const [transitionDirection, setTransitionDirection] = useState<'push' | 'pop'>('push')
  const isPushTransition = isTransitioning && transitionDirection === 'push'
  const isPopTransition = isTransitioning && transitionDirection === 'pop'

  const handleSelectProduct = (product: Product): void => {
    if (isTransitioning) return

    setTransitionDirection('push')
    setIsTransitioning(true)
    setSelectedProduct(product)
    setTimeout(() => setIsTransitioning(false), 350)
  }

  const handleBack = (): void => {
    if (isTransitioning) return

    setTransitionDirection('pop')
    setIsTransitioning(true)
    setTimeout(() => {
      setSelectedProduct(null)
      setIsTransitioning(false)
    }, 350)
  }

  return (
    <div className="portfolio-app">
      <AppHeader
        variant="blue"
        title={selectedProduct ? selectedProduct.name : 'Portfolio'}
        onBack={selectedProduct ? handleBack : undefined}
        backLabel="Portfolio"
      />

      <div className="portfolio-body">
        {/* Browse View - Product List */}
        <div
          className={`portfolio-view portfolio-list-view
            ${!isTransitioning && selectedProduct ? 'portfolio-view--hidden-left' : ''}
            ${!isTransitioning && !selectedProduct ? 'portfolio-view--active' : ''}
            ${isPopTransition ? 'portfolio-view--slide-in-left' : ''}
            ${isPushTransition ? 'portfolio-view--slide-out-left' : ''}`}
          aria-hidden={!!selectedProduct}
        >
          <div className="portfolio-list">
            {products.map(product => (
              <button
                key={product.id}
                className={`portfolio-card portfolio-card--${product.id}`}
                onClick={() => handleSelectProduct(product)}
                aria-label={`View ${product.name}`}
                tabIndex={selectedProduct ? -1 : 0}
                >
                <div className={`portfolio-card__icon portfolio-card__icon--${product.id}`}>
                  <img src={product.logoSrc} alt={`${product.name} logo`} loading="eager" decoding="sync" />
                </div>
                <div className="portfolio-card__content">
                  <div className="portfolio-card__topline">
                    <div className="portfolio-card__company">{product.company}</div>
                    <span className="portfolio-card__period">{product.period}</span>
                  </div>
                  <div className="portfolio-card__name">{product.name}</div>
                  <div className="portfolio-card__tagline">{product.tagline}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail View */}
        {selectedProduct && (
          <div
            key={selectedProduct.id}
            className={`portfolio-view portfolio-detail-view ${
              isTransitioning
                ? transitionDirection === 'push'
                  ? 'portfolio-view--slide-in-right'
                  : 'portfolio-view--slide-out-right'
                : 'portfolio-view--active'
            }`}
          >
            <div className="portfolio-detail">
              {/* Header: Icon + Info */}
              <div className="portfolio-detail__header">
                <div className={`portfolio-detail__icon portfolio-detail__icon--${selectedProduct.id}`}>
                  <img src={selectedProduct.logoSrc} alt={`${selectedProduct.name} logo`} loading="eager" decoding="sync" />
                </div>
                <div className="portfolio-detail__info">
                  <h2 className="portfolio-detail__name">{selectedProduct.name}</h2>
                  <div className="portfolio-detail__company">{selectedProduct.company}</div>
                  <div className="portfolio-detail__role">{selectedProduct.role}</div>
                  <div className="portfolio-detail__period">{selectedProduct.period}</div>
                </div>
              </div>

              {/* Description */}
              <div className="portfolio-detail__section">
                <div className="portfolio-detail__section-label">Description</div>
                <div className="portfolio-detail__card">
                  <p className="portfolio-detail__description">{selectedProduct.description}</p>
                </div>
              </div>

              {/* Screenshots */}
              {selectedProduct.screenshots.length > 0 && (
                <div className="portfolio-detail__section">
                  <div className="portfolio-detail__section-label">Screenshots</div>
                  <div className="portfolio-detail__card portfolio-detail__card--screenshots">
                    <div
                      className={`portfolio-screenshots portfolio-screenshots--${selectedProduct.screenshotLayout ?? 'phone'}`}
                    >
                      {selectedProduct.screenshots.map((src, i) => (
                        <div key={i} className="portfolio-screenshot">
                          {isVideo(src) ? (
                            <video
                              src={src}
                              autoPlay
                              muted
                              loop
                              playsInline
                              preload="metadata"
                            />
                          ) : (
                            <img
                              src={src}
                              alt={`${selectedProduct.name} screenshot ${i + 1}`}
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Technologies */}
              {selectedProduct.technologies.length > 0 && (
                <div className="portfolio-detail__section">
                  <div className="portfolio-detail__section-label">Technologies</div>
                  <div className="portfolio-detail__card">
                    <div className="portfolio-tags">
                      {selectedProduct.technologies.map((tech) => (
                        <span
                          key={tech.label}
                          className={`portfolio-tag portfolio-tag--${tech.category}`}
                        >
                          {tech.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* External Link CTA */}
              {selectedProduct.url && (
                <a
                  href={selectedProduct.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="portfolio-cta"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="portfolio-cta__icon" aria-hidden="true">
                    <path d="M19 19H5V5h7V3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z" />
                  </svg>
                  <span>Visit Website</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PortfolioApp
