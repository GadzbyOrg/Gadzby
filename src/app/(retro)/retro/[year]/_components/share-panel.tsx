"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { RetroPersona } from "@/features/retro/types";

import { PersonaHeading } from "./section-persona";
import { useShareCard } from "./use-share-card";

/** L'image se prépare un peu avant d'arriver à l'écran. */
const PRELOAD_MARGIN = "600px";

export function SharePanel({ year, persona }: { year: number; persona: RetroPersona }) {
	const ref = useRef<HTMLDivElement>(null);
	const [isNear, setIsNear] = useState(false);

	const fileName = `gadzby-retro-${year}.png`;
	const href = `/api/retro/${year}/card`;
	const { hasFailed, image } = useShareCard(href, fileName, isNear);
	const canShare = image !== null && navigator.canShare?.({ files: [image.file] }) === true;

	useEffect(() => {
		const node = ref.current;
		if (!node) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) setIsNear(true);
			},
			{ rootMargin: PRELOAD_MARGIN },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	const share = async () => {
		if (!image) return;
		try {
			await navigator.share({ files: [image.file] });
		} catch (error) {
			// Fermer la feuille de partage n'est pas une erreur.
			if (error instanceof DOMException && error.name === "AbortError") return;
			window.open(image.url, "_blank");
		}
	};

	return (
		<div ref={ref}>
			<PersonaHeading persona={persona} />

			<div className="retro-card">
				{image ? (
					// eslint-disable-next-line @next/next/no-img-element -- blob local, rien à optimiser
					<img src={image.url} alt={`Ton récap ${year} en image`} width={1080} height={1920} />
				) : (
					<span role="status">{hasFailed ? "Image indisponible" : "Préparation…"}</span>
				)}
			</div>

			{canShare && (
				<button type="button" className="retro-button" onClick={share}>
					Partager
				</button>
			)}
			<a
				href={image?.url ?? href}
				download={fileName}
				className="retro-button"
				data-quiet={canShare}
			>
				Enregistrer l’image
			</a>
			<Link href="/" className="retro-close mt-4">
				Retour à l’accueil
			</Link>
		</div>
	);
}
