import { mkdirSync } from "node:fs";
import { join, parse } from "node:path";
import sharp from "sharp";

// Keep screenshots lossless at full size and serve smaller WebP previews.
export async function buildProjectImages(root, projects) {
  const images = new Map();
  for (const project of projects) {
    for (const screenshot of project.screenshots ?? (project.screenshot ? [project.screenshot] : [])) {
      const { file, altKey, captionKey = null } = screenshot;
      if (!/^[a-z0-9][a-z0-9-]*\.png$/.test(file) || !altKey) {
        throw new Error(`Invalid screenshot for ${project.name}`);
      }
      const input = join(root, "src/images/projects", file);
      const output = join(root, "img/projects");
      mkdirSync(output, { recursive: true });
      const image = sharp(input).rotate();
      const full = await image.clone().png().toFile(join(output, file));
      const widths = [...new Set([640, 1280, 1920].map((width) => Math.min(width, full.width)))];
      const variants = [];
      for (const width of widths) {
        const name = `${parse(file).name}-${width}.webp`;
        await image.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 90 }).toFile(join(output, name));
        variants.push({ src: `/img/projects/${name}`, width });
      }
      images.set(file, {
        full: `/img/projects/${file}`,
        src: (variants.find((variant) => variant.width === 1280) ?? variants.at(-1)).src,
        srcset: variants.map(({ src, width }) => `${src} ${width}w`).join(", "),
        width: full.width, height: full.height, altKey, captionKey,
      });
    }
  }
  return images;
}
