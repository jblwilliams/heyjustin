# heyjustin.dev

A personal website presented as an iOS 6 device. It combines skeuomorphic app
design, a live water wallpaper, and app-launch transitions with Justin's writing,
work, photography, and presentations.

## Apps

- **Notes** - Markdown articles on a lined legal pad, with rich link embeds.
- **Photos** - Generated photo albums with responsive image sizes and a
  fullscreen viewer.
- **About** - Contact-card biography and career history.
- **Portfolio** - Product work, case-study details, screenshots, and videos.
- **Talks** - A presentation library with landscape slides, swipe and keyboard
  navigation, thumbnails, zoom, fullscreen mode, and PDF downloads.

The device also includes an animated lock screen, a procedural rain wallpaper,
an iOS-style status bar and hardware frame, and icon-to-app launch animations.

## Tech Stack

- React 19
- TypeScript 5.9
- Vite 7
- React Router 7
- React Three Fiber and Three.js
- React Markdown and Remark GFM
- Vanilla CSS
- Sharp and ExifTool for the photo import pipeline

## Getting Started

```bash
npm install
npm run dev
```

The development server runs on the port configured in `vite.config.ts`.

### Checks

```bash
npm run build
npm run lint
npm run preview
```

Production output is written to `dist/`.

## Routes

| Route | App |
| --- | --- |
| `/` | Home screen |
| `/about` | About |
| `/notes` | Notes library |
| `/notes/:slug` | Note detail |
| `/photos` | Photo albums |
| `/portfolio` | Portfolio |
| `/talks` | Talks library |
| `/talks/:slug` | Presentation viewer |

## Adding Content

### Notes

Add a Markdown file to `src/content/notes/` with frontmatter:

```markdown
---
slug: example-note
title: Example Note
date: 2026-07-26
preview: A short description shown in the Notes list.
---

The note body supports Markdown and GFM.
```

Standalone Twitter/X and Substack links can render as rich cards. Refresh their
cached metadata after adding or changing embeds:

```bash
npm run fetch-embeds
```

### Talks

Talk metadata lives in `src/data/talks.ts`. Each talk defines its title, slug,
slide count, slide titles, cover image, PDF path, and slide asset paths.

Static assets follow this layout:

```text
public/talks/
└── presentation-slug/
    ├── Presentation-Name.pdf
    └── slides/
        ├── slide-01.jpg
        ├── slide-02.jpg
        └── ...
```

The current deck was rendered at 2400 × 1350 so it remains sharp on high-density
landscape displays:

```bash
pdftoppm \
  -jpeg \
  -r 180 \
  -jpegopt quality=90,progressive=y,optimize=y \
  /path/to/presentation.pdf \
  public/talks/presentation-slug/slides/slide
```

Copy the original PDF into the presentation directory, then add its metadata to
the `talks` array.

### Photos

Album definitions live in `src/data/albums.config.json`. Source images are
assigned to albums using their metadata keywords. Importing generates 600px,
1600px, and 2600px variants and refreshes
`src/data/albums.generated.json`.

```bash
npm run import-photos -- /path/to/source-images
```

### Portfolio

Portfolio entries live in `src/data/products.ts`. Supporting images and videos
are stored under `public/images/products/`.

### About

About content is maintained in `src/pages/AboutApp.tsx`.

## Project Structure

```text
src/
├── assets/
│   └── images/icons/       # App icon artwork
├── components/
│   ├── embeds/             # Rich Markdown embeds
│   ├── LockScreen/         # Animated lock screen
│   ├── Wallpaper/          # Procedural rain wallpaper
│   ├── AppHeader.tsx
│   ├── AppIcon.tsx
│   └── DeviceFrame.tsx
├── content/
│   └── notes/              # Markdown articles
├── data/
│   ├── albums.ts
│   ├── notes.ts
│   ├── products.ts
│   └── talks.ts
├── pages/                  # The five app interfaces
├── styles/                 # Shared tokens and global styles
├── App.tsx                 # Routing and app-launch lifecycle
└── main.tsx

public/
├── images/                 # Photo and portfolio media
└── talks/                  # Presentation slides and PDFs
```

## Design System

- Shared visual tokens: `src/styles/variables.css`
- App icons: `src/components/AppIcon.css`
- Device hardware and status bar: `src/components/DeviceFrame.css`
- App launch and close transitions: `src/App.css`

The interface intentionally follows the visual language of iOS 6: glossy icons,
textured navigation bars, physical depth, compact type, and direct-manipulation
motion.

## Deployment

Build the static site with:

```bash
npm run build
```

Deploy `dist/` to a static host. The repository includes `public/_redirects` so
hosts that support Netlify-style redirects can serve React Router deep links
through `index.html`.

## License

MIT
