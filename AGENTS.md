# Agent Guidelines – nibraun.de

## Projektübersicht

Persönliche Website für Niklas Braun: Softwareentwicklung und Fotografie.
Navigation auf allen Seiten: **Home – Work – Photos** (Deutsch: Arbeit, Fotos).
Standard Englisch; deutsche Seiten liegen unter `/de/`.

| Seite | EN / DE | Inhalt |
|---|---|---|
| Home | `/` / `/de/` | Work/Photos-Vorschaukarten; Fotos-Kachel mit zufälligem Galerie-Titelbild |
| Work | `/work/` / `/de/work/` | Projektkarten, Erfahrung, Stack und Kontakt; kein Fotoabschnitt |
| Photos | `/photos/` / `/de/photos/` | Galerieübersicht mit Karten |
| Galerie | `/photos/<slug>/` / `/de/photos/<slug>/` | Responsive Fotosequenz, optionale Bildunterschriften |
| Impressum | `/imprint/` / `/de/impressum/` | Betreiber und Kontakt |
| Datenschutz | `/privacy/` / `/de/datenschutz/` | Hosting, Browser-Speicher, E-Mail, Rechte |

## Tech Stack

- Statischer Build mit Node.js; kein PHP oder Twig auf dem Webserver nötig
- **Twig.js** (`twig`) als Build-Dependency; Templates in `src/templates/`
- Fuge als Design-System: Kopien in `css/fuge/`, eigene Stile in `css/site.css`; kein CSS-Build
- Inter, selbst gehostet in `css/fuge/fonts/`
- Vanilla JS im Browser, keine Browser-Runtime-Dependencies; `css/fuge/theme.js` wechselt das Farbschema
- `sharp` erzeugt optimierte AVIF-, WebP- und JPEG-Bilder beim Build

## Templates und Build

- `src/templates/layout.twig`: gemeinsamer Seitenrahmen mit Blocks für Inhalt und Scripts
- `pages/{home,work,photos,gallery,legal}.twig`: Seiten via `{% extends %}`
- `partials/`: gemeinsamer Header, Footer, Theme-Steuerung und Browser-Scripts
- `components/`: Picture, Projektcover, Projektkarte, Projektdialog und Fotokarte
- `icons/`: Lucide-Icons als unveränderte Kopien aus `~/Private/dev/fuge/icons/`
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

Die Oberfläche folgt Fuge. Regeln: `fuge/DESIGN.md`. Eingaben: `fuge.json`, danach `node fuge/fuge.mjs tokens`. Die Dateien unter `css/fuge/` sind Kopien und bleiben unverändert; eigene Stile stehen in `css/site.css`. Vor dem Abschluss einer Änderung an der Oberfläche: `node fuge/fuge.mjs check` und ein Screenshot in hell und dunkel.

- Profil App, Akzent-Farbton 290, keine Reihenfarben. Das Favicon ist ein Logo und behält seine eigenen Farben.
- Die Prüfung liest das erzeugte HTML, nicht die Twig-Dateien: erst `npm run build`, dann `npm test`.
- `partials/theme-init.twig` ist die Ausgabe von `node fuge/fuge.mjs head`. Nach einer Änderung an Akzent oder
  Grundton in `fuge.json` neu erzeugen; ein Test vergleicht beides.
- Kopfleiste auf allen Seiten, oben fixiert (sticky): Navigation als `.segments.full-phone` links,
  Sprachumschalter EN/DE und Schema-Knopf rechts, Trennlinie darunter. Unter 420 px entfallen die Icons
  der Navigation, damit die Leiste einzeilig bleibt.
- Work: Projekte als Karten in `.grid.two`. Ein Projekt mit Screenshot nimmt die ganze Zeile; der Screenshot
  öffnet die Detailansicht (`dialog.modal`). Projekte ohne Screenshot haben kein Titelbild.
