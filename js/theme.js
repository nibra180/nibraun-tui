// Color scheme: system, light or dark. The snippet in the page head (partials/theme-init.twig)
// sets the scheme before first paint; this module changes it afterwards and stores the choice.

const KEY = 'theme';
// The --paper values from css/site.css, for the browser's theme-color.
const PAPER = { light: '#f5f5f4', dark: '#10120f' };

const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const listeners = [];

/** @returns {{ choice: 'system' | 'light' | 'dark', dark: boolean }} */
export function theme() {
	const choice = root.dataset.themeChoice;
	return {
		choice: choice === 'light' || choice === 'dark' ? choice : 'system',
		dark: root.dataset.theme === 'dark'
	};
}

/** Registers fn to run after every change of choice or scheme. */
export function onThemeChange(fn) {
	listeners.push(fn);
}

function apply(choice) {
	const dark = choice === 'dark' || (choice === 'system' && system.matches);
	root.dataset.theme = dark ? 'dark' : 'light';
	root.dataset.themeChoice = choice;
	const meta = document.querySelector('meta[name="theme-color"]');
	if (meta) meta.content = dark ? PAPER.dark : PAPER.light;
	for (const fn of listeners) fn(theme());
}

/** @param {'system' | 'light' | 'dark'} choice */
export function setTheme(choice) {
	if (choice !== 'light' && choice !== 'dark') choice = 'system';
	try {
		// "system" stores nothing, so the page keeps following the device.
		if (choice === 'system') localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, choice);
	} catch {
		// Without storage the choice lasts until the page closes.
	}
	apply(choice);
}

system.addEventListener('change', () => {
	if (theme().choice === 'system') apply('system');
});
