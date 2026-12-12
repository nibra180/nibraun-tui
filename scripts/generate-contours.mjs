// Generates the contour lines behind the Home and Photos statements into src/templates/partials/intro-topo.twig.
// The output is versioned; run again only to change the lines: node scripts/generate-contours.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const W = 1600;
const H = 700;
const CELL = 4;
const LEVELS = 26;

// ---------- seeded gradient noise ----------
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const perm = Array.from({ length: 256 }, (_, i) => i);
for (let i = 255; i > 0; i--) {
	const j = Math.floor(rand() * (i + 1));
	[perm[i], perm[j]] = [perm[j], perm[i]];
}
const grad = perm.map(() => {
	const a = rand() * Math.PI * 2;
	return [Math.cos(a), Math.sin(a)];
});
const hash = (x, y) => perm[(perm[x & 255] + y) & 255];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y) {
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const dot = (ix, iy) => {
		const g = grad[hash(ix, iy)];
		return g[0] * (x - ix) + g[1] * (y - iy);
	};
	const u = fade(x - x0);
	const v = fade(y - y0);
	const a = dot(x0, y0) + u * (dot(x0 + 1, y0) - dot(x0, y0));
	const b = dot(x0, y0 + 1) + u * (dot(x0 + 1, y0 + 1) - dot(x0, y0 + 1));
	return a + v * (b - a);
}
const fbm = (x, y) => noise(x, y) + 0.5 * noise(x * 2.1, y * 2.1) + 0.25 * noise(x * 4.3, y * 4.3);

// ---------- terrain: a sharp summit on the right, a lower shoulder, gentle noise ----------
function peak(x, y, cx, cy, sx, sy, h) {
	const dx = (x - cx) / sx;
	const dy = (y - cy) / sy;
	return h * Math.exp(-Math.sqrt(dx * dx + dy * dy));
}
function height(x, y) {
	// Domain warp so the rings are not perfect ellipses.
	const wx = x + 70 * fbm(x / 420, y / 420);
	const wy = y + 70 * fbm(x / 420 + 9.1, y / 420 + 3.7);
	return (
		peak(wx, wy, 1240, 330, 230, 170, 1) +
		peak(wx, wy, 1480, 560, 190, 150, 0.55) +
		peak(wx, wy, 930, 120, 260, 200, 0.32) +
		0.07 * fbm(x / 300 + 4, y / 300)
	);
}

// ---------- sample grid ----------
const nx = W / CELL + 1;
const ny = H / CELL + 1;
const field = new Float64Array(nx * ny);
let min = Infinity;
let max = -Infinity;
for (let j = 0; j < ny; j++)
	for (let i = 0; i < nx; i++) {
		const h = height(i * CELL, j * CELL);
		field[j * nx + i] = h;
		min = Math.min(min, h);
		max = Math.max(max, h);
	}