- Home: Work- und Fotos-Karte, ab 721 px nebeneinander; kein Hero-Foto und kein sichtbarer Intro-Text.
  Die Fotos-Karte zeigt zufällig eines der Galerie-Titelbilder und verlinkt zur Fotoübersicht.
  Ohne JavaScript erscheint das Titelbild der ersten Galerie. Keine Einblendanimationen.
- Fotoübersicht: Karten in `.grid`, je nach Breite drei, zwei oder eine pro Zeile.
- Galerie: Bis 720 px laufen die Fotos bis an die Bildschirmränder; die Rasteransicht gibt es ab 721 px.
- Der eine Umbruchpunkt liegt bei 720 px. Die `sizes`-Angaben in `scripts/` rechnen mit der 1280 px breiten
  Spalte und den Abständen aus `app.css`; bei einer Änderung am Layout mit anpassen.
- Gemeinsames Markup per Partial wiederverwenden.

## Konventionen

- Eigene Styles nur in `css/site.css`, Farben und Maße nur als Variablen aus `css/fuge/tokens.css`; keine Inline-Styles
- Kein zusätzliches `*`-Reset: `css/fuge/base.css` übernimmt das
- Sections mit `<!-- ==================== NAME ==================== -->` markieren
- Semantisches HTML, sichtbarer Fokus, passende `aria-current`-Zustände und Touch-Ziele
- `prefers-reduced-motion` respektieren; keine Endlosschleifen oder unnötigen Animationen
- Browserlogik in den Script-Partials, eingebunden im gemeinsamen Modul-Script am Ende von `layout.twig`;
  Theme-Initialisierung vor dem ersten Paint ist die Ausnahme
- Website-Texte ausschließlich in `translations.json`, jeweils Deutsch und Englisch
- Code-Kommentare und Commit-Messages auf Englisch; keine Emojis in Dokumentationen
- Kleine, gezielte Änderungen; bestehende Templates und Komponenten wiederverwenden

## Daten und Fotografie

- `projects.json`: Softwareprojekte; `stack.json`: Stack-Gruppen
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
- Maximal ein `teaser: true` pro Galerie wählt Titelbild, Übersichts-Thumbnail und Home-Kandidat;
  dieses Bild steht automatisch zuerst, die übrige Reihenfolge bleibt erhalten.
  Ohne Markierung wird das erste Foto verwendet; mehrere Markierungen brechen den Build ab
- Webvarianten in `img/photos/` sind gitignored und müssen vor Deployment gebaut werden
- EXIF/GPS entfernen, Orientierung korrigieren, kleine Originale nicht hochskalieren
- Responsive Pictures mit intrinsischen Größen; erstes Galeriebild eager, weitere lazy
- Neue Galerien automatisch in Übersicht, Sitemap und Home-Fotokachel-Auswahl aufnehmen

## Build, Tests und Deployment

```bash
npm install
npm run build       # Alle lokalisierten HTML-Seiten, Bilder, Sitemap und llms.txt
npm run tokens      # css/fuge/tokens.css nach einer Änderung an fuge.json
npm test            # Tests und Fuge-Prüfung; liest das gebaute HTML
npm run serve       # Statischer Server auf http://localhost:8000
npm run deploy      # Build, Tests und rsync nach hafen:/srv/nibraun.de
```

Deploy ins Webserver-Root: `index.html`, `work/`, `photos/`, `imprint/`, `privacy/`, `de/`,
`css/`, `img/`, `robots.txt`,
`sitemap.xml` und `llms.txt`.

Nicht deployen: `src/`, `scripts/`, `fuge/`, `fuge.json`, `node_modules/`, `photo-originals/` oder
Konfigurationsdateien mit Zugangsdaten. Alle Pfade sind domain-root-relativ.
Weitere Build- und Fotografiehinweise stehen in `README.md`.

## Kontakt & Links

- Website: nibraun.de
- GitHub: github.com/nibra180
- WariKoda: github.com/WariKoda
- Arbeitgeber: Sharpness Solutions GmbH
