"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useShareCard } from "./use-share-card";

/** L'image se prépare un peu avant d'arriver à l'écran. */
const PRELOAD_MARGIN = "600px";

/** Le thème n'est connu que du navigateur : l'image doit le recevoir. */
function readThemeQuery(): string {
	const { mode, theme } = document.documentElement.dataset;
	return new URLSearchParams({ theme: theme ?? "", mode: mode ?? "light" }).toString();
}

interface SharePanelProps {
	/** Route qui génère l'image, sans paramètres. */
	cardPath: string;
	fileName: string;
	alt: string;
	back: { href: string; label: string };
	/** Titre affiché au-dessus de l'image. */
	children: React.ReactNode;
}

export function SharePanel({ alt, back, cardPath, children, fileName }: SharePanelProps) {
	const ref = useRef<HTMLDivElement>(null);
	/** `null` tant que le panneau est loin de l'écran. */
	const [themeQuery, setThemeQuery] = useState<string | null>(null);

	const href = `${cardPath}?${themeQuery ?? ""}`;
	const { hasFailed, image } = useShareCard(href, fileName, themeQuery !== null);
	const canShare = image !== null && navigator.canShare?.({ files: [image.file] }) === true;

	useEffect(() => {
		const node = ref.current;
		if (!node) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) setThemeQuery(readThemeQuery());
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
			{children}

			<div className="retro-card">
				{image ? (
					// eslint-disable-next-line @next/next/no-img-element -- blob local, rien à optimiser
					<img src={image.url} alt={alt} width={1080} height={1920} />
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
			<Link href={back.href} className="retro-close mt-4">
				{back.label}
			</Link>
		</div>
	);
}
