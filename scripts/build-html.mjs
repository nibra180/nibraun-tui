// Builds static localized pages from Twig, plus sitemap.xml and llms.txt.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPhotos, photoCountLabel, WIDE_SIZES } from "./build-photos.mjs";
import { buildProjectImages } from "./build-project-images.mjs";
import { pictureData, renderTemplate, scriptJson } from "./templates.mjs";
import { LEGAL_ROUTES } from "./paths.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const write = (file, content) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), content);
  console.log(`wrote ${file}`);
};

const SITE = "https://nibraun.de";
const LOCALES = {
  en: { path: "/", file: "index.html", ogLocale: "en_US" },
  de: { path: "/de/", file: "de/index.html", ogLocale: "de_DE" },
};
const PERSON_ID = `${SITE}/#person`;
const translations = JSON.parse(read("translations.json"));
const projects = JSON.parse(read("projects.json"));
const projectImages = await buildProjectImages(root, projects);
const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Project data without locale-dependent parts; projectsFor() adds the wallpaper per locale.
const displayProjects = projects.map((project) => {
  const screenshots = (project.screenshots ?? (project.screenshot ? [project.screenshot] : []))
    .map(({ file }) => projectImages.get(file));
  const slug = slugify(project.name);
  return {
    repo: null, website: null, year: null, featured: false, wallpaper: null, glow: false, ...project,
    slug, dialogId: `${slug}-details`,
    links: project.repo ? [
      { href: `${project.href}#readme`, labelKey: "work.readme" },
      { href: `${project.href}/releases`, labelKey: "work.releases" },
    ] : [],
    screenshot: screenshots[0] ?? null,
    screenshots,
  };
});
if (new Set(displayProjects.map((project) => project.slug)).size !== displayProjects.length) {
  throw new Error("projects.json: project names must produce unique slugs");
}
const stack = JSON.parse(read("stack.json"));
const legal = JSON.parse(read("legal.json"));
const year = String(new Date().getFullYear());
// Start of the apprenticeship; the meta descriptions count full years of experience from here.
const CAREER_START = new Date("2018-08-01T00:00:00Z");
const experienceYears = (now = new Date()) => {
  const years = now.getUTCFullYear() - CAREER_START.getUTCFullYear();
  const beforeAnniversary = now.getUTCMonth() < CAREER_START.getUTCMonth()
    || (now.getUTCMonth() === CAREER_START.getUTCMonth() && now.getUTCDate() < CAREER_START.getUTCDate());
  return beforeAnniversary ? years - 1 : years;
};

// A project's optional "wallpaper" names one gallery photo; its screenshot window sits on that photo.
// A project without screenshots can set "glow": true for the soft color fields of the Work intro.
function projectsFor(locale, galleries) {
  return displayProjects.map((project) => {
    if (!project.wallpaper) return project;
    const gallery = galleries.find((item) => item.slug === project.wallpaper.gallery);
    const image = gallery?.images.find((item) => item.file === project.wallpaper.file);
    if (!image) throw new Error(`Unknown wallpaper for ${project.name}: ${JSON.stringify(project.wallpaper)}`);
    return {
      ...project,
      wallpaper: {
        // Decorative: the caption names the photo, and the gallery describes it.
        picture: pictureData(image, { sizes: WIDE_SIZES, alt: "", eager: project.featured }),
        href: `${LOCALES[locale].path}photos/${gallery.slug}/`,
        titleKey: gallery.titleKey, year: gallery.year ?? null,
      },
    };
  });
}

