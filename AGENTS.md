# Agent Guidelines – nibraun.de

## Projektübersicht

Persönliche Website für Niklas Braun: Softwareentwicklung und Fotografie.
Navigation auf allen Seiten: **Home – Work – Photos** (Deutsch: Arbeit, Fotos).
Standard Englisch; deutsche Seiten liegen unter `/de/`.

| Seite | EN / DE | Inhalt |
|---|---|---|
| Home | `/` / `/de/` | Satz zur Person, darunter zwei Spalten mit Links zu Work und Photos |
| Work | `/work/` / `/de/work/` | Projekte mit Screenshots, Erfahrung, Stack und Kontakt |
| Photos | `/photos/` / `/de/photos/` | Intro mit Höhenlinien, Galerieübersicht mit Titelbild, Jahr, Beschreibung und Fotoanzahl |
| Galerie | `/photos/<slug>/` / `/de/photos/<slug>/` | Responsive Fotosequenz, optionale Bildunterschriften |
| Impressum | `/imprint/` / `/de/impressum/` | Betreiber und Kontakt |
| Datenschutz | `/privacy/` / `/de/datenschutz/` | Hosting, Browser-Speicher, E-Mail, Rechte |

## Tech Stack

- Statischer Build mit Node.js; kein PHP oder Twig auf dem Webserver nötig
- **Twig.js** (`twig`) als Build-Dependency; Templates in `src/templates/`
- Eigenes Design ohne Design-System: ein Stylesheet `css/site.css`; kein CSS-Build
- Inter, selbst gehostet in `css/fonts/` (Lizenz in `LICENSE.txt`)
- Vanilla JS im Browser, keine Browser-Runtime-Dependencies; `js/theme.js` wechselt das Farbschema,
  `js/tape.js` zeichnet per WebGL die VHS-Verläufe auf der Work-Seite
- `sharp` erzeugt optimierte AVIF-, WebP- und JPEG-Bilder beim Build

## Templates und Build

- `src/templates/layout.twig`: gemeinsamer Seitenrahmen mit Blocks für Inhalt und Scripts
- `pages/{home,work,photos,gallery,legal}.twig`: Seiten via `{% extends %}`
- `partials/`: gemeinsamer Header, Footer, Theme-Steuerung und Browser-Scripts
- `components/`: Picture, Projektabschnitt (`project*.twig`), Screenshot-Fenster (`project-figure.twig`)
  und Galeriekarte
- `icons/`: Lucide-Icons als unveränderte SVG-Kopien
- Wiederkehrendes Markup über `{% include %}` teilen, nicht zwischen Seiten kopieren
- `scripts/templates.mjs`: zentraler Renderer mit Autoescaping und strikter Variablenprüfung
- `scripts/build-html.mjs`: Home/Work, Rechtstexte, strukturierte Daten, Sitemap und `llms.txt`
- `scripts/paths.mjs`: Sprachabhängige Rechtstext-Routen; Footer-Links auf allen Seiten
- `scripts/build-photos.mjs`: Bildvarianten und Fotoseiten
- Generiertes HTML niemals direkt bearbeiten; Templates/Daten ändern und neu bauen
- HTML gehört in Twig, Datenaufbereitung und Bildverarbeitung in Build-Scripts
- Übersetzungen über `t('key')`; fehlende Übersetzungen müssen den Build abbrechen
- `|raw` nur für bewusst vertrauenswürdiges HTML und sicher serialisiertes Script-JSON
- Script-JSON über `scriptJson()` erzeugen, damit Inhalte kein `<script>` schließen können

## Gestaltung

Vorbild ist superlogical.com/rex: kleine Schriftabstufung, warme Neutraltöne, Haarlinien statt Karten,
Screenshots als Fenster auf eigenen Fotos. Alle Stile stehen in `css/site.css`.

- Tokens stehen oben in `css/site.css`: `--paper`, `--ink`, `--muted`, `--line`, `--plate`, `--scrim`,
  dazu `--gutter`, `--radius`, `--ease` und `--grain`. Hell: Papier `#f5f5f4`, Tinte `#181d16`.
  Dunkel: Papier `#10120f`, Tinte `#ececea`. Neue Farben kommen als Token dazu, nicht als Einzelwert.
