# nibraun.de – Personal Portfolio

Personal website for Niklas Braun, with a Home teaser, a software portfolio under `/work/`, and photography under `/photos/` (German: `/de/`, `/de/work/`, `/de/photos/`). Home shows a large welcome heading above full-width Work/Photos previews, side by side on desktop and stacked on mobile. The Photos card randomly shows one gallery lead image; there is no separate hero photo. Work holds the previous portfolio.

## Design

The Work portfolio is "radically reduced". On desktop it
reads top-down in three tiers on a 12-column grid. The intro comes first,
across up to ten columns. Below it, a compact project index takes four columns
and the preview takes eight. Hovering or focusing a project changes the preview.
Drift is selected on arrival, so its diff view is visible immediately. The
project rows open a native dialog with the project image, description, stack
and external links. GitHub projects also link to their documentation and releases.
Escape, the close button or a click on the backdrop closes the dialog and
returns focus to the project row. On touch screens, the first tap opens it.
Without JavaScript or dialog support, rows remain direct external links.
The bottom tier puts experience, stack, and contact side by side. On narrow screens
the selected project becomes a card, the rest stay as list rows, and the preview
column goes away.

Two themes follow Monokai Pro: Light Sun and the dark default filter. The
first visit picks one from `prefers-color-scheme`, a switch in the top bar
overrides it, and `localStorage` keeps the choice. Each project takes one of the
six Monokai accents in turn, and the active project shows it in three places only:
the row arrow, the active row background, and the link underline. Some accents only reach about 3:1, so they never color small text. Geist sets the text, Geist Mono the labels and dates.

Project placeholders use soft, static gradients with rounded corners.
Drift and Admin Toolbar use yellow, orange and pink; Sippy uses violet and blue.
The colors come from the theme tokens in `src/tailwind.css`, with lighter mixes
in Light Sun. A shared `img/cover-texture.svg` adds subtle clouds and grain.
The decorative covers contain no text or recognizable shapes and resize to
4:3 on mobile and 16:9 in the desktop preview without JavaScript.
Projects can replace the composition with a screenshot. Drift uses its diff
view, shown without cropping in the desktop preview and active mobile card.
A separate link opens the full-resolution image.
The Drift dialog also shows the file browser and project dashboard. Borderless
previous/next buttons and the arrow keys change screenshots; a caption and
counter identify the current view. The full-resolution link follows the selected
image. Reopening the dialog starts at the diff view.

## Features

- Project index with hover and focus preview on desktop, featured card on mobile
- Static English and German Home, Work, photo index and gallery pages; old `?lang=de` links redirect
- Home with Work/Photos cards; the Photos thumbnail randomly uses one gallery lead image. Links go to `/work/` and `/photos/` (German: `/de/work/` and `/de/photos/`)
- Photo index with thumbnail cards linking to individual galleries
- Minimal gallery lightbox with keyboard navigation, image counter and optional captions; no animations or runtime dependencies
- All content, JSON-LD (`ProfilePage`, `Person`, project list), `sitemap.xml`, `robots.txt` and `llms.txt` ship as static files, so crawlers without JavaScript see the full page
- Monokai Pro and Monokai Pro Light Sun themes, switchable and stored in `localStorage`
- Text selection with a tinted ground and a wavy underline; each new selection takes the next accent color, project rows keep their own
- One plain, sticky header bar with the navigation on the left, the EN/DE language toggle and theme control on the right and a subtle divider; below 480 px the navigation labels sit under their icons so the bar stays on one line
- Visible keyboard focus, 44 px touch targets on mobile, reduced-motion support
- Static deployment and vanilla JavaScript, no browser runtime dependencies; browser logic handles the theme, Home's random Photos thumbnail and Work previews

## Tech Stack

- Static Twig.js templates in `src/templates/`, rendered by `scripts/build-html.mjs` with Node; `twig` is an npm dev dependency
- `sharp` for build-time photo processing; no PHP or Twig runtime is deployed
- Tailwind CSS v4, with tokens and custom styles in `src/tailwind.css`
- Geist and Geist Mono, self-hosted in `fonts/` (SIL OFL 1.1)
- `translations.json` for German and English content
- `projects.json` for project links, order, and labels
- No automatic GitHub API requests or repository caches in the visitor's browser

## Development

```bash
npm install
npm run build     # CSS, localized HTML pages, photo variants, sitemap.xml and llms.txt
npm run dev       # CSS watch mode (first terminal)
npm run serve     # static server on http://localhost:8000 (second terminal)
```

`index.html`, `de/index.html`, `work/`, `de/work/`, `photos/`, `de/photos/`,
`imprint/`, `privacy/`, `de/impressum/`, `de/datenschutz/`, `sitemap.xml` and
`llms.txt` are generated, including the individual galleries.
Edit `src/templates/`, `translations.json` or the relevant data files and run
`npm run build:html` (or `npm run build`). Both builds use Node and `sharp`;
Twig.js renders HTML at build time only. The build stops with an error when a
translation key is missing in either language. Reload the browser after edits;
the static server does not inject live reload.
For a background CSS watcher without an interactive terminal, use
`npm run dev -- --watch=always`.