function translator(locale) {
  return (key, replacements = {}) => {
    const value = translations[locale]?.[key];
    if (typeof value !== "string" || value === "") {
      throw new Error(`Missing translation "${key}" for locale "${locale}"`);
    }
    // [[…]] marks a highlighted phrase; plain text drops the brackets, marked() renders them.
    return value.replace(/\[\[|\]\]/g, "").replace(/\{(\w+)\}/g, (_, name) => {
      if (!Object.hasOwn(replacements, name)) throw new Error(`Missing replacement "${name}" for "${key}"`);
      return String(replacements[name]);
    });
  };
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// HTML for a translation with highlighted phrases: escaped text, [[…]] as a marker span.
function markedTranslator(locale) {
  return (key) => {
    const value = translations[locale]?.[key];
    if (typeof value !== "string" || value === "") throw new Error(`Missing translation "${key}" for locale "${locale}"`);
    return escapeHtml(value).replace(/\[\[(.+?)\]\]/g, '<span class="marker">$1</span>');
  };
}

const itemName = (item) => typeof item === "string" ? item : item.name;
const itemLabel = (item, t) => typeof item === "string" ? item : `${item.name} (${t(item.noteKey)})`;

function jsonLd(locale, t, page) {
  const url = SITE + LOCALES[locale].path + (page === "work" ? "work/" : "");
  const works = projects.map((project, index) => ({
    "@type": "ListItem",
    position: index + 1,
    item: {
      ...(project.repo ? {
        "@type": "SoftwareSourceCode",
        codeRepository: project.href,
        ...(project.language ? { programmingLanguage: project.language } : {}),
      } : { "@type": "SoftwareApplication" }),
      name: project.name,
      description: t(project.descriptionKey),
      url: project.website ?? project.href,
      ...(project.year ? { dateCreated: project.year } : {}),
      author: { "@id": PERSON_ID },
    },
  }));
  return scriptJson({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage", "@id": `${url}#page`, url,
        name: t(page === "home" ? "home.title" : "meta.title"),
        description: page === "home" ? t("home.teaser") : t("meta.description", { years: experienceYears() }),
        inLanguage: locale, mainEntity: { "@id": PERSON_ID },
      },
      {
        "@type": "Person", "@id": PERSON_ID, name: "Niklas Braun", url: `${SITE}/`,
        jobTitle: t("path.role1"), description: t("intro.lead"),
        worksFor: { "@type": "Organization", name: "Sharpness Solutions GmbH", url: "https://sharpness.de" },
        memberOf: { "@type": "Organization", name: "WariKoda", url: "https://github.com/WariKoda" },
        address: { "@type": "PostalAddress", addressLocality: "Oldenburg", addressRegion: "Niedersachsen", addressCountry: "DE" },
        knowsAbout: stack.flatMap((group) => group.items.map(itemName)),
        sameAs: ["https://github.com/nibra180", "https://www.instagram.com/nibraun_/"],
      },
      ...(page === "work" ? [{
        "@type": "ItemList", "@id": `${url}#projects`, name: t("work.title"), itemListElement: works,
      }] : []),
    ],
  });
}

// The Photos teaser on Home always shows a Dolomiti photo. Only landscape photos fit its wide
// frame, and a photo that already serves as a project wallpaper would appear twice on the page.
const HOME_GALLERY = "dolomiti";

function homePhotoPool(galleries) {
  const gallery = galleries.find((item) => item.slug === HOME_GALLERY);
  if (!gallery) throw new Error(`Unknown home gallery: ${HOME_GALLERY}`);
  const wallpapers = new Set(displayProjects.flatMap((project) => project.wallpaper ? [project.wallpaper.file] : []));
  const images = gallery.images.filter((image) => image.width > image.height && !wallpapers.has(image.file));
  if (!images.length) throw new Error(`No landscape photo in ${HOME_GALLERY} for the home page`);
  return images.map((image) => ({ gallery, image }));
}

