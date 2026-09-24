/**
 * Palette de la rétro en hexadécimal.
 *
 * L’image de partage est rendue par satori, qui ne résout pas les variables
 * CSS : il lui faut des valeurs littérales. Ces couleurs doivent donc rester
 * synchronisées avec les tokens `--retro-*` de `src/app/(retro)/retro.css`.
 */
export const RETRO_COLORS = {
	ink: "#0b0a08",
	cream: "#f5efe1",
	amber: "#f59e0b",
	plum: "#3b1e3f",
	forest: "#12291e",
	brique: "#8c2f1e",
} as const;

export type RetroColorKey = keyof typeof RETRO_COLORS;

/** Encre lisible sur chaque fond. Les deux fonds clairs basculent en sombre. */
export const RETRO_INK_ON: Record<RetroColorKey, string> = {
	ink: RETRO_COLORS.cream,
	cream: RETRO_COLORS.ink,
	amber: RETRO_COLORS.ink,
	plum: RETRO_COLORS.cream,
	forest: RETRO_COLORS.cream,
	brique: RETRO_COLORS.cream,
};

/** `--retro-plum` → `plum`. Retombe sur `ink` pour un token inconnu. */
export function colorKeyFromToken(token: string): RetroColorKey {
	const key = token.replace("--retro-", "") as RetroColorKey;
	return key in RETRO_COLORS ? key : "ink";
}
