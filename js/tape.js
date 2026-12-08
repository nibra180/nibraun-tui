// VHS gradients: the soft color fields of the Work page, drawn by WebGL as if played
// from video tape, with scanlines, noise and a tracking band. They sit behind the
// screenshots (.plate). Without WebGL the plates keep their CSS background; with
// reduced motion the picture stands still.

// The four fields of .stage-glow in css/site.css: center and radius as shares of the
// element, drift as shares of the field's own size, seconds per direction.
const FIELDS = [
	{ token: '--glow-gold', alpha: 1, x: 0.825, y: 0.5, rx: 0.375, ry: 0.65, dx: -0.09, dy: 0.1, scale: 1.12, period: 34 },
	{ token: '--glow-rock', alpha: 1, x: 0.55, y: 0.3, rx: 0.3, ry: 0.6, dx: 0.12, dy: 0.08, scale: 0.92, period: 46 },
	{ token: '--glow-fog', alpha: 1, x: 0.125, y: 0.55, rx: 0.375, ry: 0.65, dx: 0.08, dy: -0.08, scale: 1.08, period: 40 },
	{ token: '--glow-gold', alpha: 0.6, x: 0.35, y: 0.9, rx: 0.25, ry: 0.4, dx: 0.12, dy: 0.08, scale: 0.92, period: 52, reverse: true }
];
// Video fields per second; the noise changes and the canvas redraws at this rate.
const FIELD_RATE = 30;
// Strength of the noise once the tape has settled, 0 to 1.
const NOISE = 0.6;
// The shader clock wraps after this many seconds, so its hash input stays small enough
// for float precision. The tracking band moves 0.17 per second and is back in place.
const WRAP = 100;
// Above this, more device pixels only cost time: the picture is soft anyway.
const MAX_RATIO = 1.5;

const VERTEX = `
attribute vec2 position;
varying vec2 uv;
void main() {
	uv = position * 0.5 + 0.5;
	gl_Position = vec4(position, 0.0, 1.0);
}`;

const TAPE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 resolution;
uniform float time;
uniform float live;
uniform float lines;
uniform float tone;
uniform vec3 paper;
uniform vec4 fields[4];
uniform vec4 tints[4];
varying vec2 uv;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// The gradient: each field fades from its color to nothing, painted in order.
vec3 scene(vec2 p) {
	vec3 color = paper;
	for (int index = 0; index < 4; index++) {
		float reach = 1.0 - min(length((p - fields[index].xy) / fields[index].zw), 1.0);
		color = mix(color, tints[index].rgb, reach * reach * (3.0 - 2.0 * reach) * tints[index].a);
	}
	return color;
}

