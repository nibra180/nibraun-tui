import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Twig from "twig";
import { legalPaths } from "./paths.mjs";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const templateRoot = join(siteRoot, "src/templates");

// The server sends no Cache-Control for CSS and JS, so browsers keep them for a while.
// A content hash in the URL makes every changed file a new URL.
const assetUrls = new Map();
export function asset(path) {
  if (!assetUrls.has(path)) {
    const hash = createHash("sha256").update(readFileSync(join(siteRoot, path))).digest("hex").slice(0, 10);
    assetUrls.set(path, `${path}?v=${hash}`);
  }
  return assetUrls.get(path);
}

export const scriptJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// HTML for a translation with highlighted phrases: escaped text, [[…]] as a marker span.
export function markedTranslator(translations, locale) {
  return (key) => {
    const value = translations[locale]?.[key];
    if (typeof value !== "string" || value === "") throw new Error(`Missing translation "${key}" for locale "${locale}"`);
    return escapeHtml(value).replace(/\[\[(.+?)\]\]/g, '<span class="marker">$1</span>');
  };
}

export function renderTemplate(name, context) {
  try {
    const template = Twig.twig({
      path: join(templateRoot, name),
      async: false,
      autoescape: true,
      strict_variables: true,
      rethrow: true,
    });
    return String(template.render({
      ogType: "website", ogTitle: context.title, ogDescription: context.description,
      ogImage: false, ogLocale: null, ogLocaleAlternate: null,
      indexable: true, legacyPath: null, jsonLd: null,
      footerWarikoda: false, backPath: null, asset,
      // Screenshot windows: on the wallpaper stage, beside the text, in rows of two or three.
      stageSizes: "(min-width: 2400px) 1110px, (min-width: 721px) 74vw, 86vw",
      splitSizes: "(min-width: 2400px) 800px, (min-width: 721px) 48vw, 84vw",
      shotSizes: "(min-width: 2400px) 720px, (min-width: 721px) 43vw, 88vw",
      shotSizesThree: "(min-width: 2400px) 460px, (min-width: 721px) 27vw, 88vw",
      ...legalPaths(context.lang ?? "en"),
      ...context,
    }));
  } catch (error) {
    throw new Error(`Failed to render ${name}: ${error.message}`, { cause: error });
  }
}

export function pictureData(image, { sizes, alt, eager = false }) {
  const srcset = (variants) => variants.map(({ url, width }) => `${url} ${width}w`).join(", ");
  const fallback = image.variants.jpeg.find((item) => item.width >= 1200) ?? image.variants.jpeg.at(-1);
  return {
    src: fallback.url,
    avif: srcset(image.variants.avif),
    webp: srcset(image.variants.webp),
    jpeg: srcset(image.variants.jpeg),
    width: image.width,
    height: image.height,
    sizes, alt, eager,
  };
}
