import { hoursFromMorning } from "@/features/retro/display";
import { hourLabel } from "@/features/retro/format";

interface HourBarsProps {
	/** 24 valeurs, index = heure. */
	byHour: number[];
	peakHour: number;
}

/** Un repère toutes les six heures, aligné sur le début de chaque quart. */
const AXIS_HOURS = [6, 12, 18, 0];

export function HourBars({ byHour, peakHour }: HourBarsProps) {
	const max = Math.max(1, ...byHour);

	return (
		<>
			<div
				className="retro-hours"
				role="img"
				aria-label={`Achats heure par heure. Le maximum est à ${hourLabel(peakHour)}.`}
			>
				{hoursFromMorning(byHour).map(({ hour, value }) => (
					<span key={hour} data-peak={hour === peakHour} style={{ height: `${(value / max) * 100}%` }} />
				))}
			</div>
			<div className="retro-hours-axis" aria-hidden>
				{AXIS_HOURS.map((hour) => (
					<span key={hour}>{hourLabel(hour)}</span>
				))}
			</div>
		</>
	);
}
