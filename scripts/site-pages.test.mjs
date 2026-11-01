import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEGAL_ROUTES } from "./paths.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const projects = JSON.parse(read("photos.json")).projects;
const translations = JSON.parse(read("translations.json"));
const legal = JSON.parse(read("legal.json"));

for (const prefix of ["", "de/"]) {
  test(`${prefix || "en/"}home, work and photos have localized navigation and distinct content`, () => {
    const home = read(`${prefix}index.html`);
    const work = read(`${prefix}work/index.html`);
    const photos = read(`${prefix}photos/index.html`);
    const galleries = projects.map((project) => read(`${prefix}photos/${project.slug}/index.html`));
    for (const gallery of galleries) {
      assert.equal(gallery.split(`class="gallery-back button" href="/${prefix}photos/"`).length - 1, 2);
    }
    for (const html of [home, work, photos, ...galleries]) {
      const footer = html.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)[0];
      for (const routes of Object.values(LEGAL_ROUTES)) {
        assert.ok(footer.includes(`href="${routes[prefix ? 'de' : 'en']}"`));
      }
      const nav = html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0];
      assert.equal((nav.match(/<svg viewBox="0 0 24 24" aria-hidden="true">/g) ?? []).length, 3);
      assert.ok(nav.includes(`class="tone-purple" href="/${prefix}"`));
      assert.ok(nav.includes(`class="tone-blue" href="/${prefix}work/"`));
      assert.ok(nav.includes(`class="tone-green" href="/${prefix}photos/"`));
      for (const path of [`/${prefix}`, `/${prefix}work/`, `/${prefix}photos/`]) {
        assert.ok(nav.includes(`href="${path}"`), `Missing navigation link: ${path}`);
      }
      assert.match(html, /<\/footer>\s*<div class="footer-controls">/);
      const footerControls = html.match(/<div class="footer-controls">[\s\S]*?<\/nav>/)[0];
      const languagePath = html.match(/<div class="top-bar-controls">[\s\S]*?<a href="([^"]+)"/)[1];
      assert.ok(footerControls.includes(`href="${languagePath}"`));
      const themeControls = html.includes('<dialog class="lightbox"') ? 3 : 2;
      assert.equal((html.match(/data-theme-choice="light"/g) ?? []).length, themeControls);
      assert.equal((html.match(/data-theme-choice="dark"/g) ?? []).length, themeControls);
      assert.doesNotMatch(html, /\{\{/);
      assert.doesNotMatch(html, /github-project-meta\.js|api\.github\.com|data-github-repo|id="repoStrings"/);
    }
    assert.doesNotMatch(home, /class="home-hero"|class="home-photo"|home-photo-caption/);
    assert.equal((home.match(/class="home-links"/g) ?? []).length, 1);
    assert.equal((home.match(/class="home-card tone-/g) ?? []).length, 2);
    assert.match(home, /<main class="home-main" id="home">\s*<div class="home-links">/);
    const homePhotos = JSON.parse(home.match(/<script type="application\/json" id="homePhotos">([\s\S]*?)<\/script>/)[1]);
    assert.equal(homePhotos.length, projects.length);
    for (const [index, project] of projects.entries()) {
      const gallery = read(`${prefix}photos/${project.slug}/index.html`);
      const card = photos.match(new RegExp(`<a class="photo-project[^"]*" href="/${prefix}photos/${project.slug}/">([\\s\\S]*?)</a>`))[1];
      const firstImageSource = (html) => html.match(/<img[^>]* src="([^"]+)"/)[1];
      const leadImage = project.images.find((image) => image.teaser) ?? project.images[0];
      const leadAlt = translations[prefix ? "de" : "en"][leadImage.altKey];
      assert.equal(gallery.match(/<img[^>]* alt="([^"]+)"/)[1], leadAlt);
      assert.equal((gallery.match(/<picture>/g) ?? []).length, project.images.length);
      assert.equal(firstImageSource(homePhotos[index].picture), firstImageSource(gallery));
      assert.equal(firstImageSource(card), firstImageSource(gallery));
      assert.match(card, /<h2>[^<]+<\/h2>/);
      assert.doesNotMatch(card, /<p\b/);
    }
    for (const photo of homePhotos) {
      assert.match(photo.picture, /<picture>/);
      assert.match(photo.picture, /alt="[^"]+"/);
      assert.match(photo.picture, /fetchpriority="high"/);
      const sizes = [...photo.picture.matchAll(/ sizes="([^"]+)"/g)].map((match) => match[1]);
      assert.deepEqual(sizes, Array(3).fill("(min-width: 1440px) 620px, (min-width: 1100px) calc((100vw - 160px) / 2 - 20px), (min-width: 640px) 572px, calc(100vw - 68px)"));
    }
    assert.match(home, /<noscript>\s*<picture>/);
    assert.match(home, /data-home-photo/);
    assert.match(home, new RegExp(`class="home-card tone-blue" href="/${prefix}work/"`));
    assert.match(home, new RegExp(`class="home-card tone-green" href="/${prefix}photos/"`));
    assert.doesNotMatch(home, /class="home-art"/);
    assert.doesNotMatch(home, /id="projectList"|github-project-meta\.js/);
    assert.match(home, new RegExp(`href="/${prefix}" aria-current="page"`));
    assert.match(work, /id="projectList"/);
    assert.doesNotMatch(work, /class="photo-teaser"/);
    assert.doesNotMatch(work, /class="row-year"/);
    assert.match(work, /class="preview-panel/);
    assert.match(work, new RegExp(`href="/${prefix}work/" aria-current="page"`));
    assert.match(work, new RegExp(`rel="canonical" href="https://nibraun.de/${prefix}work/"`));
    assert.match(work, prefix === "" ? /href="\/de\/work\/" hreflang="de"/ : /href="\/work\/" hreflang="en"/);
    assert.equal((work.match(/<a[^>]+hreflang=/g) || []).length, 2);
    assert.match(photos, /class="photo-project tone-green"/);
  });
}

test("all localized pages share a desktop utility bar and mobile footer controls", () => {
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
      assert.equal((html.match(/class="top-bar"/g) ?? []).length, 1, file);
      const topBar = html.match(/<div class="top-bar">[\s\S]*?(?=<!-- ==================== HEADER)/)[0];
      const header = html.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
      assert.match(topBar, /class="switch language-switch"/);
      assert.match(topBar, /class="switch theme-switch"/);
      assert.doesNotMatch(header, /language-switch|theme-switch/);
      assert.match(html, /<\/footer>\s*<div class="footer-controls">/);
    }
  }
  const css = read("src/tailwind.css");
  assert.match(css, /\.top-bar\s*\{\s*border-bottom: 1px solid var\(--c-rule\);\s*\}/);
  assert.match(css, /@media \(max-width: 479px\)\s*\{[^@]*?\.top-bar\s*\{ display: none; \}/);
  assert.match(css, /body\s*\{[^}]*min-height: 100svh;/);
  assert.match(css, /\.page\s*\{[^}]*flex: 1;/);
});

test("all back links reuse button styling while remaining navigation links", () => {
  for (const locale of ["en", "de"]) {
    const prefix = locale === "de" ? "de/" : "";
    const files = [
      ...projects.map((project) => `${prefix}photos/${project.slug}/index.html`),
      ...Object.values(LEGAL_ROUTES).map((routes) => routes[locale].slice(1) + "index.html"),
      `${prefix}404.html`,
    ];
    for (const file of files) {
      const backLinks = [...read(file).matchAll(/<a class="([^"]*\bgallery-back\b[^"]*)"([^>]*)>/g)];
      assert.ok(backLinks.length > 0, `Missing back link in ${file}`);
      for (const [, classes, attributes] of backLinks) {
        assert.ok(classes.split(/\s+/).includes("button"), `Missing button styling in ${file}`);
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
      assert.equal((html.match(/<a[^>]+hreflang=/g) || []).length, 2);
      assert.match(html, /<\/footer>\s*<div class="footer-controls">/);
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
