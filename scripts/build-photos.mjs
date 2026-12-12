import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import sharp from "sharp";
import { markedTranslator, pictureData, renderTemplate, scriptJson } from "./templates.mjs";

const WIDTHS = [480, 800, 1200, 1800, 2560];
const FORMATS = { avif: { quality: 55 }, webp: { quality: 80 }, jpeg: { quality: 82, mozjpeg: true } };
// The text column is the viewport minus two gutters of 4vw; its width stops growing at 2400px.
export const WIDE_SIZES = "(min-width: 2400px) 1528px, 92vw";
// Up to 720px gallery photos bleed to the viewport edges; above, they fill the text column.
const GALLERY_SIZES = `(min-width: 2400px) 1528px, (min-width: 721px) 92vw, 100vw`;
// Lazy images use their laid-out width in either view; older browsers keep the responsive fallback.
const GALLERY_LAZY_SIZES = `auto, ${GALLERY_SIZES}`;
// Index: the first gallery spans the column, the others share it in two columns above 720px.
const CARD_SIZES = "(min-width: 2400px) 750px, (min-width: 721px) 45vw, 92vw";

// "1 photo" or "7 photos": the plural category picks the translation key.
export function photoCountLabel(t, locale, count) {
  return t(`photos.count.${new Intl.PluralRules(locale).select(count)}`, { count });
}

// Search results and link previews show the description alone, so it carries the year of the series.
const describe = (gallery, t) => (gallery.year ? `${gallery.year} - ` : "") + t(gallery.descriptionKey);

function galleryStructuredData(site, locale, url, heading, description, project, t) {
  return scriptJson({
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    "@id": `${url}#gallery`,
    url,
    name: heading,
    description,
    inLanguage: locale,
    ...(project.year ? { dateCreated: String(project.year) } : {}),
    author: { "@type": "Person", name: "Niklas Braun", url: `${site}/` },
    image: project.images.map((image) => ({
      "@type": "ImageObject",
      contentUrl: site + image.variants.jpeg.at(-1).url,
      width: image.width,
      height: image.height,
      name: t(image.altKey),
      ...(image.captionKey ? { caption: t(image.captionKey) } : {}),
    })),
  });
}

// Link previews use the gallery's lead photo as a JPEG, which every preview service reads.
function ogImage(site, image, t) {
  if (!image) return false;
  const variant = image.variants.jpeg.find((item) => item.width >= 1200) ?? image.variants.jpeg.at(-1);
  return {
    url: site + variant.url,
    width: variant.width,
    height: Math.round(variant.width * image.height / image.width),
    alt: t(image.altKey),
  };
}

function photosStructuredData(site, locale, url, heading, description, galleries, pathFor, t) {
  return scriptJson({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#page`,
    url,
    name: heading,
    description,
    inLanguage: locale,
    author: { "@type": "Person", name: "Niklas Braun", url: `${site}/` },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: galleries.map((gallery, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "ImageGallery",
          name: t(gallery.titleKey),
          description: describe(gallery, t),
          url: site + pathFor(locale, gallery.slug),
        },
      })),
    },
  });
}