## Templates

`src/templates/layout.twig` defines the shared document structure. The page
templates `pages/{home,work,photos,gallery,legal}.twig` extend it and override blocks
for page-specific content, metadata and scripts. Includes reuse shared markup:

- `partials/{top-bar,header,footer,theme-init,language-theme-controls,theme-controls}.twig` for shared page elements
- `components/{picture,cover,project-row,project-preview,photo-card}.twig` for images, project displays and photo index cards
- `partials/{theme-script,home-script,work-script}.twig` for browser logic, included in the rendered pages

Translations are exposed as `t(key)` with strict validation. Autoescaping is
enabled; only intentional footer HTML and serialized JSON use `raw`. Keep
ordinary text and data escaped. Neither templates nor the Twig.js runtime are
needed on the web server.

## Legal Pages

Legal notice and privacy policy are available at `/imprint/` and `/privacy/`,
with German versions at `/de/impressum/` and `/de/datenschutz/`. The shared footer
links to them on every page. `legal.json` holds operator and hosting details,
error- and access-log retention and the review date; text remains in `translations.json`.
Update both when hosting or data processing changes, and rebuild. `legal.json`
is a build input and does not need to be deployed.

The site runs on the operator's Hetzner server `hafen` (Falkenstein, Germany)
behind Caddy. Caddy writes an access log with truncated IP addresses (IPv4 /24,
IPv6 /48) that is kept at most 7 days; GoatCounter on the same server builds
visitor statistics from it. Error messages that may contain full IP addresses
end up in the system journal, which must keep at most 14 days. Email stays with
netcup. The server setup is documented in the `hafen` repo.
Fonts, images and scripts are self-hosted. Theme preference is the only browser
storage currently used; there are no automatic GitHub API requests and no
analytics scripts.
Check the data processing agreements with Hetzner and netcup and obtain legal
review before publication; the templates do not guarantee legal compliance.

## Project Data

`projects.json` lists projects in display order. `year` and `repo` are
optional. `repo` distinguishes GitHub links from website links and supplies
repository information for structured data; no live metadata is requested.
`website` is optional and adds a link to the project's own website. The project
list, JSON-LD `url` and `llms.txt` then use the website and keep `href` as the source link. `kind` fills the type column and `stack` the preview. `art` selects
a gradient variant through its `cover-<art>` class in `src/tailwind.css`;
without it the page shows the `cover` word instead. `language` sets `programmingLanguage` in the JSON-LD.
`descriptionKey` points into `translations.json`.
Set `featured: true` on one project to select it on arrival. Without a featured
project, the first project is selected. The list keeps its display order.

To use screenshots, add a `screenshots` array to the project, with entries such as
`{ "file": "drift-diff.png", "altKey": "work.drift.screenshotAlt", "captionKey": "work.drift.diffView" }`.
The first image is the project cover, and the dialog shows all images in order.
The older singular `screenshot` field still works for one image.
Put the PNGs in `src/images/projects/`. Add alt text and optional captions in
both languages to `translations.json`. The build generates 640 px, 1280 px and 1920 px
WebP previews without upscaling and a lossless full-size PNG in `img/projects/`.
It strips image metadata. These generated files are ignored by Git and included
in deployment with the rest of `img/`.

`stack.json` holds the stack groups: `labelKey` points into
`translations.json`, `items` are technology names in display order. An item can
also be `{ "name", "noteKey" }`; the page then shows the name with the
translated note in parentheses. The build
also uses them for `knowsAbout` in the JSON-LD and for `llms.txt`. Both files are build inputs
only; the browser no longer loads them.

## Photography

`/photos/` (English) and `/de/photos/` (German) show thumbnail cards linking to
individual galleries. Home links to the photo index and randomly chooses one
of the galleries' lead images for the Photos card. Until projects are added, the index
shows a short empty-state message.

Add projects in display order to `photos.json`:

```json
{
  "projects": [
    {
      "slug": "winter-forest",
      "titleKey": "photos.winter.title",
      "descriptionKey": "photos.winter.description",
      "images": [
        {
          "file": "winter-forest/tree.jpg",
          "altKey": "photos.winter.tree.alt",
          "captionKey": "photos.winter.tree.caption",
          "teaser": true
        }
      ]
    }
  ]
}
```

Add each translation key to both languages in `translations.json`. `captionKey`
is optional; descriptive alt text is required. The optional gallery-level `year`
field stores the year of the series. Place the original in
`photo-originals/winter-forest/tree.jpg`. This directory is gitignored and must
never be deployed. Keep a separate backup of the originals.

Set `teaser: true` on one image per gallery. That image is used for the photo
index thumbnail, included in the Home Photos card's random selection, and placed first in the
gallery. All remaining images keep their relative order from `photos.json`.
With no marked image, the first entry is used; multiple marked images fail the
build. The Home Photos card selects from one lead image per gallery, not from all
photos; without JavaScript it shows the first gallery's lead image.

