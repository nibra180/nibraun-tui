// Checks the site's own design: tokens, contrast, the color scheme module and leftovers of older systems.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Script } from "node:vm";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const css = read("css/site.css");
const block = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))[1];
const tokens = (text) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2]]));
const light = tokens(block(":root"));
const dark = tokens(block(":root[data-theme='dark']"));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test("ink and muted text reach WCAG AA contrast on paper in both schemes", () => {
  for (const [name, scheme] of [["light", light], ["dark", dark]]) {
    for (const token of ["--paper", "--ink", "--muted"]) assert.match(scheme[token], /^#[0-9a-f]{6}$/, `${name} ${token}`);
    assert.ok(contrast(scheme["--ink"], scheme["--paper"]) >= 7, `${name} ink`);
    const muted = contrast(scheme["--muted"], scheme["--paper"]);
    assert.ok(muted >= 4.5, `${name} muted text has ${muted.toFixed(2)}:1`);
  }
});

test("the dark scheme redefines every color token, with and without JavaScript", () => {
  const colors = Object.keys(dark);
  assert.deepEqual(colors, ["--paper", "--ink", "--muted", "--line", "--plate", "--scrim", "--glow-gold", "--glow-fog", "--glow-rock", "--glow-grain", "--topo", "--topo-index", "--marker", "--marker-blend"]);
  for (const token of colors) assert.ok(light[token], `${token} is missing in the light scheme`);
  // Without JavaScript nothing sets data-theme; the media query must carry the same values.
  const fallback = css.match(/@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme\]\) \{([^}]*)\}/)[1];
  assert.deepEqual(tokens(fallback), dark);
});

test("every custom property used in the stylesheet is defined", () => {
  const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  // The gallery script sets --ratio per figure, and --row belongs to the grid view only.
  defined.add("--ratio");
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(defined.has(name), `${name} is used but never defined`);
});

test("the head snippet and theme.js carry the paper colors for the browser's theme-color", () => {
  for (const file of ["src/templates/partials/theme-init.twig", "js/theme.js"]) {
    const source = read(file);
    assert.ok(source.includes(`'${light["--paper"]}'`), `${file}: light paper`);
    assert.ok(source.includes(`'${dark["--paper"]}'`), `${file}: dark paper`);
  }
  assert.ok(read("src/templates/partials/theme-init.twig").includes(`<meta name="theme-color" content="${light["--paper"]}">`));
});

test("fonts are self-hosted and nothing refers to the removed design system", () => {
  for (const [, url] of css.matchAll(/url\('(\/[^']+)'\)/g)) assert.ok(existsSync(new URL(`..${url}`, import.meta.url)), url);
  assert.ok(existsSync(new URL("../css/fonts/LICENSE.txt", import.meta.url)));
  assert.doesNotMatch(css, /url\(\s*['"]?(?:https?:)?\/\//, "no external resources");
  assert.doesNotMatch(css + read("package.json") + read("src/templates/layout.twig"), /fuge/i);
});

test("theme.js applies, stores and announces the chosen scheme", () => {
  const stored = new Map();
  const meta = { content: "" };
  const system = { matches: true, addEventListener(type, listener) { this.change = listener; } };
  const context = {
    document: { documentElement: { dataset: { theme: "dark", themeChoice: "system" } }, querySelector: () => meta },
    matchMedia: () => system,
    localStorage: {
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    },
  };
  // The browser loads the file as a module; here its exports become plain declarations of a script.
  const source = read("js/theme.js").replace(/^export /gm, "");
  {
    const { onThemeChange, setTheme, theme } = new Script(`${source}\n({ onThemeChange, setTheme, theme });`).runInNewContext(context);
    const root = context.document.documentElement.dataset;
    const seen = [];
    onThemeChange((state) => seen.push(`${state.choice}:${state.dark}`));
    assert.deepEqual({ ...theme() }, { choice: "system", dark: true });
    setTheme("light");
    assert.deepEqual([root.theme, root.themeChoice, stored.get("theme"), meta.content], ["light", "light", "light", light["--paper"]]);
    setTheme("dark");
    assert.deepEqual([root.theme, stored.get("theme"), meta.content], ["dark", "dark", dark["--paper"]]);
    system.matches = false;
    system.change();
    assert.equal(root.theme, "dark", "an explicit choice ignores the system setting");
    setTheme("system");
    assert.deepEqual([root.theme, root.themeChoice, stored.has("theme")], ["light", "system", false]);
    system.matches = true;
    system.change();
    assert.equal(root.theme, "dark", "the system choice follows the device");
    assert.deepEqual(seen, ["light:false", "dark:true", "system:false", "system:true"]);
    // Storage can be blocked; the choice then still applies to the open page.
    context.localStorage.setItem = () => { throw new Error("blocked"); };
    setTheme("light");
    assert.equal(root.theme, "light");
  }
});
