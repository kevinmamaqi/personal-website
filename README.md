# kevinmamaqi.com

The personal site of Kevin Mamaqi Kapllani, with selected projects, writing, experience and a printable CV.

Built with **Bun + React 19 + SSG**. Pages are rendered to HTML at build time and served as static files; a small shared script stores each visitor's light/dark theme preference.

## Requirements

- [Bun](https://bun.com) `>= 1.3`

## Develop

```bash
bun install
bun run dev          # http://localhost:3000
```

The dev server re-renders the page on every request, so editing `src/page.tsx` or `src/styles.css` only requires a browser refresh.

## Build

```bash
bun run build        # writes dist/index.html and copies public/
```

The `dist/` folder is fully static and can be served from any host or CDN — Vercel, Netlify, Cloudflare Pages, S3 + CloudFront, Fly Static, GitHub Pages, a coffee shop's hard drive.

## Homepage sculpture

The six-petal form uses the differential-growth solver from the flower lampshades project. The homepage serves a static first view and a compact mesh from `public/bloom/`. Drag to rotate, use the arrow keys to rotate and tilt, or press Home to reset. The drawing stays still between interactions.

The generated assets are checked in. After changing the growth parameters in `scripts/grow-bloom.js` or the projection in `public/bloom/contours.js`, run `bun scripts/grow-bloom.js` with ImageMagick installed, then `bun run build`. This study is independent of the printable shade specifications.

## Cloudflare Pages

The zero-cost production target is Cloudflare Pages Direct Upload.

Cloudflare Pages project:

```text
kevinmamaqi
```

Deployments are direct uploads using Wrangler; the GitHub repository (`kevinmamaqi/personal-website`) is the source of truth but is not attached to Cloudflare's Git integration.

```bash
bun add -d wrangler@latest   # one-time setup
bun run pages:dev            # local Pages preview from dist/
bun run pages:deploy         # deploys dist/ to the kevinmamaqi Pages project
```

If this site is later connected through Cloudflare's Git integration, use:

- Root directory: `website`
- Build command: `bun run build`
- Build output directory: `dist`
- Project name: `kevinmamaqi`

The stable Pages URL is `https://kevinmamaqi.pages.dev`. Custom-domain setup should point `kevinmamaqi.com` to the Pages project through Cloudflare Pages custom domains, not to an individual deployment hash URL.

## Project layout

```
website/
├── public/              static assets copied verbatim
│   ├── styles/
│   │   ├── base.css     shared design tokens + page chrome (all pages)
│   │   ├── note.css     note entity (articles under /notes/)
│   │   └── deck.css     presentation entity (slide decks)
│   ├── notes/           static note/presentation pages
│   ├── avatar.svg
│   ├── favicon.svg
│   ├── _headers
│   └── robots.txt
├── src/
│   ├── build.tsx        SSG entry: renders to dist/index.html
│   ├── dev.tsx          Bun.serve() dev server
│   ├── page.tsx         the frontpage (content + structure)
│   ├── cv.tsx           the print-ready CV page at /cv/
│   ├── cv-styles.css    CV screen and print styles
│   ├── styles.css       frontpage-only styles (base.css is inlined ahead)
│   └── template.ts      HTML document shell (head, meta, fonts)
├── package.json
└── tsconfig.json
```

## Page entities

Every page type shares one design system. `public/styles/base.css` owns the tokens and chrome; the frontpage, notes, and presentations each layer their own entity stylesheet on top. New pages extend an entity stylesheet — tokens are never copied into a page.

## CV

`/cv/` is generated as a static page alongside the homepage. It uses the shared site header, while its own header includes a `Download CV` link that opens `/cv.pdf` in a new tab. The print stylesheet remains tuned for A4.

Role names and dates are shared in `src/content/positioning.ts`. Writing entries live in `src/content/writing.json`; add a row there without changing the list component. Set `linkedin` on a locally hosted article to add an “Also on LinkedIn” link. Keep external article links until their source Markdown is available.

The PDF and 1200×630 social card are committed static exports. To refresh them, build first, then run `scripts/render-cv.py` (WeasyPrint and PyMuPDF) or `scripts/render-social-card.py` (ImageMagick) with `--font-dir` pointing to the Google Fonts EB Garamond and Inter TTFs, named `EBGaramond.ttf` and `Inter.ttf`. The CV renderer accepts `--preview-dir` for page images. On Homebrew macOS, WeasyPrint may need `DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib`.

## Legacy sites

Older implementations are archived on GitHub: `gatsby-kevinmamaqi`, `web`, `web_sapper`, and `simpleportfolio`. The live `kevinmamaqi.com` domain was moved to this Cloudflare Pages project on 2026-06-19; this folder is the canonical current implementation.

## Design

Warm paper, EB Garamond for display, Inter for body text and a vermilion flower mark. The homepage pairs a short introduction with an interactive sculpture, followed by selected work, a biography and experience, working method, writing and contact.
