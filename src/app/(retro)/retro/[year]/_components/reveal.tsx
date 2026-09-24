"use client";

import { useInView } from "motion/react";
import { useRef } from "react";

import { cn } from "@/lib/utils";

interface RevealProps {
	children: React.ReactNode;
	/** Décalage en millisecondes, pour cascader une liste. */
	delay?: number;
	className?: string;
}

/**
 * Révèle son contenu derrière un masque `clip-path` quand il entre à l’écran.
 *
 * Le nœud observé et le nœud masqué sont volontairement distincts : un élément
 * entièrement découpé par `clip-path` est considéré comme non visible par
 * IntersectionObserver, et ne déclencherait donc jamais sa propre apparition.
 * L’enveloppe extérieure n’est jamais découpée et sert de sonde.
 *
 * L’animation elle-même vit dans `retro.css` (`.retro-mask`) : on ne pilote
 * ici qu’un attribut, ce qui laisse la transition au compositeur et rend le
 * respect de `prefers-reduced-motion` purement déclaratif.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
	const ref = useRef<HTMLDivElement>(null);
	const isInView = useInView(ref, { once: true, amount: 0.4 });

	return (
		<div ref={ref} className={className}>
			<div className={cn("retro-mask")} data-shown={isInView} style={{ transitionDelay: `${delay}ms` }}>
				{children}
			</div>
		</div>
	);
}
