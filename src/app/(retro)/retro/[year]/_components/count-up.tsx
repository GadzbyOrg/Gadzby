"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

interface CountUpProps {
	/** Valeur finale. En centimes si `format` vaut `money`. */
	value: number;
	format?: "money" | "number";
	durationMs?: number;
	className?: string;
}

const MONEY = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const NUMBER = new Intl.NumberFormat("fr-FR");

const formatMoney = (value: number) => MONEY.format(Math.round(value) / 100);
const formatNumber = (value: number) => NUMBER.format(Math.round(value));

/**
 * Compteur qui s’anime à l’entrée à l’écran.
 *
 * Le décompte écrit directement dans le nœud DOM plutôt que de passer par un
 * état React : à soixante images par seconde, re-rendre l’arbre à chaque
 * image coûterait bien plus cher que l’animation elle-même.
 *
 * La valeur finale est déjà rendue côté serveur : sans JavaScript, ou avec
 * `prefers-reduced-motion`, le chiffre est simplement là.
 */
export function CountUp({ value, format = "number", durationMs = 1600, className }: CountUpProps) {
	const ref = useRef<HTMLSpanElement>(null);
	const isInView = useInView(ref, { once: true, amount: 0.6 });
	const prefersReducedMotion = useReducedMotion();
	const formatter = format === "money" ? formatMoney : formatNumber;

	useEffect(() => {
		const node = ref.current;
		if (!node || !isInView || prefersReducedMotion) return;

		const controls = animate(0, value, {
			duration: durationMs / 1000,
			ease: [0.16, 1, 0.3, 1],
			onUpdate: (latest) => {
				node.textContent = formatter(latest);
			},
		});

		return () => {
			controls.stop();
			node.textContent = formatter(value);
		};
	}, [isInView, prefersReducedMotion, value, durationMs, formatter]);

	return (
		<span ref={ref} className={className}>
			{formatter(value)}
		</span>
	);
}
