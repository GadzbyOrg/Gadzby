"use client";

import Link from "next/link";
import { useState } from "react";

import { Reveal } from "./reveal";

/**
 * Beaucoup publieront cette carte telle quelle : le montant annuel dépensé au
 * bar n’a pas à partir sur Instagram sans que son propriétaire l’ait décidé.
 * D’où la bascule, côté serveur, plutôt qu’un simple floutage CSS.
 */
export function SharePanel({ year }: { year: number }) {
	const [hideAmounts, setHideAmounts] = useState(false);
	const href = `/api/retro/${year}/card${hideAmounts ? "?hideAmounts=1" : ""}`;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-headline">Garde-la.</p>
			</Reveal>

			<Reveal delay={150}>
				<label className="flex w-fit cursor-pointer items-center gap-3 text-lg">
					<input
						type="checkbox"
						checked={hideAmounts}
						onChange={(event) => setHideAmounts(event.target.checked)}
						className="size-5 accent-current"
					/>
					Masquer les montants sur l’image
				</label>
			</Reveal>

			<Reveal delay={260}>
				<div className="flex flex-wrap gap-4">
					<a
						href={href}
						download={`gadzby-retro-${year}.png`}
						className="rounded-full border-2 border-current px-7 py-3 text-lg font-semibold transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
					>
						Télécharger ma carte
					</a>
					<Link
						href="/"
						className="rounded-full px-7 py-3 text-lg font-semibold underline decoration-current/40 underline-offset-8 transition-opacity duration-200 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
					>
						Retour à Gadzby
					</Link>
				</div>
			</Reveal>
		</div>
	);
}
