import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEGAL_ROUTES } from "./paths.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const projects = JSON.parse(read("photos.json")).projects;
const translations = JSON.parse(read("translations.json"));
const legal = JSON.parse(read("legal.json"));
const workProjects = JSON.parse(read("projects.json"));
const sectionOf = (html, project) => html.match(new RegExp(`<section class="wrap section" id="${slug(project.name)}"[\\s\\S]*?</section>`))[0];
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const firstImageSource = (html) => html.match(/<img[^>]* src="([^"]+)"/)[1];

for (const prefix of ["", "de/"]) {
  test(`${prefix || "en/"}home, work and photos have localized navigation and distinct content`, () => {
    const home = read(`${prefix}index.html`);
    const work = read(`${prefix}work/index.html`);
    const photos = read(`${prefix}photos/index.html`);
    const galleries = projects.map((project) => read(`${prefix}photos/${project.slug}/index.html`));
    const locale = prefix ? "de" : "en";
    const strings = translations[locale];
    const count = (number) => strings[`photos.count.${number === 1 ? "one" : "other"}`].replace("{count}", number);
    for (const gallery of galleries) {
      assert.equal(gallery.split(`<a class="back" href="/${prefix}photos/">`).length - 1, 2);
    }
    for (const html of [home, work, photos, ...galleries]) {
      const footer = html.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)[0];
      for (const routes of Object.values(LEGAL_ROUTES)) {
        assert.ok(footer.includes(`href="${routes[locale]}"`));
      }
      const nav = html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0];
      for (const path of [`/${prefix}`, `/${prefix}work/`, `/${prefix}photos/`]) {
        assert.ok(nav.includes(`href="${path}"`), `Missing navigation link: ${path}`);
      }
      const themeControls = html.includes('<dialog class="lightbox"') ? 2 : 1;
      assert.equal((html.match(/<button[^>]* data-theme-toggle /g) ?? []).length, themeControls);
      assert.doesNotMatch(html, /\{\{/);
      assert.doesNotMatch(html, /github-project-meta\.js|api\.github\.com|data-github-repo|id="repoStrings"/);
    }

    // Home: statement, then one column each linking to Work and Photos.
    // Both statements highlight two phrases from [[…]] in translations.json; no brackets reach the page.
    assert.match(home, /<main id="home">[\s\S]*?<h1 class="statement"><span class="sr-only">Niklas Braun\. <\/span>[\s\S]+?<\/h1>/);
    for (const page of [home, work]) {
      const statement = page.match(/<h1 class="statement">([\s\S]*?)<\/h1>/)[1];
      assert.equal((statement.match(/<span class="marker">[^<]+<\/span>/g) ?? []).length, 2);
      assert.doesNotMatch(page, /\[\[|\]\]/);
    }
    // Photos: the same contour lines as Home behind a one-line eyebrow and a statement with one marker.
    const photosIntro = photos.match(/<section class="wrap intro has-topo">([\s\S]*?)<\/section>/)[1];
    assert.match(photosIntro, /<div class="intro-topo" aria-hidden="true">/);
    assert.ok(photosIntro.includes(`<p class="eyebrow">${strings["photos.eyebrow"].replace("&", "&amp;")}</p>`));
    assert.equal((photosIntro.match(/<h1 class="statement">[^<]*<span class="marker">[^<]+<\/span>[^<]*<\/h1>/g) ?? []).length, 1);
    assert.doesNotMatch(photos, /\[\[|\]\]/);
    const paths = home.match(/<ul class="wrap paths">([\s\S]*?)<\/ul>/)[1];
    assert.deepEqual([...paths.matchAll(/<a href="([^"]+)"><h2>([^<]+)<svg[\s\S]*?<\/h2><p>([^<]+)<\/p><\/a>/g)].map((match) => match.slice(1)), [
      [`/${prefix}work/`, strings["nav.work"], strings["home.work"].replace("&", "&amp;")],
      [`/${prefix}photos/`, strings["nav.photos"], strings["home.photos"]],
    ]);
    assert.doesNotMatch(home, /<picture>|class="stage"|class="rows"/);
    for (const project of workProjects) {
      assert.ok(work.includes(`<section class="wrap section" id="${slug(project.name)}"`), project.name);
    }
    for (const project of projects) {
      const gallery = read(`${prefix}photos/${project.slug}/index.html`);
      const card = photos.match(new RegExp(`<article class="gallery" id="${project.slug}">([\\s\\S]*?)</article>`))[1];
      const leadImage = project.images.find((image) => image.teaser) ?? project.images[0];
      const title = strings[project.titleKey];
      const label = count(project.images.length);
      assert.equal(gallery.match(/<img[^>]* alt="([^"]+)"/)[1], strings[leadImage.altKey]);
      assert.equal((gallery.match(/<picture>/g) ?? []).length, project.images.length);
      assert.ok(gallery.includes(`${label}</span>`), `Missing photo count in ${project.slug}`);
      assert.equal(firstImageSource(card), firstImageSource(gallery));
      assert.ok(card.includes(`href="/${prefix}photos/${project.slug}/"`));
      assert.match(card, new RegExp(`>${title}<svg[^>]*aria-hidden="true"[\\s\\S]*?</svg>\\s*</h2>`));
      assert.ok(card.includes(`<span class="count">${label}</span>`));
      assert.equal(card.includes(`<span class="year">${project.year}</span>`), Boolean(project.year));
    }
    assert.doesNotMatch(home, /<dialog|github-project-meta\.js/);
    assert.match(home, new RegExp(`href="/${prefix}" aria-current="page"`));

    // Work: the wallpaper comes from projects.json and its caption links to that gallery.
    for (const project of workProjects.filter((item) => item.wallpaper)) {
      const section = sectionOf(work, project);
      const gallery = projects.find((item) => item.slug === project.wallpaper.gallery);
      const galleryHtml = read(`${prefix}photos/${gallery.slug}/index.html`);
      const photoIndex = [gallery.images.find((image) => image.teaser) ?? gallery.images[0], ...gallery.images.filter((image) => !image.teaser)]
        .findIndex((image) => image.file === project.wallpaper.file);
      const expected = [...galleryHtml.matchAll(/<picture>[\s\S]*?<img[^>]* src="([^"]+)"/g)][photoIndex][1];
      const stage = section.match(/<a class="stage"[\s\S]*?<\/a>/)[0];
      assert.equal((section.match(/class="stage"/g) ?? []).length, 1, "one wallpaper per project");
      assert.equal(stage.match(/<span class="wallpaper">[\s\S]*?<img[^>]* src="([^"]+)"/)[1], expected);
      assert.match(stage, /<img class="window" src="\/img\/projects\/[a-z0-9-]+-\d+\.webp"/);
      assert.ok(section.includes(`${strings["work.wallpaper"]}: <a href="/${prefix}photos/${gallery.slug}/">${strings[gallery.titleKey]}`));
    }
    // Color fields stand in for a project without screenshots and carry no image.
    for (const project of workProjects.filter((item) => item.glow)) {
      const section = sectionOf(work, project);
      assert.equal(project.screenshots, undefined, `${project.name}: color fields replace screenshots`);
      assert.equal((section.match(/class="photo wide glow-field" aria-hidden="true"/g) ?? []).length, 1);
      assert.doesNotMatch(section, /<img/);
    }
    for (const project of workProjects) {
      const section = sectionOf(work, project);
      const shots = project.screenshots ?? [];
      // Every screenshot links to its full-size image in a new tab.
      for (const shot of shots) {
        assert.ok(section.includes(`href="/img/projects/${shot.file}" target="_blank" rel="noopener noreferrer"`), shot.file);
      }
    }
    assert.doesNotMatch(work, /src="\/src\/images/, "screenshots come from the image pipeline");
    assert.doesNotMatch(work, /<dialog|data-project-dialog/);
    assert.match(work, new RegExp(`href="/${prefix}work/" aria-current="page"`));
    assert.match(work, new RegExp(`rel="canonical" href="https://nibraun.de/${prefix}work/"`));
    assert.match(work, prefix === "" ? /href="\/de\/work\/" hreflang="de"/ : /href="\/work\/" hreflang="en"/);
    assert.equal((work.match(/<a[^>]+hreflang=/g) || []).length, 1);
    assert.match(work, /<meta name="description" content="[^"]* \d+\+ /);
    assert.doesNotMatch(work, /\{years\}/);
    for (const html of [home, work]) {
      assert.match(html, /<meta property="og:image" content="https:\/\/nibraun\.de\/img\/og-image\.png" \/>/);
    }
    for (const html of [photos, ...galleries]) {
      const image = html.match(/<meta property="og:image" content="https:\/\/nibraun\.de(\/img\/photos\/[0-9a-f]+-\d+\.jpg)" \/>/);
      assert.ok(image, "Missing photo preview image");
      assert.match(html, /<meta property="og:image:height" content="\d+" \/>/);
      assert.match(html, new RegExp(`<meta name="twitter:image" content="https://nibraun\\.de${image[1]}" />`));
    }
  });
}

