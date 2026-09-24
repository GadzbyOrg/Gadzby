import "../globals.css";
import "./retro.css";

import type { Metadata } from "next";
import { Archivo, Playfair_Display } from "next/font/google";
import { redirect } from "next/navigation";

import { verifySession } from "@/lib/session";

/**
 * Deux familles, pas plus : une grotesque resserrée pour le mobilier, et
 * l’italique Playfair pour les chiffres. Chargées via `next/font` afin
 * d’éviter l’aller-retour bloquant du `<link>` du layout racine.
 */
const archivo = Archivo({
	subsets: ["latin"],
	weight: ["400", "600", "700"],
	variable: "--font-retro-sans",
	display: "swap",
});

const playfair = Playfair_Display({
	subsets: ["latin"],
	weight: ["400", "600"],
	style: ["italic"],
	variable: "--font-retro-serif",
	display: "swap",
});

export const metadata: Metadata = {
	title: "Rétro — Gadzby",
	description: "Ton année à la boquette.",
};

/**
 * La rétro vit hors du `(dashboard)` : elle occupe tout l’écran et ne doit
 * hériter ni de la sidebar, ni de la barre du bas, ni de l’en-tête.
 * Le middleware couvre déjà le cas « pas de cookie » ; ce garde-fou vérifie
 * que la session est toujours valide en base.
 */
export default async function RetroLayout({ children }: { children: React.ReactNode }) {
	const session = await verifySession();
	if (!session) redirect("/login");

	return (
		<div data-retro className={`${archivo.variable} ${playfair.variable} min-h-svh`}>
			{children}
		</div>
	);
}