function renderPage(locale, page, galleries) {
  const t = translator(locale);
  const other = locale === "en" ? "de" : "en";
  const suffix = page === "work" ? "work/" : "";
  const galleryCaption = (gallery) => t(gallery.titleKey) + (gallery.year ? `, ${gallery.year}` : "");
  const homePhotos = page === "home" ? homePhotoPool(galleries).map(({ gallery, image }) => (
    { picture: pictureData(image, { sizes: WIDE_SIZES, alt: t(image.altKey) }), caption: galleryCaption(gallery) }
  )) : [];
  const localProjects = projectsFor(locale, galleries);
  const values = {
    t, marked: markedTranslator(locale), lang: locale, activePage: page,
    title: t(page === "home" ? "home.title" : "meta.title"),
    description: page === "home" ? t("home.teaser") : t("meta.description", { years: experienceYears() }),
    ogType: page === "work" ? "profile" : "website",
    ogTitle: t(page === "work" ? "meta.ogTitle" : "home.title"),
    ogDescription: page === "work" ? t("meta.ogDescription", { years: experienceYears() }) : t("home.teaser"),
    ogImage: { url: `${SITE}/img/og-image.png`, width: 1200, height: 630, alt: t("meta.ogImageAlt") },
    url: SITE + LOCALES[locale].path + suffix,
    enUrl: SITE + LOCALES.en.path + suffix,
    deUrl: SITE + LOCALES.de.path + suffix,
    enPath: LOCALES.en.path + suffix,
    dePath: LOCALES.de.path + suffix,
    homePath: LOCALES[locale].path,
    workPath: LOCALES[locale].path + "work/",
    photosPath: LOCALES[locale].path + "photos/",
    ogLocale: LOCALES[locale].ogLocale,
    ogLocaleAlternate: LOCALES[other].ogLocale,
    mainId: page === "home" ? "home" : "work",
    skipLabel: t(page === "home" ? "home.skip" : "nav.skip"),
    // Old ?lang=de links must preserve the current section.
    legacyPath: locale === "en" ? scriptJson(`/de/${suffix}`) : null,
    jsonLd: jsonLd(locale, t, page),
    homeProject: localProjects[0] ?? null,
    homePhoto: homePhotos[0] ?? null,
    homePhotos: scriptJson(homePhotos.map(({ picture, caption }) => ({
      picture: renderTemplate("components/picture.twig", { picture }), caption,
    }))),
    galleries: galleries.map((gallery) => ({
      titleKey: gallery.titleKey, year: gallery.year ?? null,
      href: `${LOCALES[locale].path}photos/${gallery.slug}/`,
      countLabel: photoCountLabel(t, locale, gallery.images.length),
    })),
    projects: localProjects,
    // Non-breaking spaces keep each technology name together without raw HTML.
    stack: stack.map((group) => ({ ...group, labels: group.items.map((item) => itemLabel(item, t).replaceAll(" ", "\u00a0")) })),
    footerWarikoda: page === "work", year,
  };
  write(page === "work" ? `${LOCALES[locale].path.slice(1)}work/index.html` : LOCALES[locale].file,
    renderTemplate(`pages/${page}.twig`, values));
}

function renderLegalPage(locale, page) {
  const t = translator(locale);
  const routes = LEGAL_ROUTES[page];
  const sections = page === "privacy" ? [
    { key: "overview", paragraphs: ["text"] },
    { key: "hosting", paragraphs: ["intro", "logs", "purpose", "retention"], hosting: true },
    { key: "statistics", paragraphs: ["data", "sessions", "purpose"] },
    { key: "theme", paragraphs: ["storage", "purpose", "retention"] },
    { key: "contact", paragraphs: ["data", "basis", "retention"] },
    { key: "links", paragraphs: ["local", "external"] },
    { key: "rights", paragraphs: ["general", "objection", "complaint"], authority: true },
    { key: "provision", paragraphs: ["text"] },
  ].map((section) => ({
    heading: t(`privacy.${section.key}.heading`),
    hosting: section.hosting ?? false,
    authority: section.authority ?? false,
    paragraphs: section.paragraphs.map((key) => t(`privacy.${section.key}.${key}`, {
      days: legal.hosting.errorLogRetentionDays,
      accessDays: legal.hosting.accessLogRetentionDays,
    })),
  })) : [];
  const values = {
    t, legal, sections, lang: locale, activePage: page, year,
    heading: t(`${page}.title`), title: `${t(`${page}.title`)} — ${legal.operator.name}`,
    description: t(`${page}.description`),
    url: SITE + routes[locale], enUrl: SITE + routes.en, deUrl: SITE + routes.de,
    enPath: routes.en, dePath: routes.de,
    homePath: LOCALES[locale].path, workPath: LOCALES[locale].path + "work/",
    photosPath: LOCALES[locale].path + "photos/",
    mainId: "legal", skipLabel: t("home.skip"),
    updatedAt: new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(legal.updatedAt)),
    authorityUrl: "https://www.lfd.niedersachsen.de/",
  };
  write(routes[locale].slice(1) + "index.html", renderTemplate("pages/legal.twig", values));
}