- Das dunkle Schema steht zweimal in der Datei: unter `:root[data-theme='dark']` und in der Media Query
  für Besucher ohne JavaScript. Beide Blöcke gleich halten; ein Test vergleicht sie.
- `--muted` muss auf `--paper` mindestens 4,5:1 erreichen, in beiden Schemata. `scripts/design.test.mjs` rechnet nach.
- `--paper` steht auch in `partials/theme-init.twig` und `js/theme.js` (für `theme-color`). Bei einer Änderung
  alle drei Stellen anpassen; ein Test vergleicht sie.
- Farbschema: `partials/theme-init.twig` setzt `data-theme` und `data-theme-choice` vor dem ersten Zeichnen.
  Standard ist das Schema des Geräts. Ein Klick auf den Knopf in der Kopfleiste wechselt zwischen Hell und Dunkel; das Symbol zeigt das gerade genutzte Schema (`partials/theme-controls.twig`, auch in der Lightbox). `localStorage` speichert nur Hell oder Dunkel
  unter dem Schlüssel `theme`.
- Schrift: Die Größe von `html` wächst mit der Breite, deshalb Größen in `em` oder `rem` angeben. Es gibt drei Stufen:
  `.statement` für den Seitentitel, Fließtext, 0,8 em für Bildunterschriften und Fußzeile. Überschriften mit Gewicht 500.
- Flächen: Abschnitte trennt `.section` mit einer Haarlinie. Listen sind `.rows`, `.defs`, `.meta` oder `.links`.
  Keine Karten, keine Schatten, keine Akzentfarbe. Bedienelemente sind Textlinks oder `.icon-btn`.
- Bilder: `.stage` zeigt einen Screenshot als Fenster auf einem Foto, `.plate` auf getöntem Papier, `.photo` ein Foto.
  Körnung liegt über `.stage` und `.plate`. Unter 720 px zeigt `.stage` das Fenster vollständig.
- Wallpaper: Das Feld `wallpaper` in `projects.json` nennt Galerie und Datei. Der erste Screenshot dieses Projekts
  steht auf dem Foto, die Bildunterschrift verlinkt zur Galerie. Nicht im Template festlegen.
- Kopfleiste auf allen Seiten, oben fixiert: Name, Navigation, ein Link zur anderen Sprache (zeigt „DE“ bzw. „EN“) und Schema-Knopf.
  Unter 560 px entfällt der Name, damit die Leiste einzeilig bleibt.
- Work: Jeder Screenshot verlinkt auf sein Bild in voller Größe (neuer Tab).
  Projekte ohne Wallpaper zeigen Text und ersten Screenshot nebeneinander.
