"use client";

import { useInView } from "motion/react";
import { useEffect, useId, useRef } from "react";

import { cn } from "@/lib/utils";

interface RetroSectionProps {
	index: number;
	total: number;
	/** Intertitre en petites capitales, au-dessus du contenu. */
	label: string;
	/** Token de la palette rétro appliqué au fond quand la section est active. */
	color: string;
	onEnter: (index: number) => void;
	children: React.ReactNode;
	className?: string;
}

/**
 * Panneau plein écran. Il signale son entrée au conteneur, qui fait glisser la
 * couleur de fond : les sections se fondent l’une dans l’autre au lieu de
 * s’empiler comme des cartes.
 */
export function RetroSection({
	index,
	total,
	label,
	color,
	onEnter,
	children,
	className,
}: RetroSectionProps) {
	const ref = useRef<HTMLElement>(null);
	const isInView = useInView(ref, { amount: 0.5 });
	const headingId = useId();

	useEffect(() => {
		if (isInView) onEnter(index);
	}, [isInView, index, onEnter]);

	return (
		<section
			ref={ref}
			aria-labelledby={headingId}
			data-color={color}
			className={cn("retro-section", className)}
		>
			<header className="mb-8 flex items-baseline justify-between gap-4">
				<h2 id={headingId} className="retro-label">
					{label}
				</h2>
				<span className="retro-label" aria-hidden>
					{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
				</span>
			</header>
			<hr className="retro-rule mb-10" />
			{children}
		</section>
	);
}
