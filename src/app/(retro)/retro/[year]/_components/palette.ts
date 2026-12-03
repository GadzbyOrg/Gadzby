/** Les trois fonds de la rétro. Encre et accent associés : voir `retro.css`. */
export const TONES = ["navy", "orange", "paper"] as const;

export type RetroTone = (typeof TONES)[number];

/** Les fonds tournent dans l'ordre : deux pages voisines diffèrent toujours. */
export function toneAt(index: number): RetroTone {
	return TONES[index % TONES.length];
}

/** L'image de partage est bleu nuit : sur le même fond, ses bords disparaîtraient. */
export function closingToneAt(index: number): RetroTone {
	const tone = toneAt(index);
	return tone === "navy" ? "orange" : tone;
}
