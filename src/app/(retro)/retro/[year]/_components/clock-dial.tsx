interface ClockDialProps {
	/** 24 valeurs, index = heure. */
	byHour: number[];
	peakHour: number;
}

const SIZE = 240;
const CENTER = SIZE / 2;
const INNER_RADIUS = 52;
const OUTER_RADIUS = 112;
const LABEL_OFFSET = 14;
/** Marge autour du cadran : sans elle, les libellés d'heures seraient rognés. */
const PADDING = LABEL_OFFSET + 12;

/**
 * Cadran de 24 heures : chaque rayon est une heure, sa longueur le nombre de
 * passages en caisse. L’heure de pointe est mise en avant.
 */
export function ClockDial({ byHour, peakHour }: ClockDialProps) {
	const max = byHour.reduce((acc, value) => Math.max(acc, value), 0);

	return (
		<svg
			viewBox={`${-PADDING} ${-PADDING} ${SIZE + PADDING * 2} ${SIZE + PADDING * 2}`}
			className="w-full max-w-[min(70vw,18rem)]"
			role="img"
			aria-label={`Répartition des achats sur 24 heures. Heure de pointe : ${peakHour} heures.`}
		>
			<circle
				cx={CENTER}
				cy={CENTER}
				r={INNER_RADIUS}
				fill="none"
				stroke="currentColor"
				strokeOpacity={0.25}
			/>

			{byHour.map((value, hour) => {
				// Minuit en haut du cadran, puis rotation horaire.
				const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2;
				const ratio = max > 0 ? value / max : 0;
				const length = INNER_RADIUS + ratio * (OUTER_RADIUS - INNER_RADIUS);
				const isPeak = hour === peakHour && value > 0;

				return (
					<line
						key={hour}
						x1={CENTER + Math.cos(angle) * INNER_RADIUS}
						y1={CENTER + Math.sin(angle) * INNER_RADIUS}
						x2={CENTER + Math.cos(angle) * length}
						y2={CENTER + Math.sin(angle) * length}
						stroke="currentColor"
						strokeWidth={isPeak ? 6 : 3}
						strokeLinecap="round"
						strokeOpacity={isPeak ? 1 : 0.4}
					/>
				);
			})}

			{[0, 6, 12, 18].map((hour) => {
				const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2;
				return (
					<text
						key={hour}
						x={CENTER + Math.cos(angle) * (OUTER_RADIUS + LABEL_OFFSET)}
						y={CENTER + Math.sin(angle) * (OUTER_RADIUS + LABEL_OFFSET)}
						textAnchor="middle"
						dominantBaseline="middle"
						fill="currentColor"
						fillOpacity={0.55}
						fontSize={11}
						letterSpacing={2}
					>
						{String(hour).padStart(2, "0")}
					</text>
				);
			})}
		</svg>
	);
}
