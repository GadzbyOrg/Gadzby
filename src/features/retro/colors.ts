import { CHRISTMAS_THEME, THEMES } from "@/components/themes";

const INK_ON_DARK = "#e2e8f0";
const INK_ON_LIGHT = "#0f172a";

export interface CardColors {
	background: string;
	ink: string;
	/** Couleur du montant : l'accent manque de contraste sur fond clair. */
	headline: string;
	logo: string;
}

/**
 * Couleurs de l'image de partage. Satori ne résout pas les variables CSS : on
 * part donc de la liste des thèmes, la même que celle du sélecteur.
 */
export function cardColors(themeKey: string | null, mode: string | null): CardColors {
	const theme = [...THEMES, CHRISTMAS_THEME].find(({ key }) => key === themeKey) ?? THEMES[0];

	if (mode === "light") {
		return { background: theme.lightBg, ink: INK_ON_LIGHT, headline: INK_ON_LIGHT, logo: theme.accent };
	}
	return { background: theme.darkSidebar, ink: INK_ON_DARK, headline: theme.accent, logo: theme.accent };
}
