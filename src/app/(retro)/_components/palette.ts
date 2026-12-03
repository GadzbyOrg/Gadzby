/** Les trois fonds de la rétro. Encre et accent associés : voir `retro.css`. */
export const TONES = ["base", "accent", "alt"] as const;

export type RetroTone = (typeof TONES)[number];

/** Les fonds tournent dans l'ordre : deux pages voisines diffèrent toujours. */
export function toneAt(index: number): RetroTone {
	return TONES[index % TONES.length];
}

/** L'image de partage a le fond « base » : sur le même fond, ses bords disparaîtraient. */
export function closingToneAt(index: number): RetroTone {
	const tone = toneAt(index);
	return tone === "base" ? "accent" : tone;
}
