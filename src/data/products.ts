import cashAppLogo from '../assets/images/experience/cash-app.jpg'
import handyLogo from '../assets/images/experience/handy-hq.jpg'
import goldmanSachsLogo from '../assets/images/experience/goldman-sachs.jpg'
import nasaLogo from '../assets/images/experience/nasa-logo.svg'
import bitkeyLogo from '../assets/images/experience/bitkey.svg'
import fleetLogo from '../assets/images/experience/proto-fleet.svg'

export interface Product {
  id: string
  name: string
  company: string
  role: string
  tagline: string
  description: string
  logoSrc: string
  screenshots: string[]
  screenshotLayout?: 'phone' | 'desktop'
  technologies: { label: string; category: string }[]
  url?: string
  period: string
}

export const products: Product[] = [
  {
    id: 'block',
    name: 'Bitkey',
    company: 'Block',
    role: 'Director of Engineering, Emerging Initiatives',
    tagline: 'Scaling global reach from 8 to 95 countries',
    description:
      'Bitkey is a self-custody bitcoin wallet designed to make owning and protecting bitcoin feel as approachable as pairing AirPods. It combines a mobile app, hardware device, and recovery network with hardware-backed spending controls and forgiving recovery. Integrations with Coinbase, Cash App, and Robinhood make it easy to move bitcoin into self-custody, while privacy-preserving cryptography and layered security controls protect more than $1B in assets. The complete experience is available in 95+ countries.',
    logoSrc: bitkeyLogo,
    screenshots: [
      '/images/products/block/bitkey-onboarding.mp4',
      '/images/products/block/bitkey-transaction.mp4',
      '/images/products/block/bitkey-partners.mp4',
    ],
    url: 'https://bitkey.world',
    technologies: [
      { label: 'Kotlin Multiplatform', category: 'mobile' },
      { label: 'Compose Multiplatform', category: 'mobile' },
      { label: 'Swift', category: 'mobile' },
      { label: 'Kotlin', category: 'architecture' },
      { label: 'Rust', category: 'architecture' },
      { label: 'Cryptography', category: 'security' },
      { label: 'AWS Key Management Service', category: 'architecture' },
      { label: 'AWS Nitro Enclaves', category: 'architecture' },
    ],
    period: 'Dec 2021 - May 2025',
  },
  {
    id: 'proto-fleet',
    name: 'Proto Fleet',
    company: 'Block',
    role: 'Director of Engineering, Emerging Initiatives',
    tagline: 'Open-source mining management software',
    description:
      'Proto Fleet is an open-source operations platform that gives bitcoin miners a clear, unified view of their infrastructure. Operators can discover and pair devices, monitor live telemetry, diagnose hardware issues, and tune power and performance across an entire fleet. A React control plane connects to Go services, time-series data, and Rust-based device tooling, with self-hosted deployment that keeps operational data under the operator\'s control.',
    logoSrc: fleetLogo,
    screenshots: [
      '/images/products/fleet/fleet-discovery.mp4',
      '/images/products/fleet/fleet-diagnostics.mp4',
      '/images/products/fleet/fleet-controls.mp4',
    ],
    screenshotLayout: 'desktop',
    technologies: [
      { label: 'React', category: 'web' },
      { label: 'TypeScript', category: 'web' },
      { label: 'Go', category: 'architecture' },
      { label: 'Connect RPC', category: 'architecture' },
      { label: 'Protocol Buffers', category: 'architecture' },
      { label: 'TimescaleDB', category: 'data' },
      { label: 'Rust / ASIC-rs', category: 'architecture' },
    ],
    url: 'https://proto.xyz/products/fleet',
    period: 'Dec 2021 - May 2025',
  },
  {
    id: 'cash-app',
    name: 'Cash App',
    company: 'Cash App (Block)',
    role: 'Senior Engineering Manager',
    tagline: '#1 Finance App — 24 to 47M MAUs in 2 years',
    description:
      'Cash App is a mobile financial platform for sending, spending, saving, and investing money. Its flexible onboarding supports experiences like Cash for Teens, while Cash Card Boosts offer instant discounts and a native video system brings new products to life. The Activity Feed keeps every transaction legible, referrals help customers grow their network, and custom identity scanning improves verification quality while machine learning limits fraud. During this period, Cash App grew from 24M to 47M monthly active customers and became the #1 finance app.',
    logoSrc: cashAppLogo,
    screenshots: [
      '/images/products/cash-app/cash-card-teens.webp',
      '/images/products/cash-app/bitcoin-onboarding.webp',
      '/images/products/cash-app/activity-feed.webp',
      '/images/products/cash-app/discover-boosts.webp',
      '/images/products/cash-app/referrals.webp',
      '/images/products/cash-app/id-scanner.webp',
      '/images/products/cash-app/id-verified.webp',
    ],
    technologies: [
      { label: 'Swift', category: 'mobile' },
      { label: 'Kotlin', category: 'mobile' },
      { label: 'gRPC / Protobufs', category: 'architecture' },
      { label: 'Kotlin Multiplatform', category: 'mobile' },
    ],
    period: 'Jan 2020 - Dec 2021',
  },
  {
    id: 'handy',
    name: 'Handy + Handy Pro',
    company: 'Handy',
    role: 'Director of Mobile Engineering',
    tagline: 'Series B to acquisition marketplace platform',
    description:
      'Handy was a two-sided marketplace that made booking trusted home services as simple as ordering from an app. Customers could find and schedule cleaners, handymen, and other professionals, manage upcoming bookings, message their pro, and follow a job as it happened. A companion experience helped professionals discover work, understand job details and pay up front, manage their availability, and build a schedule around when they wanted to work.',
    logoSrc: handyLogo,
    screenshots: [
      '/images/products/handy/screens/pro-available-hours.png',
      '/images/products/handy/screens/pro-hours-start.png',
      '/images/products/handy/screens/pro-hours-range.png',
      '/images/products/handy/screens/jobs-left.webp',
      '/images/products/handy/screens/booking-list-left.webp',
      '/images/products/handy/screens/active-booking-left.webp',
      '/images/products/handy/screens/message-cards-left.webp',
      '/images/products/handy/screens/message-cards-right.webp',
      '/images/products/handy/screens/message-thread-left.webp',
      '/images/products/handy/screens/half-sheet-left.webp',
      '/images/products/handy/screens/headers-left.webp',
      '/images/products/handy/screens/buttons-left.webp',
      '/images/products/handy/screens/reviews-left.webp',
    ],
    screenshotLayout: 'phone',
    technologies: [
      { label: 'Swift', category: 'mobile' },
      { label: 'Kotlin', category: 'mobile' },
      { label: 'Objective-C', category: 'mobile' },
      { label: 'Java', category: 'architecture' },
      { label: 'Ruby on Rails', category: 'architecture' },
    ],
    url: undefined,
    period: 'Feb 2015 - Jan 2020',
  },
  {
    id: 'goldman-sachs',
    name: 'GS Markets',
    company: 'Goldman Sachs',
    role: 'Software Engineer',
    tagline: 'Real-time markets, news & FX trading on mobile',
    description:
      'GS Markets was a secure mobile trading experience that put live global markets in clients\' hands. The app combined customizable cross-asset dashboards for FX, commodities, equities, and rates with real-time pricing, market depth, interactive charts, and Reuters news. Clients could authenticate with a trading PIN, configure a personal My GS watchlist, place and confirm FX trades, and review executions in a detailed trade blotter—all in a dense, responsive interface designed for fast decisions on the move.',
    logoSrc: goldmanSachsLogo,
    screenshots: [
      '/images/products/gs-markets/trading-pin.jpg',
      '/images/products/gs-markets/my-gs-dashboard.jpg',
      '/images/products/gs-markets/my-gs-market-movers.jpg',
      '/images/products/gs-markets/fx-markets.jpg',
      '/images/products/gs-markets/commodities-markets.jpg',
      '/images/products/gs-markets/market-detail-news.jpg',
      '/images/products/gs-markets/fx-order-entry.jpg',
      '/images/products/gs-markets/trade-confirmation.jpg',
      '/images/products/gs-markets/trade-blotter.jpg',
      '/images/products/gs-markets/reuters-news-reader.jpg',
    ],
    technologies: [
      { label: 'Java', category: 'architecture' },
      { label: 'Spring', category: 'architecture' },
      { label: 'Objective-C', category: 'mobile' },
      { label: 'Objective-C++', category: 'mobile' },
      { label: 'C++', category: 'mobile' },
    ],
    period: 'Jul 2011 - Feb 2015',
  },
  {
    id: 'nasa',
    name: 'GMAT',
    company: 'NASA',
    role: 'Software Engineer',
    tagline: 'General Mission Analysis Tool for space missions',
    description:
      'NASA GMAT is an open-source mission-design system for modeling how spacecraft travel through complex orbital environments. Engineers can visualize trajectories in 3D, optimize orbital transfers, analyze sensor fields of view, and simulate missions across multiple celestial bodies. Its flight-dynamics and visualization tools support satellite operations, lunar missions, and interplanetary trajectory planning across NASA and the wider space community.',
    logoSrc: nasaLogo,
    screenshots: [
      '/images/products/nasa/gmat-output-example.webp',
      '/images/products/nasa/gmat-lunar-cube-sat.webp',
      '/images/products/nasa/gmat-mars-transfer.webp',
      '/images/products/nasa/gmat-geo-transfer.webp',
      '/images/products/nasa/gmat-fov.webp',
    ],
    screenshotLayout: 'desktop',
    url: 'https://sourceforge.net/projects/gmat/',
    technologies: [
      { label: 'C++', category: 'architecture' },
      { label: 'wxWidgets', category: 'architecture' },
      { label: 'MATLAB', category: 'data' },
      { label: 'OpenGL', category: 'architecture' },
    ],
    period: 'Jun 2009 - Aug 2009',
  },
]
