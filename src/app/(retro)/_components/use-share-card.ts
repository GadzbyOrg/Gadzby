"use client";

import { useEffect, useState } from "react";

interface ShareCard {
	href: string;
	/** `null` si l'image n'a pas pu être générée. */
	image: { file: File; url: string } | null;
}

/**
 * Charge l'image avant que l'utilisateur ne touche « Partager » : Safari refuse
 * `navigator.share` si un appel réseau s'intercale entre le geste et l'appel.
 */
export function useShareCard(href: string, fileName: string, isEnabled: boolean) {
	const [card, setCard] = useState<ShareCard | null>(null);

	useEffect(() => {
		if (!isEnabled) return;

		const controller = new AbortController();
		let url: string | null = null;

		const load = async () => {
			try {
				const response = await fetch(href, { signal: controller.signal });
				if (!response.ok) throw new Error(`HTTP ${response.status}`);
				const blob = await response.blob();
				if (controller.signal.aborted) return;
				url = URL.createObjectURL(blob);
				setCard({ href, image: { file: new File([blob], fileName, { type: "image/png" }), url } });
			} catch {
				// L'échec est rendu à l'écran par le panneau de partage.
				if (!controller.signal.aborted) setCard({ href, image: null });
			}
		};
		void load();

		return () => {
			controller.abort();
			if (url) URL.revokeObjectURL(url);
		};
	}, [href, fileName, isEnabled]);

	// Une image chargée pour une autre année ne doit jamais être partagée.
	const current = card?.href === href ? card : null;
	return { image: current?.image ?? null, hasFailed: current !== null && current.image === null };
}
