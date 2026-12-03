import type { CSSProperties } from "react";

import { buildMonthRows } from "@/features/retro/display";
import type { RetroDay } from "@/features/retro/types";

interface YearHeatmapProps {
	year: number;
	days: RetroDay[];
	bestDate: string | null;
}

const MONTH_LABELS = [
	"janv.", "févr.", "mars", "avr.", "mai", "juin",
	"juil.", "août", "sept.", "oct.", "nov.", "déc.",
];

/** Part d'accent dans la case. Le niveau 0 a sa propre couleur dans `retro.css`. */
const LEVEL_MIX = ["0%", "38%", "58%", "78%", "100%"];

/** Un mois par ligne, un jour par colonne. */
export function YearHeatmap({ year, days, bestDate }: YearHeatmapProps) {
	return (
		<div
			className="retro-calendar"
			role="img"
			aria-label={`Calendrier ${year} : ${days.length} jours avec au moins un achat.`}
		>
			{buildMonthRows(year, days).map((row) => (
				<div key={row.month} className="retro-month">
					<span>{MONTH_LABELS[row.month]}</span>
					{row.days.map((day) => (
						<i
							key={day.date}
							data-level={day.level}
							data-best={day.date === bestDate}
							style={{ "--level": LEVEL_MIX[day.level] } as CSSProperties}
						/>
					))}
				</div>
			))}
		</div>
	);
}
