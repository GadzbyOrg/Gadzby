import { cn } from "@/lib/utils";

/*
 * Décor du thème de Noël. Tout est masqué par défaut dans christmas.css : hors
 * saison, le navigateur ne télécharge et n'anime rien.
 */

/** Neige en CSS pur. Le parent doit être positionné. */
export function Snowfall({ className }: { className?: string }) {
	return (
		<div aria-hidden className={cn("christmas-snow", className)}>
			<div className="christmas-snow-far" />
			<div className="christmas-snow-mid" />
			<div className="christmas-snow-near" />
		</div>
	);
}

export function ChristmasTree({ className }: { className?: string }) {
	return <div aria-hidden className={cn("christmas-tree", className)} />;
}

/** Neige posée sur le bord supérieur d'une carte. */
export function SnowCap() {
	return <div aria-hidden className="christmas-snow-cap" />;
}

/** Sol enneigé et sapins, en bas de la page de connexion. */
export function ChristmasScene() {
	return (
		<div aria-hidden className="christmas-scene">
			<Snowfall />
			<ChristmasTree className="bottom-10 left-[17%] w-[clamp(54px,11%,170px)]" />
			<ChristmasTree className="bottom-10 right-[19%] w-[clamp(50px,9%,140px)]" />
			<ChristmasTree className="bottom-8 -left-[2%] w-[clamp(92px,21%,310px)]" />
			<ChristmasTree className="bottom-8 -right-[1%] w-[clamp(84px,18%,270px)]" />
			<div className="christmas-ground" />
		</div>
	);
}

const RIBBONS = [
	{ d: "M160 246V72", width: 26, delay: "0.1s" },
	{ d: "M160 72C130 4 52 2 66 44C74 70 128 74 160 72", width: 18, delay: "0.3s" },
	{ d: "M160 72C190 4 268 2 254 44C246 70 192 74 160 72", width: 18, delay: "0.3s" },
	{ d: "M160 72L112 132", width: 18, delay: "0.5s" },
	{ d: "M160 72L208 132", width: 18, delay: "0.5s" },
] as const;

/**
 * Cadeau qui s'emballe après un achat. Ne bloque pas les clics, et le ruban est
 * noué en moins d'une seconde : certaines caisses déconnectent juste après.
 */
export function GiftAnimation() {
	return (
		<div aria-hidden data-testid="gift-animation" className="christmas-gift">
			<svg viewBox="0 0 320 250">
				<rect x="34" y="92" width="252" height="154" rx="6" fill="#a51a2b" />
				<rect x="22" y="72" width="276" height="42" rx="6" fill="#c9252f" />
				{RIBBONS.map(({ d, width, delay }) => (
					<path
						key={d}
						d={d}
						pathLength={1}
						strokeWidth={width}
						style={{ animationDelay: delay }}
					/>
				))}
				<circle cx="160" cy="72" r="17" fill="#f58a32" />
			</svg>
		</div>
	);
}