test("all localized pages share one sticky header with navigation and controls", () => {
  for (const locale of ["en", "de"]) {
    const prefix = locale === "de" ? "de/" : "";
    const files = [
      `${prefix}index.html`,
      `${prefix}work/index.html`,
      `${prefix}photos/index.html`,
      ...projects.map((project) => `${prefix}photos/${project.slug}/index.html`),
      ...Object.values(LEGAL_ROUTES).map((routes) => routes[locale].slice(1) + "index.html"),
      `${prefix}404.html`,
    ];
    for (const file of files) {
      const html = read(file);
      const header = html.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
      assert.match(header, new RegExp(`<a class="site-name" href="/${prefix}">Niklas Braun</a>`), file);
      assert.equal((header.match(/<nav class="site-nav"/g) ?? []).length, 1, file);
      // One link to the other language instead of a list of both.
      const other = locale === "de" ? "en" : "de";
      assert.equal((header.match(/class="language-switch"/g) ?? []).length, 1, file);
      assert.match(header, new RegExp(`<a class="language-switch" href="[^"]+" hreflang="${other}" lang="${other}" aria-label="${other === "de" ? "Deutsch" : "English"}">${other.toUpperCase()}</a>`), file);
      assert.equal((header.match(/class="icon-btn theme-toggle"/g) ?? []).length, 1, file);
      assert.match(html, /<\/header>\s*(?:<!--[^>]*-->\s*)?<main /, file);
      // The back-to-top link points at the body, so focus starts over at the skip link.
      assert.match(html, /<body id="top">/, file);
      assert.equal((html.match(/<a class="icon-btn to-top" href="#top" aria-label="[^"]+"/g) ?? []).length, 1, file);
      assert.equal((html.match(/<main /g) ?? []).length, 1, file);
      assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, file);
      assert.match(html, new RegExp(`<a class="skip" href="#${html.match(/<main [^>]*id="([^"]+)"/)[1]}">`), file);
      assert.doesNotMatch(html, /fuge|class="(?:[^"]* )?(?:card|btn|segments)(?: [^"]*)?"/i, `${file} still uses Fuge`);
    }
  }
  const css = read("css/site.css");
  assert.match(css, /\.site-header\s*\{[^}]*position: sticky;[^}]*border-bottom: 1px solid var\(--line\);[^}]*\}/);
  assert.match(css, /body\s*\{[^}]*min-height: 100svh;/);
  assert.match(css, /\nmain\s*\{[^}]*flex: 1;/);
});