- VHS-Verläufe: `js/tape.js` zeichnet die `--glow-*`-Farbfelder mit Bandrauschen, Zeilen und Störstreifen hinter die Screenshots (`.plate`). Geladen über `partials/tape-script.twig` nur auf Work. Läuft nur, solange die Fläche sichtbar ist; bei reduzierter Bewegung ein Standbild, ohne WebGL bleibt der CSS-Hintergrund. Farben kommen aus den Tokens, nicht aus dem Script.
- Work-Intro: weiche Farbflächen mit Körnung (`.intro.has-glow`, Block „WORK INTRO GLOW“ in `css/site.css`), Farben als `--glow-*`-Tokens in hell und dunkel. Die Zeile über dem Statement nutzt dort eine kräftigere Farbe als `--muted`, damit sie auf den Flächen 4,5:1 hält.
- Marker: In `translations.json` markiert `[[…]]` eine Stelle zum Hervorheben. `t()` entfernt die Klammern (Meta-Texte, JSON-LD, llms.txt), `marked(key)` gibt escaptes HTML mit `<span class="marker">` zurück und wird mit `|raw` ausgegeben. Nur in den Statements von Home, Work und Photos, höchstens zwei Stellen je Statement.
- Scroll-Effekte nur per CSS (`animation-timeline`, Block „SCROLL EFFECTS“ am Ende von `css/site.css`): Linie unter der Kopfleiste erst beim Scrollen, Kopfleiste schrumpft dabei samt Inhalt (Größen in der Leiste deshalb in `em`), Abschnitte blenden ein, Screenshot-Fenster bewegt sich schneller als das Wallpaper, Höhenlinien gleiten beim Wegscrollen weg. Ohne Browser-Unterstützung und bei reduzierter Bewegung bleibt die Seite statisch. Elemente mit `overflow: hidden` sind selbst Scroll-Container; ihre Kinder brauchen eine benannte `view-timeline` statt `view()`.
- Nach oben: `a.to-top` in `layout.twig` steht unten rechts fixiert und verlinkt auf `body#top`. Er erscheint per `animation-timeline: scroll()` nach 60 bis 70 % einer Bildschirmhöhe, bei reduzierter Bewegung ohne Einblenden; ohne Browser-Unterstützung ist er immer sichtbar. Die Fußzeile liegt darüber und schiebt sich am Seitenende über den Knopf.
- Home- und Photos-Intro: Höhenlinien hinter dem Statement (`.intro.has-topo`, `partials/intro-topo.twig`). Sie zeichnen sich beim Laden einmal und verschieben sich mit der Maus (`topo-script.twig`); bei reduzierter Bewegung bleiben sie statisch. Die Linien erzeugt `node scripts/generate-contours.mjs`, nicht von Hand bearbeiten.
- Home: Unter dem Intro stehen nur zwei Spalten (`.paths`) mit Titel und Unterzeile (`home.work`, `home.photos`), die zu Work und Photos führen; die ganze Spalte ist der Link. Die Linien laufen durch: Die obere Linie reicht über die volle Fensterbreite, die Trennlinie zwischen den Spalten bis zur Fußzeile (`.paths-section` füllt die restliche Höhe). Unter 720 px stehen die Spalten untereinander, getrennt durch eine Linie über die volle Breite; dort füllt der Abschnitt die Höhe nicht, damit die Zeilen nicht gestreckt werden.
- Galerie: Bis 720 px laufen die Fotos bis an die Bildschirmränder; die Rasteransicht gibt es ab 721 px.
- Umbruchpunkte: 720 px für das Layout, 560 px für die Kopfleiste. Die `sizes`-Angaben in `scripts/` rechnen mit
  der Spalte aus Viewport minus zwei Rändern von 4 vw; bei einer Änderung am Layout mit anpassen.
- Bewegung: `main` blendet einmal ein, Übergänge dauern 0,32 s. `prefers-reduced-motion` schaltet beides ab.
- Vor dem Abschluss einer Änderung an der Oberfläche: `npm run build`, `npm test`, dann Screenshots bei 1440 und
  390 px in hell und dunkel ansehen und bei 360 px prüfen, dass nichts horizontal scrollt.
- `drafts/` enthält die Entwürfe zum Design, ist gitignored und kein Build-Input.
- Gemeinsames Markup per Partial wiederverwenden.

## Konventionen

- Styles nur in `css/site.css`, Farben nur über die Tokens; keine Inline-Styles
- Sections mit `<!-- ==================== NAME ==================== -->` markieren
- Semantisches HTML, sichtbarer Fokus, passende `aria-current`-Zustände und Touch-Ziele
- `prefers-reduced-motion` respektieren; keine Endlosschleifen oder unnötigen Animationen
- Browserlogik in den Script-Partials, eingebunden im gemeinsamen Modul-Script am Ende von `layout.twig`;
  Theme-Initialisierung vor dem ersten Paint ist die Ausnahme
- CSS und JS in Templates über `asset('/pfad')` verlinken: Die URL bekommt einen Inhalts-Hash, weil der Server
  kein `Cache-Control` sendet und Browser sonst alte Dateien behalten. Ein Modul nicht zusätzlich über einen
  anderen Pfad importieren, sonst lädt der Browser es zweimal (deshalb importiert `js/tape.js` kein `theme.js`)