// ---------- marching squares, segments joined into polylines ----------
function contour(level) {
	const segs = [];
	const pt = (i0, j0, i1, j1) => {
		const a = field[j0 * nx + i0];
		const b = field[j1 * nx + i1];
		const t = (level - a) / (b - a);
		return { key: `${i0},${j0},${i1},${j1}`, x: (i0 + t * (i1 - i0)) * CELL, y: (j0 + t * (j1 - j0)) * CELL };
	};
	for (let j = 0; j < ny - 1; j++)
		for (let i = 0; i < nx - 1; i++) {
			const tl = field[j * nx + i] > level;
			const tr = field[j * nx + i + 1] > level;
			const br = field[(j + 1) * nx + i + 1] > level;
			const bl = field[(j + 1) * nx + i] > level;
			const code = (tl << 3) | (tr << 2) | (br << 1) | bl;
			if (code === 0 || code === 15) continue;
			const top = () => pt(i, j, i + 1, j);
			const right = () => pt(i + 1, j, i + 1, j + 1);
			const bottom = () => pt(i, j + 1, i + 1, j + 1);
			const left = () => pt(i, j, i, j + 1);
			const table = {
				1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[top, right]],
				5: [[left, top], [bottom, right]], 6: [[top, bottom]], 7: [[left, top]], 8: [[left, top]],
				9: [[top, bottom]], 10: [[top, right], [left, bottom]], 11: [[top, right]], 12: [[left, right]],
				13: [[bottom, right]], 14: [[left, bottom]],
			};
			for (const [a, b] of table[code]) segs.push([a(), b()]);
		}
	// Join segments that share an edge point.
	const byKey = new Map();
	segs.forEach((s, n) => s.forEach((p) => (byKey.get(p.key) ?? byKey.set(p.key, []).get(p.key)).push(n)));
	const used = new Uint8Array(segs.length);
	const lines = [];
	for (let n = 0; n < segs.length; n++) {
		if (used[n]) continue;
		used[n] = 1;
		const line = [segs[n][0], segs[n][1]];
		for (const end of [1, 0]) {
			for (;;) {
				const tip = end ? line[line.length - 1] : line[0];
				const next = (byKey.get(tip.key) ?? []).find((m) => !used[m]);
				if (next === undefined) break;
				used[next] = 1;
				const s = segs[next];
				const p = s[0].key === tip.key ? s[1] : s[0];
				end ? line.push(p) : line.unshift(p);
			}
		}
		lines.push(line);
	}
	return lines;
}

// Ramer-Douglas-Peucker
function simplify(pts, eps) {
	if (pts.length < 3) return pts;
	const first = pts[0];
	const last = pts[pts.length - 1];
	if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) {
		// Closed ring: split at the middle so both halves have distinct end points.
		const mid = Math.floor(pts.length / 2);
		return [...simplify(pts.slice(0, mid + 1), eps).slice(0, -1), ...simplify(pts.slice(mid), eps)];
	}
	const [a, b] = [pts[0], pts[pts.length - 1]];
	let idx = 0;
	let dmax = 0;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = Math.hypot(dx, dy) || 1;
	for (let k = 1; k < pts.length - 1; k++) {
		const d = Math.abs(dy * pts[k].x - dx * pts[k].y + b.x * a.y - b.y * a.x) / len;
		if (d > dmax) [dmax, idx] = [d, k];
	}
	if (dmax <= eps) return [a, b];
	return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)];
}

function toPath(pts) {
	const r = pts.map((p) => [Math.round(p.x), Math.round(p.y)]);
	let d = `M${r[0][0]} ${r[0][1]}`;
	let cmd = '';
	for (let k = 1; k < r.length; k++) {
		const dx = r[k][0] - r[k - 1][0];
		const dy = r[k][1] - r[k - 1][1];
		if (!dx && !dy) continue;
		const part = `${dx}${dy < 0 ? '' : ' '}${dy}`;
		d += cmd ? (dx < 0 ? part : ` ${part}`) : `l${part}`;
		cmd = 'l';
	}
	const closed = Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y) < 1;
	return closed ? `${d}z` : d;
}

const groups = [];
for (let k = 1; k <= LEVELS; k++) {
	const level = min + ((max - min) * k) / (LEVELS + 1);
	const paths = contour(level)
		.filter((l) => l.length > 6)
		.map((l) => toPath(simplify(l, 0.6)));
	if (paths.length) groups.push({ k, index: k % 5 === 0, d: paths.join('') });
}

// One group per level: the parallax in topo-script.twig moves higher levels further.
// pathLength="1" makes the draw-in animation independent of the line length.
const inner = groups
	.map((g) => `<g data-k="${g.k}"><path${g.index ? ' class="ix"' : ''} style="--k:${g.k}" pathLength="1" d="${g.d}"/></g>`)
	.join('\n');

writeFileSync(
	join(root, 'src/templates/partials/intro-topo.twig'),
	`{# Contour lines behind the Home and Photos statements, generated by scripts/generate-contours.mjs. Decorative. #}
<div class="intro-topo" aria-hidden="true">
<svg class="topo" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
${inner}
</svg>
</div>
`,
);
console.log(`levels ${groups.length}, ${(Buffer.byteLength(inner) / 1024).toFixed(1)} KB`);
