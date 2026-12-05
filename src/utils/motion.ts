/**
 * Core Animation kCAMediaTimingFunctionDefault curve used by iOS 6 transitions.
 */
export const IOS6_EASE = 'cubic-bezier(0.25, 0.1, 0.25, 1)'

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