export async function buildPhotos({ root, site, translations, translator, write, year }) {
  const data = JSON.parse(readFileSync(join(root, "photos.json"), "utf8"));
  const originals = resolve(root, "photo-originals");
  const slugs = new Set();
  const galleries = [];
  if (!Array.isArray(data.projects)) throw new Error("photos.json: projects must be an array");

  for (const project of data.projects) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug) || slugs.has(project.slug)) {
      throw new Error(`Invalid or duplicate photo project slug: ${project.slug}`);
    }
    slugs.add(project.slug);
    if (!Array.isArray(project.images) || !project.images.length) throw new Error(`No images for ${project.slug}`);
    const teasers = project.images.filter((image) => image.teaser === true);
    if (teasers.length > 1) throw new Error(`Multiple teaser images for ${project.slug}`);
    const teaser = teasers[0] ?? project.images[0];
    for (const locale of Object.keys(translations)) {
      const t = translator(locale);
      t(project.titleKey);
      t(project.descriptionKey);
      for (const image of project.images) {
        t(image.altKey);
        if (image.captionKey) t(image.captionKey);
      }
    }
    const images = [];
    // One lead image drives the gallery order, index thumbnail and Home selection.
    for (const image of [teaser, ...project.images.filter((image) => image !== teaser)]) {
      if (typeof image.file !== "string") throw new Error(`Missing image file in ${project.slug}`);
      const input = resolve(originals, image.file);
      if (!input.startsWith(originals + sep)) throw new Error(`Image outside photo-originals: ${image.file}`);
      const buffer = readFileSync(input);
      // Content and encoding settings form the URL, so published files can be cached immutably.
      const hash = createHash("sha256").update(buffer).update(JSON.stringify({ WIDTHS, FORMATS, sharp: sharp.versions })).digest("hex").slice(0, 20);
      const meta = await sharp(buffer).metadata();
      const rotated = [5, 6, 7, 8].includes(meta.orientation);
      const width = rotated ? meta.height : meta.width;
      const height = rotated ? meta.width : meta.height;
      if (!width || !height) throw new Error(`Missing dimensions: ${image.file}`);
      const widths = [...new Set(WIDTHS.map((size) => Math.min(size, width)))];
      const variants = {};
      const outputDir = join(root, "img/photos");
      mkdirSync(outputDir, { recursive: true });
      for (const [format, options] of Object.entries(FORMATS)) {
        variants[format] = [];
        for (const size of widths) {
          const filename = `${hash}-${size}.${format === "jpeg" ? "jpg" : format}`;
          const output = join(outputDir, filename);
          if (!existsSync(output)) {
            // autoOrient and default metadata stripping keep web copies upright and remove GPS/EXIF.
            await sharp(buffer).autoOrient().resize({ width: size, withoutEnlargement: true }).toFormat(format, options).toFile(output);
          }
          variants[format].push({ url: `/img/photos/${filename}`, width: size });
        }
      }
      images.push({ ...image, width, height, variants });
    }
    galleries.push({ ...project, images });
  }

  const pathFor = (locale, slug = "") => `${locale === "de" ? "/de" : ""}/photos/${slug ? `${slug}/` : ""}`;
  const groups = ["", ...galleries.map((project) => project.slug)].map((slug) => ({
    en: pathFor("en", slug), de: pathFor("de", slug),
  }));

  for (const locale of Object.keys(translations)) {
    const t = translator(locale);
    for (const project of [null, ...galleries]) {
      const paths = { en: pathFor("en", project?.slug), de: pathFor("de", project?.slug) };
      const heading = t(project ? project.titleKey : "photos.title");
      const description = project ? describe(project, t) : t("photos.description");
      const pageUrl = site + paths[locale];
      const values = {
        t, marked: markedTranslator(translations, locale), lang: locale, title: `${heading} — Niklas Braun`, heading,
        description, url: pageUrl,
        enUrl: site + paths.en, deUrl: site + paths.de, enPath: paths.en, dePath: paths.de,
        homePath: locale === "de" ? "/de/" : "/", year,
        photosPath: pathFor(locale),
        workPath: locale === "de" ? "/de/work/" : "/work/",
        activePage: project ? "gallery" : "photos",
        mainId: "photos", skipLabel: t("photos.skip"),
        backPath: project ? pathFor(locale) : null,
        text: project ? t(project.descriptionKey) : null,
        galleryYear: project?.year ?? null,
        countLabel: project ? photoCountLabel(t, locale, project.images.length) : null,
        images: project ? project.images.map((image, index) => ({
          captionKey: null, ...image, fullImageUrl: image.variants.jpeg.at(-1).url,
          picture: pictureData(image, { sizes: index === 0 ? GALLERY_SIZES : GALLERY_LAZY_SIZES, alt: t(image.altKey), eager: index === 0 }),
        })) : [],
        galleries: galleries.map((gallery, index) => {
          const image = gallery.images[0];
          return {
            year: null, ...gallery, href: pathFor(locale, gallery.slug),
            countLabel: photoCountLabel(t, locale, gallery.images.length),
            picture: pictureData(image, { sizes: index === 0 ? WIDE_SIZES : CARD_SIZES, alt: t(image.altKey), eager: index === 0 }),
          };
        }),
        ogImage: ogImage(site, (project ?? galleries[0])?.images[0], t),
        jsonLd: project
          ? galleryStructuredData(site, locale, pageUrl, heading, description, project, t)
          : photosStructuredData(site, locale, pageUrl, heading, description, galleries, pathFor, t),
      };
      const html = renderTemplate(`pages/${project ? "gallery" : "photos"}.twig`, values);
      write(paths[locale].slice(1) + "index.html", html);
    }
  }
  return { groups, galleries };
}
