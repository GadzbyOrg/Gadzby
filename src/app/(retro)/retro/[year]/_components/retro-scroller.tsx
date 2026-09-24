"use client";

import { useCallback, useState } from "react";

import { SHADES } from "./palette";
import { RetroSection } from "./retro-section";
import type { SectionSpec } from "./sections";

/**
 * Conteneur du défilement. Il ne connaît pas le contenu des sections — celles-ci
 * arrivent déjà rendues depuis le serveur — et se contente de faire glisser le
 * fond et l’encre au fil de la lecture.
 */
export function RetroScroller({ sections }: { sections: SectionSpec[] }) {
	const [activeIndex, setActiveIndex] = useState(0);
	const onEnter = useCallback((index: number) => setActiveIndex(index), []);

	const shade = SHADES[sections[activeIndex]?.shade ?? "ink"];

	return (
		<>
			<div className="retro-field" style={{ backgroundColor: shade.background }} aria-hidden />
			<div className="retro-grain" aria-hidden />

			<main
				className="mx-auto max-w-5xl"
				style={{ color: shade.ink, transition: "color var(--retro-dur) var(--retro-ease)" }}
			>
				{sections.map((section, index) => (
					<RetroSection
						key={section.key}
						index={index}
						total={sections.length}
						label={section.label}
						color={section.shade}
						onEnter={onEnter}
					>
						{section.node}
					</RetroSection>
				))}
			</main>
		</>
	);
}
