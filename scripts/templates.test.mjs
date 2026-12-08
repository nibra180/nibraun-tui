import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { asset, pictureData, renderTemplate, scriptJson } from "./templates.mjs";
import { LEGAL_ROUTES } from "./paths.mjs";

const translations = JSON.parse(readFileSync(new URL("../translations.json", import.meta.url), "utf8"));
const t = (key) => {
  if (!translations.en[key]) throw new Error(`Missing translation: ${key}`);
  return translations.en[key];
};
const context = {
  t, marked: (key) => t(key), lang: "en", activePage: "photos", title: "Photography", heading: "Photography",
  description: "Photo projects", url: "https://example.com/photos/",
  enUrl: "https://example.com/photos/", deUrl: "https://example.com/de/photos/",
  enPath: "/photos/", dePath: "/de/photos/", homePath: "/", workPath: "/work/", photosPath: "/photos/",
  mainId: "photos", skipLabel: "Skip to photos", year: "2026", galleries: [],
};
const image = {
  width: 1200, height: 800,
  variants: Object.fromEntries(["avif", "webp", "jpeg"].map((format) => [format, [
    { width: 480, url: `/img/test-480.${format}` },
    { width: 1200, url: `/img/test-1200.${format}` },
  ]])),
};

test("asset URLs carry a hash of the file, so a changed file gets a new URL", () => {
  const hash = createHash("sha256").update(readFileSync(new URL("../css/site.css", import.meta.url))).digest("hex").slice(0, 10);
  assert.equal(asset("/css/site.css"), `/css/site.css?v=${hash}`);
  // js/tape.js must not import theme.js under a second URL, or the page loads it twice.
  assert.doesNotMatch(readFileSync(new URL("../js/tape.js", import.meta.url), "utf8"), /^import /m);
});

