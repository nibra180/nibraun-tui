# nibraun.de – Personal Portfolio

Personal website for Niklas Braun, with a Home teaser, a software portfolio under `/work/`, and photography under `/photos/` (German: `/de/`, `/de/work/`, `/de/photos/`). Home shows a Work card and a Photos card, side by side on desktop and stacked on mobile. The Photos card randomly shows one gallery lead image; there is no separate hero photo. Work holds the software portfolio.

## Design

The interface follows Fuge, the design system shared by my own web apps. Its rules
are in `fuge/DESIGN.md`. `css/fuge/` holds unchanged copies of its stylesheets,
the Inter font and `theme.js`. `css/site.css` holds the site's own styles and
takes every color and size from the variables in `css/fuge/tokens.css`.
`fuge.json` sets the App profile and the accent hue; `npm run tokens` rewrites
`tokens.css` after a change there.

There is a light and a dark scheme. The first visit picks one from
`prefers-color-scheme`, the button in the header overrides it, and
`localStorage` keeps the choice under the key `fuge-theme`.

Work lists the projects as cards. A project with screenshots takes a full row,
with its first screenshot beside the text. The screenshot and the screenshots
button open a native dialog with all screenshots, the description, the stack
and external links. GitHub projects also link to their documentation and
releases there. Previous/next buttons and the arrow keys change screenshots; a
caption and counter identify the current view. The full-resolution link follows
the selected image. Reopening the dialog starts at the first screenshot.
Escape, the close button or a click on the backdrop closes the dialog and
returns focus to the opener. Without JavaScript or dialog support, the
screenshot links open the full-resolution image. Below the projects,
experience, stack and contact each take a card.

## Features

- Project cards; a project with screenshots opens a dialog that shows them all
- Static English and German Home, Work, photo index and gallery pages; old `?lang=de` links redirect
- Home with Work/Photos cards; the Photos thumbnail randomly uses one gallery lead image. Links go to `/work/` and `/photos/` (German: `/de/work/` and `/de/photos/`)
- Photo index with thumbnail cards linking to individual galleries
- Minimal gallery lightbox with keyboard navigation, image counter and optional captions; no animations or runtime dependencies
- All content, JSON-LD (`ProfilePage`, `Person`, project list), `sitemap.xml`, `robots.txt` and `llms.txt` ship as static files, so crawlers without JavaScript see the full page
- Light and dark scheme, switchable and stored in `localStorage`
- One plain, sticky header bar with the navigation on the left, the EN/DE language toggle and theme control on the right and a subtle divider; below 420 px the navigation drops its icons so the bar stays on one line
- Visible keyboard focus, enlarged touch targets for header controls and icon buttons, reduced-motion support
- Static deployment and vanilla JavaScript, no browser runtime dependencies; browser logic handles the theme, Home's random Photos thumbnail, the Work dialog and the gallery

## Tech Stack

- Static Twig.js templates in `src/templates/`, rendered by `scripts/build-html.mjs` with Node; `twig` is an npm dev dependency
- `sharp` for build-time photo processing; no PHP or Twig runtime is deployed
- Fuge for the interface: copies in `css/fuge/`, own styles in `css/site.css`, no CSS build
- Inter, self-hosted in `css/fuge/fonts/` (SIL OFL 1.1)
- Lucide icons (ISC license), copied into `src/templates/icons/`
- `translations.json` for German and English content
- `projects.json` for project links, order, and labels
- No automatic GitHub API requests or repository caches in the visitor's browser

## Development

```bash
npm install
npm run build     # localized HTML pages, photo variants, sitemap.xml and llms.txt
npm test          # tests and the Fuge check; both read the built HTML
npm run serve     # static server on http://localhost:8000
```

`index.html`, `de/index.html`, `work/`, `de/work/`, `photos/`, `de/photos/`,
`imprint/`, `privacy/`, `de/impressum/`, `de/datenschutz/`, `sitemap.xml` and
`llms.txt` are generated, including the individual galleries.
Edit `src/templates/`, `translations.json` or the relevant data files and run
`npm run build`. The build uses Node and `sharp`;
Twig.js renders HTML at build time only. The build stops with an error when a
translation key is missing in either language. Reload the browser after edits;
the static server does not inject live reload. `css/site.css` needs no build.

## Templates

`src/templates/layout.twig` defines the shared document structure. The page
templates `pages/{home,work,photos,gallery,legal}.twig` extend it and override blocks
for page-specific content, metadata and scripts. Includes reuse shared markup:

- `partials/{header,footer,theme-init,language-theme-controls,theme-controls,lightbox}.twig` for shared page elements
- `components/{picture,cover,home-card,project-card,project-info,project-dialog,project-screens,photo-card}.twig` for images, project displays and photo index cards
- `icons/*.twig` for Lucide icons, each an unchanged copy of the file in the Fuge repository
- `partials/{theme-script,home-script,work-script,gallery-script}.twig` for browser logic, included in the rendered pages

`partials/theme-init.twig` is the output of `node fuge/fuge.mjs head`. It sets
the scheme before first paint and carries the page background as `theme-color`.
Regenerate it after changing the accent or base color in `fuge.json`; a test
compares the two.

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
Fonts, images and scripts are self-hosted. The theme preference and the gallery
view are the only browser storage used; there are no automatic GitHub API requests and no
analytics scripts.
Check the data processing agreements with Hetzner and netcup and obtain legal
review before publication; the templates do not guarantee legal compliance.

## Project Data

`projects.json` lists projects in display order. `year` and `repo` are
optional. `repo` distinguishes GitHub links from website links and supplies
repository information for structured data; no live metadata is requested.
`website` is optional and adds a link to the project's own website. The project
list, JSON-LD `url` and `llms.txt` then use the website and keep `href` as the source link. `kind` appears in the dialog header and `stack` below the description. `language` sets `programmingLanguage` in the JSON-LD.
`descriptionKey` points into `translations.json`.
Set `featured: true` on the project whose screenshot should load eagerly, with
high fetch priority. The list keeps its display order.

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
uses the same saved preference as the header control.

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
- `css/` (Fuge copies, Inter and `site.css`)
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
