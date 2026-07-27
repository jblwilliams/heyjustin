export interface Talk {
  slug: string
  title: string
  shortTitle: string
  subtitle: string
  event: string
  slideCount: number
  coverSrc: string
  pdfSrc: string
  slideTitles: string[]
  getSlideSrc: (slideNumber: number) => string
}

const basePath = '/talks/building-an-ai-native-company'

export const talks: Talk[] = [
  {
    slug: 'building-an-ai-native-company',
    title: 'Building an AI-Native Company',
    shortTitle: 'AI-Native Company',
    subtitle: 'Reimagining How We Work',
    event: 'Amplified Intelligence Workshop',
    slideCount: 21,
    coverSrc: `${basePath}/slides/slide-01.jpg`,
    pdfSrc: `${basePath}/Building-an-AI-Native-Company.pdf`,
    slideTitles: [
      'Building an AI-Native Company',
      'Is AI Actually Making Us Productive?',
      'What The Numbers Mean',
      "Individual Gains Don't Automatically Become Org Gains",
      'A Model Alone Is Not a Model With Tools',
      'Accuracy and Errors Compound',
      'AI Is Only as Good as Its Context',
      'Automate The Mundane',
      'Lives in Git, Searchable, Source of Truth',
      'The Knowledge Primitive',
      'Culture Is the Operating System',
      'Amplify Intelligence, Not Noise',
      'The Shrinking Role of Code',
      "Redefining What You're Here to Do",
      'You Can Move Up and Down the Stack',
      'The Brain Is the Director',
      'The Hands',
      'The Goal Is Fixed. The Tools Are Not.',
      'Dispatch From Where You Already Work',
      "What's Left for Us",
      'What Are You Going to Automate First?',
    ],
    getSlideSrc: (slideNumber) =>
      `${basePath}/slides/slide-${String(slideNumber).padStart(2, '0')}.jpg`,
  },
]

export function getTalkBySlug(slug: string): Talk | undefined {
  return talks.find((talk) => talk.slug === slug)
}