test("Twig inheritance and shared includes produce the page layout", () => {
  const html = renderTemplate("pages/photos.twig", context);
  assert.equal((html.match(/class="site-header"/g) ?? []).length, 1);
  assert.equal((html.match(/class="site-footer"/g) ?? []).length, 1);
  assert.equal((html.match(/function syncThemeToggles/g) ?? []).length, 1);
  assert.equal((html.match(/import \{ onThemeChange, setTheme, theme \} from "\/js\/theme\.js\?v=[0-9a-f]{10}";/g) ?? []).length, 1);
  assert.equal((html.match(/<link rel="stylesheet"/g) ?? []).length, 1, "one stylesheet, no CSS build");
  assert.match(html, /<link rel="stylesheet" href="\/css\/site\.css\?v=[0-9a-f]{10}" \/>/);
  assert.doesNotMatch(html, /updateHeaderControls|is-away-from-top/);
  assert.match(html, /href="\/photos\/" aria-current="page"/);
  assert.match(html, /My photography projects will appear here soon\./);
  assert.doesNotMatch(html, /\{%|\{\{/);
});

test("the lightbox reuses the theme toggle immediately before the close button", () => {
  const html = renderTemplate("partials/lightbox.twig", { t });
  const header = html.match(/<div class="lightbox-header">([\s\S]*?)<\/div>\s*<div class="lightbox-stage">/)[1];
  assert.equal((header.match(/data-theme-toggle/g) ?? []).length, 1);
  assert.ok(header.indexOf("data-theme-toggle") < header.indexOf("lightbox-close"));
});

test("the lightbox visibly explains backdrop dismissal in both languages", () => {
  for (const locale of ["en", "de"]) {
    const html = renderTemplate("partials/lightbox.twig", { t: (key) => translations[locale][key] });
    assert.match(html, /aria-describedby="lightbox-dismiss-hint"/);
    const hint = html.match(/<p class="lightbox-hint" id="lightbox-dismiss-hint">([^<]+)<\/p>/)[1];
    assert.equal(hint, translations[locale]["photos.lightbox.dismissHint"]);
  }
});

test("theme toggles cycle system, light and dark through theme.js and stay synchronized", () => {
  const state = { choice: "system" };
  const choices = [];
  const listeners = [];
  const toggles = Array.from({ length: 2 }, () => ({
    attributes: {},
    dataset: { label: "Color scheme", system: "System", light: "Light", dark: "Dark" },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, listener) { this.click = listener; },
  }));
  const themeScript = new Script(readFileSync(new URL("../src/templates/partials/theme-script.twig", import.meta.url), "utf8"));
  themeScript.runInNewContext({
    document: { documentElement: {}, querySelectorAll: () => toggles },
    // Stands in for js/theme.js, which stores the choice and sets data-theme.
    theme: () => state,
    setTheme: (choice) => {
      choices.push(choice);
      state.choice = choice;
      listeners.forEach((listener) => listener());
    },
    onThemeChange: (listener) => listeners.push(listener),
  });
  assert.deepEqual(choices, [], "initialization does not store a preference");
  assert.ok(toggles.every((toggle) => toggle.attributes["aria-label"] === "Color scheme: System"));
  toggles[1].click();
  toggles[0].click();
  assert.ok(toggles.every((toggle) => toggle.attributes["aria-label"] === "Color scheme: Dark"));
  assert.ok(toggles.every((toggle) => toggle.attributes.title === "Color scheme: Dark"));
  toggles[0].click();
  assert.deepEqual(choices, ["light", "dark", "system"]);
});

test("Twig autoescapes text and attributes without double escaping", () => {
  const malicious = '<script>alert("x")</script> & snow';
  const html = renderTemplate("pages/photos.twig", { ...context, title: malicious, heading: malicious });
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; snow/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /&amp;lt;/);
  const picture = pictureData(image, { sizes: "360px", alt: malicious });
  const output = renderTemplate("components/picture.twig", { picture });
  assert.match(output, /alt="&lt;script&gt;/);
  assert.match(output, /loading="lazy"/);
  assert.doesNotMatch(output, /fetchpriority/);
});

const screenshot = {
  src: "/img/project-1280.webp", srcset: "/img/project-1280.webp 1280w", full: "/img/project.png",
  width: 1200, height: 800, altKey: "work.drift.screenshotAlt", captionKey: "work.drift.diffView",
};
const wallpaper = {
  picture: pictureData(image, { sizes: "92vw", alt: "" }),
  href: "/photos/dolomiti/", titleKey: "photos.dolomiti.title", year: 2024,
};
const project = {
  name: "Project", slug: "project", dialogId: "project-details", featured: true, wallpaper, glow: false,
  screenshot, screenshots: [screenshot],
};
const figure = (values) => renderTemplate("components/project-figure.twig", {
  t, project, screenshot, screenIndex: 0, lead: true, href: screenshot.full,
  opensDialog: true, showName: false, sizes: "74vw", eager: true, ...values,
});

test("a lead screenshot sits on the project's wallpaper and its caption links to the gallery", () => {
  const html = figure();
  assert.match(html, /<a class="stage" href="\/img\/project\.png"[^>]* data-project-dialog="project-details" data-project-screen="0">/);
  assert.match(html, /<span class="wallpaper">\s*<picture>[\s\S]*alt=""[\s\S]*<\/picture>\s*<\/span>/);
  assert.match(html, /<img class="window" src="\/img\/project-1280\.webp"[^>]* sizes="74vw"[^>]* loading="eager" fetchpriority="high"/);
  assert.match(html, /<span>Diff view<\/span>/);
  assert.match(html, /<span>Wallpaper: <a href="\/photos\/dolomiti\/">Dolomiti, 2024<\/a><\/span>/);
});

test("screenshots without a wallpaper, and all further screenshots, sit on a plate", () => {
  const plain = figure({ project: { ...project, wallpaper: null } });
  assert.match(plain, /<a class="plate"/);
  assert.doesNotMatch(plain, /wallpaper|Wallpaper/);
  const further = figure({ lead: false, screenIndex: 2, eager: false });
  assert.match(further, /<a class="plate"[^>]* data-project-screen="2"/);
  assert.match(further, /loading="lazy"/);
  assert.doesNotMatch(further, /wallpaper|fetchpriority/);
  const home = figure({ opensDialog: false, showName: true, href: "/work/#project" });
  assert.match(home, /<a class="stage" href="\/work\/#project">/);
  assert.doesNotMatch(home, /data-project-dialog/);
  assert.match(home, /<span>Project · Diff view<\/span>/);
});

test("missing required variables and translations fail the build", () => {
  const { heading, ...missingHeading } = context;
  assert.throws(() => renderTemplate("pages/photos.twig", missingHeading), /heading/);
  assert.throws(() => renderTemplate("pages/photos.twig", {
    ...context, t: (key) => { throw new Error(`Missing translation: ${key}`); },
  }), /Missing translation/);
});

test("script JSON stays parseable and cannot close its script element", () => {
  const data = [{ text: '</script><script>alert("x")</script>' }];
  const serialized = scriptJson(data);
  assert.doesNotMatch(serialized, /<\/script>/);
  assert.deepEqual(JSON.parse(serialized), data);
  const html = renderTemplate("pages/home.twig", {
    ...context, activePage: "home", homePhotos: serialized,
    homeProject: null, homePhoto: null, projects: [],
  });
  const emitted = html.match(/id="homePhotos">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(emitted), data);
});

test("the Home photo shows one randomly selected gallery lead image with its caption", () => {
  const photos = [{ picture: "<picture>mountain</picture>", caption: "Mountain, 2024" }, { picture: "<picture>forest</picture>", caption: "Forest" }];
  const frame = { innerHTML: "fallback" };
  const caption = { textContent: "Mountain, 2024" };
  const document = {
    querySelector: (selector) => selector === "[data-home-photo]" ? frame : selector === "[data-home-photo-caption]" ? caption : null,
    getElementById: () => ({ textContent: scriptJson(photos) }),
  };
  const math = Object.create(Math);
  math.random = () => 0.999;
  const script = new Script(readFileSync(new URL("../src/templates/partials/home-script.twig", import.meta.url), "utf8"));
  script.runInNewContext({ document, Math: math });
  assert.equal(frame.innerHTML, photos[1].picture);
  assert.equal(caption.textContent, "Forest");
  frame.innerHTML = "placeholder";
  photos.length = 0;
  script.runInNewContext({ document, Math: math });
  assert.equal(frame.innerHTML, "placeholder");
});

test("Home works without JavaScript and without galleries or projects", () => {
  const picture = pictureData(image, { sizes: "92vw", alt: "A mountain" });
  const galleries = [{ titleKey: "photos.dolomiti.title", year: 2024, href: "/photos/dolomiti/", countLabel: "10 photos" }];
  const values = {
    ...context, activePage: "home", homeProject: project, projects: [{ ...project, kind: "Go", year: "2026" }],
    homePhoto: { picture, caption: "Dolomiti, 2024" }, homePhotos: "[]", galleries,
  };
  const html = renderTemplate("pages/home.twig", values);
  assert.match(html, /<a class="photo wide" href="\/photos\/" data-home-photo><noscript>\s*<picture>/);
  assert.match(html, /<span data-home-photo-caption>Dolomiti, 2024<\/span>/);
  assert.match(html, /<a class="stage" href="\/work\/#project">/);
  assert.match(html, /<li><a href="\/work\/#project">Project<\/a><span class="kind">Go<\/span><span class="year">2026<\/span><\/li>/);
  assert.match(html, /<li><a href="\/photos\/dolomiti\/">Dolomiti<\/a><span class="kind">10 photos<\/span><span class="year">2024<\/span><\/li>/);
  const empty = renderTemplate("pages/home.twig", { ...values, homeProject: null, homePhoto: null, projects: [], galleries: [] });
  assert.doesNotMatch(empty, /<picture>|<noscript>|class="stage"|class="photo wide"|class="rows"/);
});

test("all generated inline browser scripts are valid JavaScript", () => {
  const projects = JSON.parse(readFileSync(new URL("../photos.json", import.meta.url), "utf8")).projects;
  for (const prefix of ["", "de/"]) {
    const locale = prefix ? "de" : "en";
    const legalFiles = Object.values(LEGAL_ROUTES).map((routes) => routes[locale].slice(1 + prefix.length) + "index.html");
    const files = ["index.html", "work/index.html", "photos/index.html", ...legalFiles, ...projects.map((project) => `photos/${project.slug}/index.html`)];
    for (const file of files) {
      const html = readFileSync(new URL(`../${prefix}${file}`, import.meta.url), "utf8");
      for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
        if (/type="application\/(?:ld\+)?json"/.test(match[1])) JSON.parse(match[2]);
        // Script cannot parse a module's import declarations; the rest of the module is checked as a script.
        else if (!/src=/.test(match[1])) assert.doesNotThrow(() => new Script(match[2].replace(/^\s*import [^;]+;$/gm, ""), { filename: file }));
      }
    }
  }
});
