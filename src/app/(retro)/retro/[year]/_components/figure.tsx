import type { CSSProperties } from "react";

/** Largeur d'un caractère, en chiffres. */
function charWidth(char: string): number {
	if (/[\s.,]/.test(char)) return 0.5;
	return char === "%" ? 1.6 : 1;
}

/** Grand chiffre ajusté à la largeur de la colonne (voir `.retro-figure`). */
export function Figure({ children }: { children: string }) {
	const chars = [...children].reduce((sum, char) => sum + charWidth(char), 0);

	return (
		<p className="retro-figure" style={{ "--chars": chars } as CSSProperties}>
			{children}
		</p>
	);
}