// Served by the web server for unknown paths, so it stays out of the index and the sitemap.
function renderNotFoundPage(locale) {
  const t = translator(locale);
  const base = LOCALES[locale].path;
  const values = {
    t, lang: locale, activePage: "not-found", year, indexable: false,
    heading: t("notFound.title"), title: `${t("notFound.title")} — Niklas Braun`,
    description: t("notFound.description"),
    url: `${SITE}${base}404.html`, enUrl: SITE + LOCALES.en.path, deUrl: SITE + LOCALES.de.path,
    enPath: LOCALES.en.path, dePath: LOCALES.de.path,
    homePath: base, workPath: base + "work/", photosPath: base + "photos/",
    mainId: "not-found", skipLabel: t("home.skip"),
  };
  write(`${base.slice(1)}404.html`, renderTemplate("pages/not-found.twig", values));
}

function renderSitemap(photoGroups) {
  const groups = [{ en: "/", de: "/de/" }, { en: "/work/", de: "/de/work/" }, ...Object.values(LEGAL_ROUTES), ...photoGroups];
  const urls = groups.flatMap((group) => {
    const alternates = Object.entries(group)
      .map(([locale, path]) => `    <xhtml:link rel="alternate" hreflang="${locale}" href="${SITE}${path}"/>`)
      .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${group.en}"/>`)
      .join("\n");
    return Object.values(group).map((path) => `  <url>\n    <loc>${SITE}${path}</loc>\n${alternates}\n  </url>`);
  }).join("\n");
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`);
}

function renderLlmsTxt() {
  const t = translator("en");
  const list = projects.map((project) => `- [${project.name}](${project.website ?? project.href}): ${t(project.descriptionKey)} Stack: ${project.stack}.${project.website && project.repo ? ` Source: ${project.href}` : ""}`).join("\n");
  write("llms.txt", `# Niklas Braun

> ${t("home.teaser")}

German version: ${SITE}/de/
Work portfolio: ${SITE}/work/
Photography: ${SITE}/photos/

## Projects

${list}

## Stack

${stack.map((group) => `- ${t(group.labelKey)}: ${group.items.map((item) => itemLabel(item, t)).join(", ")}`).join("\n")}

## Experience

- 2025 to now: ${t("path.role1")}, Sharpness Solutions
- 2021 to 2025: ${t("path.role2")}, WL Online
- 2018 to 2021: ${t("path.role3")}, WL Online

## Links

- [Business enquiries via Sharpness Solutions](https://www.sharpness.de/kontakt)
- [GitHub](https://github.com/nibra180)
- [WariKoda, open source with @bdgraue](https://github.com/WariKoda)
- [Instagram](https://www.instagram.com/nibraun_/)
`);
}

const { groups: photoGroups, galleries } = await buildPhotos({ root, site: SITE, translations, translator, write, year });
for (const locale of Object.keys(LOCALES)) {
  renderPage(locale, "home", galleries);
  renderPage(locale, "work", galleries);
  for (const page of Object.keys(LEGAL_ROUTES)) renderLegalPage(locale, page);
  renderNotFoundPage(locale);
}
renderSitemap(photoGroups);
renderLlmsTxt();
