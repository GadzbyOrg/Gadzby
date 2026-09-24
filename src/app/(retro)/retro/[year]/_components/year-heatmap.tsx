import type { RetroDay } from "@/features/retro/types";

interface YearHeatmapProps {
	year: number;
	days: RetroDay[];
}

const WEEKDAY_INITIALS = ["L", "M", "M", "J", "V", "S", "D"];
const INTENSITY_LEVELS = 4;

function formatDay(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * L’année entière en une trame de cases, une par jour.
 *
 * La grille se compresse au lieu de déborder : sur petit écran les cases
 * deviennent minuscules et l’ensemble se lit comme une texture, ce qui reste
 * l’intention — aucune barre de défilement horizontale.
 */
export function YearHeatmap({ year, days }: YearHeatmapProps) {
	const byDate = new Map(days.map((d) => [d.date, d]));
	const maxCents = days.reduce((max, d) => Math.max(max, d.cents), 0);

	const start = new Date(year, 0, 1);
	const end = new Date(year, 11, 31);
	// Décalage pour que la première colonne commence un lundi.
	const leadingBlanks = (start.getDay() + 6) % 7;

	const cells: { key: string; date: string | null; level: number; cents: number }[] = [];

	for (let i = 0; i < leadingBlanks; i += 1) {
		cells.push({ key: `blank-${i}`, date: null, level: 0, cents: 0 });
	}

	for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
		const date = formatDay(d);
		const entry = byDate.get(date);
		const level =
			entry && maxCents > 0 ? Math.max(1, Math.ceil((entry.cents / maxCents) * INTENSITY_LEVELS)) : 0;

		cells.push({ key: date, date, level, cents: entry?.cents ?? 0 });
	}

	const activeDays = days.length;
	// Colonnes explicites en fractions : sans elles, chaque colonne prend la
	// largeur intrinsèque d'une case carrée et les 53 semaines débordent de
	// l'écran sur mobile.
	const weeks = Math.ceil(cells.length / 7);

	return (
		<figure className="m-0 flex items-stretch gap-3">
			{/* Les lignes de la grille sont les jours de la semaine : la légende
			    doit donc les longer verticalement, pas courir sous la trame. */}
			<div
				className="retro-label hidden shrink-0 gap-[2px] text-right sm:grid"
				style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))" }}
				aria-hidden
			>
				{WEEKDAY_INITIALS.map((initial, i) => (
					<span key={`${initial}-${i}`} className="flex items-center justify-end leading-none">
						{initial}
					</span>
				))}
			</div>

			<div
				role="img"
				aria-label={`Calendrier ${year} : ${activeDays} jours avec au moins un achat.`}
				className="grid min-w-0 flex-1 grid-flow-col gap-[2px]"
				style={{
					gridTemplateRows: "repeat(7, auto)",
					gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`,
				}}
			>
				{cells.map((cell) => (
					<span
						key={cell.key}
						aria-hidden
						title={cell.date ?? undefined}
						className="aspect-square rounded-[1px]"
						style={{
							backgroundColor: cell.date ? "currentColor" : "transparent",
							opacity: cell.date ? 0.08 + (cell.level / INTENSITY_LEVELS) * 0.92 : 0,
						}}
					/>
				))}
			</div>
		</figure>
	);
}
