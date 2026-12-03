import { CHRISTMAS_THEME, THEMES } from "./themes";

const THEME_KEYS: readonly string[] = THEMES.map(({ key }) => key).filter(Boolean);

/** Du 1er au 24 décembre inclus, à l'heure de l'appareil. */
export function isChristmasSeason(now: Date): boolean {
	return now.getMonth() === 11 && now.getDate() <= 24;
}

/**
 * Applique à <html> le thème et le mode enregistrés.
 *
 * Cette fonction est aussi sérialisée dans le <head> (voir `THEME_SCRIPT`) : elle
 * ne doit utiliser que ses paramètres et les API du navigateur.
 */
export function applyTheme(
	themeKeys: readonly string[],
	christmasKey: string,
	isSeason: (now: Date) => boolean,
	now: Date,
): void {
	const root = document.documentElement;
	const saved = localStorage.getItem("gadzby-theme");
	const isChristmasOff = localStorage.getItem("gadzby-noel-off") === String(now.getFullYear());

	if (isSeason(now) && !isChristmasOff) {
		root.setAttribute("data-theme", christmasKey);
	} else if (saved && themeKeys.includes(saved)) {
		root.setAttribute("data-theme", saved);
	} else {
		root.removeAttribute("data-theme");
	}

	if (localStorage.getItem("gadzby-mode") === "light") {
		root.removeAttribute("data-mode");
	}
}

/** Exécuté avant le premier affichage, pour ne pas voir passer le thème par défaut. */
export const THEME_SCRIPT = `try{(${applyTheme})(${JSON.stringify(THEME_KEYS)},${JSON.stringify(CHRISTMAS_THEME.key)},${isChristmasSeason},new Date())}catch(e){}`;

export function refreshTheme(now = new Date()): void {
	applyTheme(THEME_KEYS, CHRISTMAS_THEME.key, isChristmasSeason, now);
}

/** Le refus vaut pour l'année en cours : le thème revient au 1er décembre suivant. */
export function setChristmasTheme(isEnabled: boolean, now = new Date()): void {
	if (isEnabled) {
		localStorage.removeItem("gadzby-noel-off");
	} else {
		localStorage.setItem("gadzby-noel-off", String(now.getFullYear()));
	}
	refreshTheme(now);
}

/** Choisir une couleur pendant la période de Noël désactive le thème de Noël. */
export function selectTheme(key: string, now = new Date()): void {
	if (key) {
		localStorage.setItem("gadzby-theme", key);
	} else {
		localStorage.removeItem("gadzby-theme");
	}

	if (isChristmasSeason(now)) {
		setChristmasTheme(false, now);
	} else {
		refreshTheme(now);
	}
}