void main() {
	// Like CSS, the fields count from the top left.
	vec2 p = vec2(uv.x, 1.0 - uv.y);
	float line = floor(uv.y * lines);
	float tick = floor(time * ${FIELD_RATE}.0);
	float unit = resolution.y / lines;

	// Time-base error: every scanline starts a little early or late, and the whole
	// picture sways.
	float offset = (hash(vec2(line, tick)) - 0.5) * 0.004 * live;
	offset += sin(uv.y * 5.0 + time * 1.7) * 0.002 * live;

	// A tracking band wanders down the picture and tears the lines inside it.
	float bandY = 1.0 - fract(time * 0.17 + 0.3);
	float band = smoothstep(0.06, 0.0, abs(uv.y - bandY)) * live;
	offset += band * (hash(vec2(line, tick + 7.0)) - 0.35) * 0.03;

	// Head switching: the last lines of every field are always torn.
	float foot = smoothstep(0.03, 0.0, uv.y) * live;
	offset += foot * (hash(vec2(line, tick + 3.0)) - 0.5) * 0.06;

	p.x += offset;

	// Red and blue sit beside green.
	float shift = 0.004 + 0.012 * band;
	vec3 color = vec3(
		scene(p + vec2(shift, 0.0)).r,
		scene(p).g,
		scene(p - vec2(shift, 0.0)).b
	);

	// Chroma noise: tape stores color at a low horizontal resolution, so its noise
	// shows as short colored streaks along the scanline.
	float cell = uv.x * resolution.x / (unit * 14.0);
	float streakLine = line + tick * 13.0;
	float chroma = mix(hash(vec2(floor(cell), streakLine)), hash(vec2(floor(cell) + 1.0, streakLine)), smoothstep(0.0, 1.0, fract(cell))) - 0.5;
	color.r += chroma * 0.08 * live;
	color.b -= chroma * 0.08 * live;

	// Scanlines darken less on light paper, where they would turn it gray.
	color *= 1.0 - (tone > 0.0 ? 0.2 : 0.07) * (0.5 - 0.5 * cos(uv.y * lines * 6.28318));

	color += (hash(gl_FragCoord.xy + tick * 17.0) - 0.5) * 0.07 * live;
	// Dropouts inside the band and at the foot: bright on dark paper, dark on light.
	float dropCell = uv.x * resolution.x / (unit * 22.0);
	float drop = step(0.9, hash(vec2(floor(dropCell), line + tick))) * (1.0 - fract(dropCell));
	color += tone * (band * 0.05 + (band * 0.3 + foot * 0.22) * drop * drop);
	// Fine static grain keeps the gradient from banding.
	color += (hash(gl_FragCoord.xy) - 0.5) * 0.02;
	color *= 1.0 + (hash(vec2(tick, 3.0)) - 0.5) * 0.03 * live;

	gl_FragColor = vec4(color, 1.0);
}`;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const probe = document.createElement('canvas').getContext('2d');

/** Any CSS color as [r, g, b] from 0 to 1; the 2D canvas normalizes it first. */
function rgb(value) {
	probe.fillStyle = '#000';
	probe.fillStyle = value.trim();
	const color = probe.fillStyle;
	if (color.startsWith('#')) return [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
	return color.match(/[\d.]+/g).slice(0, 3).map((channel) => Number(channel) / 255);
}

function compile(gl) {
	const program = gl.createProgram();
	for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, TAPE]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.bindAttribLocation(program, 0, 'position');
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
	const uniforms = {};
	const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
	for (let index = 0; index < count; index++) {
		const { name } = gl.getActiveUniform(program, index);
		uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
	}
	return { program, uniforms };
}

/**
 * Plays one tape in the element. The index varies the picture, so neighbors differ.
 * @returns {boolean} whether WebGL is available
 */
function tape(element, index) {
	const canvas = document.createElement('canvas');
	canvas.className = 'tape';
	canvas.setAttribute('aria-hidden', 'true');
	const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
	const compiled = gl && compile(gl);
	if (!compiled) return false;
	const { program, uniforms } = compiled;
	gl.useProgram(program);
	// One triangle that covers the whole canvas.
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	// Every second tape is mirrored, and each starts at another point of the drift.
	const mirror = index % 2 === 1;
	const offset = index * 17;
	const fields = new Float32Array(16);
	let frame = 0;
	let visible = false;
	// When the tape first came into view; its noise starts strong from there.
	let born = null;
	let last = -1;

	function paint() {
		const styles = getComputedStyle(element);
		gl.uniform3fv(uniforms.paper, rgb(styles.getPropertyValue('--paper')));
		gl.uniform4fv(uniforms.tints, FIELDS.flatMap((field) => [...rgb(styles.getPropertyValue(field.token)), field.alpha]));
		// +1 on dark paper, -1 on light paper.
		gl.uniform1f(uniforms.tone, document.documentElement.dataset.theme === 'dark' ? 1 : -1);
	}

	function layout() {
		const ratio = Math.min(devicePixelRatio || 1, MAX_RATIO);
		canvas.width = Math.max(2, Math.round(element.clientWidth * ratio));
		canvas.height = Math.max(2, Math.round(element.clientHeight * ratio));
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
		// A scanline is at least three device pixels high; a shorter period aliases.
		gl.uniform1f(uniforms.lines, canvas.height / Math.max(3, Math.round(2 * ratio)));
	}

	function draw(seconds, live) {
		const drift = seconds + offset;
		FIELDS.forEach((field, slot) => {
			// Back and forth with soft turns, like "ease-in-out alternate" in CSS.
			const swing = 0.5 - 0.5 * Math.cos((Math.PI * drift) / field.period);
			const phase = field.reverse ? 1 - swing : swing;
			const scale = 1 + (field.scale - 1) * phase;
			const x = field.x + field.dx * 2 * field.rx * phase;
			fields.set([mirror ? 1 - x : x, field.y + field.dy * 2 * field.ry * phase, field.rx * scale, field.ry * scale], slot * 4);
		});
		gl.uniform4fv(uniforms.fields, fields);
		gl.uniform1f(uniforms.time, drift % WRAP);
		gl.uniform1f(uniforms.live, live);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	// Like pressing play: strong noise for about a second, then the settled level.
	const liveAt = (seconds) => NOISE + 1.2 * Math.exp(-seconds * 3);

	function tick(now) {
		frame = requestAnimationFrame(tick);
		const field = Math.floor((now / 1000) * FIELD_RATE);
		if (field === last) return;
		last = field;
		born ??= now;
		draw((now - born) / 1000, liveAt((now - born) / 1000));
	}

	function play() {
		cancelAnimationFrame(frame);
		frame = 0;
		if (visible && !reduced.matches) frame = requestAnimationFrame(tick);
		// The still picture: settled drift, no tape noise.
		else draw(0, 0);
	}

	canvas.addEventListener('webglcontextlost', () => {
		cancelAnimationFrame(frame);
		frame = 0;
		canvas.remove();
		element.classList.remove('has-tape');
	});
	new ResizeObserver(() => {
		layout();
		if (!frame) draw(0, 0);
	}).observe(element);
	// The tape only plays while it is on screen.
	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		play();
	}).observe(element);
	reduced.addEventListener('change', play);
	// The scheme switch sets data-theme. Watching it directly avoids importing theme.js
	// under a second URL, which would load a second copy without the page's listeners.
	new MutationObserver(() => {
		paint();
		if (!frame) draw(0, 0);
	}).observe(document.documentElement, { attributeFilter: ['data-theme'] });

	paint();
	layout();
	draw(0, 0);
	element.prepend(canvas);
	element.classList.add('has-tape');
	return true;
}

/** @param {Iterable<HTMLElement>} elements */
export function playTapes(elements) {
	let index = 0;
	for (const element of elements) {
		if (!tape(element, index)) return;
		index++;
	}
}
