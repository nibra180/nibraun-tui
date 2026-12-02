/* Fuge 0.3.4 · theme.js. Kopie aus dem Fuge-Repository, Änderungen dort.
   Farbschema und Kontrast. Der Schnipsel im Seitenkopf (node fuge.mjs head) setzt beides vor dem
   ersten Zeichnen, dieses Modul ändert es danach und merkt sich die Wahl für dieses Gerät.
   Die Typen stehen als JSDoc dabei, damit die Datei auch eine strenge Typprüfung besteht. */

/** @typedef {'system' | 'light' | 'dark'} Choice */
/** @typedef {'normal' | 'high'} Level */
/** @typedef {{ choice: Choice, dark: boolean, contrast: Level }} Theme */

const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
/** @type {((theme: Theme) => void)[]} */
const listeners = [];

/** @param {string} key */
function stored(key) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/**
 * @param {string} key
 * @param {string | null} value
 */
function store(key, value) {
	try {
		if (value == null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Ohne Speicher gilt die Wahl, bis die Seite geschlossen wird.
	}
}

/**
 * Der aktuelle Stand.
 * @returns {Theme}
 */
export function theme() {
	const choice = stored('fuge-theme');
	return {
		choice: choice === 'light' || choice === 'dark' ? choice : 'system',
		dark: root.dataset.theme === 'dark',
		contrast: root.dataset.contrast === 'high' ? 'high' : 'normal'
	};
}

/**
 * Meldet fn an. Es läuft nach jedem Wechsel von Schema oder Kontrast, etwa um Diagramme neu zu
 * zeichnen. Ein Framework spiegelt den Stand hier in seinen eigenen reaktiven Zustand.
 * @param {(theme: Theme) => void} fn
 */
export function onThemeChange(fn) {
	listeners.push(fn);
}

/**
 * Rechnet eine CSS-Farbe in Hex um, etwa für Bibliotheken, die oklch() nicht verstehen.
 * Ein Pixel auf einer Zeichenfläche liefert den Wert.
 * @param {string} color
 */
export function toHex(color) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 1;
	const context = canvas.getContext('2d');
	if (!context) return color;
	context.fillStyle = color.trim();
	context.fillRect(0, 0, 1, 1);
	return `#${[...context.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/* <meta name="theme-color"> färbt die Leiste des Browsers und versteht nicht überall oklch(). */
function syncMeta() {
	const meta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="theme-color"]:not([media])'));
	if (meta) meta.content = toHex(getComputedStyle(root).getPropertyValue('--bg'));
}

/** @param {boolean} dark */
function apply(dark) {
	root.dataset.theme = dark ? 'dark' : 'light';
	syncMeta();
	for (const fn of listeners) fn(theme());
}

/** @param {Choice} choice */
export function setTheme(choice) {
	store('fuge-theme', choice === 'system' ? null : choice);
	apply(choice === 'dark' || (choice === 'system' && system.matches));
}

/** @param {Level} level */
export function setContrast(level) {
	if (level === 'high') root.dataset.contrast = 'high';
	else delete root.dataset.contrast;
	store('fuge-contrast', level === 'high' ? 'high' : null);
	apply(root.dataset.theme === 'dark');
}

system.addEventListener('change', () => theme().choice === 'system' && apply(system.matches));
// Der Schnipsel im Seitenkopf kennt nur die Farbe ohne hohen Kontrast. Hier folgt der genaue Wert.
syncMeta();
