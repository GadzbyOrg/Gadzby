import "../globals.css";
import "./retro.css";

import type { Metadata } from "next";
import { Roboto, Roboto_Condensed } from "next/font/google";
import { redirect } from "next/navigation";

import { verifySession } from "@/lib/session";

/**
 * Roboto est la police du logo Gadzby : la version étroite porte les chiffres
 * et les titres, la version normale le reste.
 */
const display = Roboto_Condensed({
	subsets: ["latin"],
	weight: "800",
	variable: "--font-retro-display",
	display: "swap",
});

// Police variable (sans `weight`) : pour des graisses fixes, Google renvoie des
// URL `/l/font?kit=…&skey=…` qui font échouer le build (vercel/next.js#99114).
const text = Roboto({
	subsets: ["latin"],
	variable: "--font-retro-text",
	display: "swap",
});

export const metadata: Metadata = {
	title: "Récap | Gadzby",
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
		<div data-retro className={`${display.variable} ${text.variable} min-h-svh`}>
			{children}
		</div>
	);
}