Run `npm run build`. `sharp` (a build-time dependency only) creates AVIF, WebP
and JPEG copies in `img/photos/`, at 480, 800, 1200, 1800 and 2560 px wide,
without enlarging smaller sources. It corrects EXIF orientation and removes
metadata, including GPS. URLs include a content/settings hash; unchanged
variants are reused on subsequent builds. Publish only the generated copies.
`img/photos/` is gitignored as well: build it locally before each deployment.

The build writes `/photos/winter-forest/` and `/de/photos/winter-forest/`, adds
them to the index and sitemap, and renders responsive `picture` elements with
intrinsic dimensions. Only the first photo loads eagerly, with high fetch
priority and sequence-sized `sizes` so it can start loading before layout or
JavaScript. Subsequent photos use `loading="lazy"` and `sizes="auto, …"` on all
AVIF, WebP and JPEG candidates: browsers supporting auto sizes select a variant
from the actual image width in the grid or sequence, including after resizing
or changing views. Older browsers use the responsive sequence sizes as a
fallback. The original image dimensions and CSS widths reserve the layout before
loading. Originals and full-gallery preloads are never shipped.

Click or tap a gallery photo in either view to open the lightbox. Previous/next
buttons and the left/right arrow keys navigate. Clicking or tapping the left half
of the displayed photo goes back, the right half goes forward; navigation stops
at the ends. Only the photo itself is a navigation target, not the empty area
around it. Close with the top-right button, Escape, or a click on the empty area around the
photo. Images fit the available screen without cropping or animations. Optional
captions and an image counter sit below the photo. Native modal dialog behavior
keeps focus inside and the background inert; closing returns focus to the image
link without changing the gallery's scroll position. The background cannot scroll
while the lightbox is open. The theme switch immediately left of the close button
uses the same saved preference as the header and footer controls.

The lightbox only loads the selected photo using the existing responsive variants
and sizing based on the available width and height. No zoom, autoplay, swipe
controls, thumbnail strip or full-screen API is used. Without JavaScript or modal
dialog support, the image links open the largest optimized JPEG variant directly.
`partials/lightbox.twig` contains the shared dialog, and `gallery-script.twig`
handles its behavior within the common `DOMContentLoaded` handler.

Configure the server to send `Cache-Control: public, max-age=31536000, immutable`
for existing hashed files in `/img/photos/`; HTML should revalidate instead.
For Caddy, add this inside the existing site block (not the deployed web root):

```caddyfile
@photoVariants {
    path_regexp ^/img/photos/[a-f0-9]{20}-[0-9]+\.(avif|webp|jpg)$
    file
}
header @photoVariants Cache-Control "public, max-age=31536000, immutable"

@html path / */ *.html
header @html Cache-Control "no-cache"
```

The file matcher prevents caching missing image responses for a year. The
existing `handle_errors 404` block also sets `header Cache-Control "no-store"`.
These rules are configured in `/etc/caddy/Caddyfile` on `hafen`; the static build
and deploy script do not set them. On 2026-10-03, HTTPS checks against Hetzner
confirmed immutable caching for AVIF/WebP/JPEG, HTML revalidation (including 304
responses), and non-cacheable 404s. Photo caching was verified over IPv4 and IPv6.

Verify headers after deployment with `curl -I` on an existing photo URL and a
gallery page. During the DNS migration, stale resolver entries may still reach
the old netcup/Nginx server without these headers. Google DNS already returned
Hetzner's addresses on 2026-10-03, while the local resolver still returned netcup.
Use `curl --resolve` with the current Hetzner address to check the new server
independently of DNS propagation; do not change the old host based on stale DNS.

Removed projects and old image variants are not automatically deleted: remove
their generated directories from the deployment when retiring a series, but
retain cached variants during rollouts. `npm test` checks the index and
image/gallery build using temporary fixtures.

## Deployment

Run `npm run build`, then copy these files to the web server root. The pages
use root-relative paths, so the site must live at the domain root.

- `index.html`
- `404.html` (German version in `de/404.html`)
- `work/`
- `de/` (including Work, Photos, legal notice and privacy policy)
- `imprint/`
- `privacy/`
- `photos/` (including generated galleries)
- `robots.txt`
- `sitemap.xml`
- `llms.txt`
- `dist/tailwind.css`
- `fonts/`
- `img/`

`npm run deploy` builds, tests and uploads these paths with `rsync` to
`hafen:/srv/nibraun.de` (override with `DEPLOY_HOST` and `DEPLOY_DIR`). It does
not delete files on the server, so old image variants survive rollouts.

## Links

- **Live**: [nibraun.de](https://nibraun.de)
- **GitHub**: [github.com/nibra180](https://github.com/nibra180)
- **WariKoda**: [github.com/WariKoda](https://github.com/WariKoda)
- **Instagram**: [instagram.com/nibraun_](https://www.instagram.com/nibraun_/)
- **Employer**: [Sharpness Solutions GmbH](https://sharpness.de)

## License

This repository is publicly visible, but it is not licensed for free use, reproduction, modification, or redistribution.

All rights reserved.