test("gallery and not-found pages link back as plain navigation links", () => {
  for (const locale of ["en", "de"]) {
    const prefix = locale === "de" ? "de/" : "";
    const files = [...projects.map((project) => `${prefix}photos/${project.slug}/index.html`), `${prefix}404.html`];
    for (const file of files) {
      const backLinks = [...read(file).matchAll(/<a class="back"([^>]*)>/g)];
      assert.ok(backLinks.length > 0, `Missing back link in ${file}`);
      for (const [, attributes] of backLinks) {
        assert.match(attributes, /href="\/[^"]*"/);
        assert.doesNotMatch(attributes, /role="button"/);
      }
    }
  }
});

for (const locale of ["en", "de"]) {
  test(`${locale}legal pages contain confirmed operator and hosting information`, () => {
    for (const [page, routes] of Object.entries(LEGAL_ROUTES)) {
      const html = read(routes[locale].slice(1) + "index.html");
      assert.ok(html.includes(legal.operator.name));
      assert.ok(html.includes(legal.operator.street));
      assert.ok(html.includes(`${legal.operator.postalCode} ${legal.operator.city}`));
      assert.ok(html.includes(`href="mailto:${legal.operator.email}"`));
      assert.ok(html.includes(`rel="canonical" href="https://nibraun.de${routes[locale]}"`));
      const targetLocale = locale === "en" ? "de" : "en";
      assert.ok(html.includes(`href="${routes[targetLocale]}" hreflang="${targetLocale}"`));
      assert.equal((html.match(/<a[^>]+hreflang=/g) || []).length, 1);
      assert.doesNotMatch(html, /\{\{|\{%|api\.github\.com|github-project-meta\.js/);
      if (page === "privacy") {
        assert.ok(html.includes(legal.hosting.name));
        assert.ok(html.includes(legal.hosting.street));
        assert.ok(html.includes(legal.hosting.privacyUrl));
        assert.ok(html.includes('localStorage'));
        assert.ok(html.includes('galleryView'));
        assert.match(html, locale === "de" ? /nach 14 Tagen/ : /within 14 days/);
        assert.match(html, locale === "de" ? /nach 7 Tagen/ : /within 7 days/);
        assert.ok(html.includes("GoatCounter"));
        assert.doesNotMatch(html, /netcup GmbH|log-policy/);
        assert.ok(html.includes("https://www.lfd.niedersachsen.de/"));
      }
    }
  });
}

test("sitemap includes legal pages and their language alternates", () => {
  const sitemap = read("sitemap.xml");
  for (const routes of Object.values(LEGAL_ROUTES)) {
    for (const [locale, path] of Object.entries(routes)) {
      assert.ok(sitemap.includes(`<loc>https://nibraun.de${path}</loc>`));
      assert.ok(sitemap.includes(`hreflang="${locale}" href="https://nibraun.de${path}"`));
    }
  }
});

test("sitemap includes both work pages", () => {
  const sitemap = read("sitemap.xml");
  assert.match(sitemap, /<loc>https:\/\/nibraun.de\/work\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/nibraun.de\/de\/work\/<\/loc>/);
});

for (const [locale, file] of [["en", "404.html"], ["de", "de/404.html"]]) {
  test(`${locale} not-found page is localized and kept out of the index`, () => {
    const html = read(file);
    assert.ok(html.includes(`<html lang="${locale}">`));
    assert.ok(html.includes(translations[locale]["notFound.title"]));
    assert.ok(html.includes(`href="${locale === "de" ? "/de/" : "/"}"`));
    assert.match(html, /<meta name="robots" content="noindex" \/>/);
    assert.doesNotMatch(html, /rel="canonical"|rel="alternate" hreflang/);
    assert.doesNotMatch(read("sitemap.xml"), /404/);
  });
}
