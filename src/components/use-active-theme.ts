"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
	return () => observer.disconnect();
}

/** Clé du thème affiché, `""` pour Ambre. `null` pendant le rendu serveur. */
export function useActiveTheme(): string | null {
	return useSyncExternalStore(
		subscribe,
		() => document.documentElement.getAttribute("data-theme") ?? "",
		() => null,
	);
}
