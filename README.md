# kevinmamaqi.com

Source for [kevinmamaqi.com](https://kevinmamaqi.com), the personal site of Kevin Mamaqi Kapllani: selected work, writing, experience and a printable CV.

The site is static. Bun and React 19 render the pages to HTML at build time. In the browser, small scripts handle the theme, the mobile menu and the homepage sculpture.

## Run it

Requires [Bun](https://bun.com) 1.3 or later.

```bash
bun install
bun run dev      # http://localhost:3000, re-renders on every request
bun run build    # writes dist/
```

`dist/` is plain static files and can be served from any host.

## Layout

```
├── src/
│   ├── build.tsx          renders the homepage and /cv/ into dist/
│   ├── dev.tsx            development server
│   ├── page.tsx           homepage
│   ├── cv.tsx             print-ready CV at /cv/
│   ├── template.ts        HTML document shell
│   ├── content/           role names, dates, positioning and the writing list
│   ├── styles.css         homepage styles
│   └── cv-styles.css      CV screen and print styles
├── public/                copied to dist/ as is
│   ├── styles/            base.css (tokens and page chrome) plus one stylesheet per page type
│   ├── notes/             articles and slide decks, as static HTML
│   ├── bloom/             mesh and poster for the homepage sculpture
│   ├── labs/              the flower lampshade generator, renderer and STL files
│   └── cv.pdf             committed export of /cv/
├── functions/             Cloudflare Pages middleware that password-protects private lab pages
└── scripts/               exports for the CV PDF, the social card and the sculpture mesh
```

## Design system

Warm paper, EB Garamond for display, Inter for body text and a vermilion flower mark.

`public/styles/base.css` owns the design tokens, the site header and the footer. Each page type adds its own stylesheet on top: `src/styles.css` for the homepage, `note.css` for articles, `deck.css` for slide decks and `lampshades.css` for the lampshade note. Tokens are defined in `base.css` and nowhere else.

## Content

Role names, dates and the homepage copy live in `src/content/positioning.ts`. Writing entries live in `src/content/writing.json`. Set `linkedin` on a locally hosted article to add an "Also on LinkedIn" link.

## CV and social card

`/cv/` is built alongside the homepage, and its print stylesheet is tuned for A4. `public/cv.pdf` and `public/social-card.png` are committed exports. To refresh them, build first, then run:

```bash
python scripts/render-cv.py --font-dir <fonts>            # needs WeasyPrint and PyMuPDF
python scripts/render-social-card.py --font-dir <fonts>   # needs ImageMagick
```

`<fonts>` is a folder with the Google Fonts files saved as `EBGaramond.ttf` and `Inter.ttf`. `render-cv.py` also accepts `--preview-dir` to write page images. On Homebrew macOS, WeasyPrint may need `DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib`.

## Homepage sculpture

The six-petal form comes from the same differential-growth solver as the flower lampshades. The homepage serves a static first view and a compact mesh from `public/bloom/`. Drag to rotate it, use the arrow keys to rotate and tilt, or press Home to reset.

The generated assets are committed. After changing the growth parameters in `scripts/grow-bloom.js` or the projection in `public/bloom/contours.js`, run `bun scripts/grow-bloom.js` (needs ImageMagick), then `bun run build`.

## Flower lampshades

`public/labs/flower-lampshades/` holds a generator for five 3D-printable lampshades, a browser renderer and the exported STL files. The [project note](https://kevinmamaqi.com/notes/flower-lampshades/) explains how the shades grow and what the renderer checks before it allows an export.

```bash
bun test public/labs/flower-lampshades/gen-v2/tests/
```

Nothing has been physically printed yet. Camellia and Lily have walls that intersect, so the renderer blocks their export.

## Deploy

The site runs on Cloudflare Pages as a direct upload with Wrangler. The repository is not connected to Cloudflare's Git integration.

```bash
bun run pages:dev      # local Pages preview of dist/
bun run pages:deploy   # build and upload to the kevinmamaqi Pages project
```

## Earlier versions

Older implementations are archived on GitHub as `gatsby-kevinmamaqi`, `web`, `web_sapper` and `simpleportfolio`. This repository has served `kevinmamaqi.com` since June 2026.
