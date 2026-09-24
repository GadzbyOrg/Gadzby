/**
 * Fonds successifs de la rétro et encre associée.
 *
 * Le couple est fixé ici plutôt que choisi au cas par cas : c'est ce qui
 * garantit le contraste sur chaque panneau, y compris sur les deux fonds
 * clairs où l'encre doit basculer.
 */
export type RetroShade = "ink" | "amber" | "plum" | "forest" | "brique" | "cream";

export const SHADES: Record<RetroShade, { background: string; ink: string }> = {
	ink: { background: "var(--retro-ink)", ink: "var(--retro-cream)" },
	amber: { background: "var(--retro-amber)", ink: "var(--retro-ink)" },
	plum: { background: "var(--retro-plum)", ink: "var(--retro-cream)" },
	forest: { background: "var(--retro-forest)", ink: "var(--retro-cream)" },
	brique: { background: "var(--retro-brique)", ink: "var(--retro-cream)" },
	cream: { background: "var(--retro-cream)", ink: "var(--retro-ink)" },
};