- Website-Texte ausschließlich in `translations.json`, jeweils Deutsch und Englisch
- Code-Kommentare und Commit-Messages auf Englisch; keine Emojis in Dokumentationen
- Kleine, gezielte Änderungen; bestehende Templates und Komponenten wiederverwenden

## Daten und Fotografie

- `projects.json`: Softwareprojekte in Anzeigereihenfolge; `stack.json`: Stack-Gruppen
- Der Projektname ergibt den Anker auf der Work-Seite (`Admin Toolbar` wird `#admin-toolbar`)
- Fotoanzahl über `photos.count.one` und `photos.count.other`; die Galeriebeschreibung enthält kein Jahr,
  das Feld `year` liefert es
- `legal.json`: bestätigte Betreiber-/Hosterdaten, Fehlerlog- und Zugriffslog-Frist und Prüfdatum; Build-Input
- Rechtstexte in beiden Sprachen in `translations.json`; keine unbekannten Angaben erfinden
- Hosting: Hetzner-Server `hafen` (Falkenstein) mit Caddy. Zugriffslog mit gekürzter IP
  (IPv4 /24, IPv6 /48) höchstens 7 Tage, daraus Besucherstatistik per GoatCounter auf hafen;
  Fehlerlogs im System-Journal höchstens 14 Tage; Kontakt-E-Mail bei netcup.
  Bei Änderungen an Hosting, Logs oder `localStorage` die Datenschutzerklärung prüfen
- `404.html` und `de/404.html` liefert Caddy für unbekannte Pfade aus; `noindex`, nicht in der Sitemap
- Keine automatischen GitHub-API-Abrufe oder Repository-Caches im Besucher-Browser;
  Projektlinks zu GitHub bleiben normale externe Links
- `photos.json`: Galerien in Anzeigereihenfolge; `slug`, Übersetzungsschlüssel und Bildliste
- Originale in `photo-originals/<slug>/`; gitignored, separat sichern, niemals deployen
- Bildbeschreibungen (`altKey`) in beiden Sprachen erforderlich; `captionKey` optional
- Optionales Galerie-Feld `year` speichert das Jahr der Serie
- Maximal ein `teaser: true` pro Galerie wählt Titelbild und Übersichts-Thumbnail;
  dieses Bild steht automatisch zuerst, die übrige Reihenfolge bleibt erhalten.
  Ohne Markierung wird das erste Foto verwendet; mehrere Markierungen brechen den Build ab
- Webvarianten in `img/photos/` sind gitignored und müssen vor Deployment gebaut werden
- EXIF/GPS entfernen, Orientierung korrigieren, kleine Originale nicht hochskalieren
- Responsive Pictures mit intrinsischen Größen; erstes Galeriebild eager, weitere lazy
- Neue Galerien automatisch in Übersicht und Sitemap aufnehmen

## Build, Tests und Deployment

```bash
npm install
npm run build       # Alle lokalisierten HTML-Seiten, Bilder, Sitemap und llms.txt
npm test            # Tests; lesen das gebaute HTML, also vorher bauen
npm run serve       # Statischer Server auf http://localhost:8000
npm run deploy      # Build, Tests und rsync nach hafen:/srv/nibraun.de
```

Deploy ins Webserver-Root: `index.html`, `work/`, `photos/`, `imprint/`, `privacy/`, `de/`,
`css/`, `js/`, `img/`, `robots.txt`,
`sitemap.xml` und `llms.txt`.

Nicht deployen: `src/`, `scripts/`, `drafts/`, `node_modules/`, `photo-originals/` oder
Konfigurationsdateien mit Zugangsdaten. Alle Pfade sind domain-root-relativ.
Weitere Build- und Fotografiehinweise stehen in `README.md`.

## Kontakt & Links

- Website: nibraun.de
- GitHub: github.com/nibra180
- WariKoda: github.com/WariKoda
- Arbeitgeber: Sharpness Solutions GmbH
