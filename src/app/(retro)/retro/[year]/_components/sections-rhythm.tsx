import { formatDayLong, hourLabel, weekdayName } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { ClockDial } from "./clock-dial";
import { CountUp } from "./count-up";
import { Reveal } from "./reveal";
import { YearHeatmap } from "./year-heatmap";

export function HoursSection({ payload }: { payload: RetroPayload }) {
	const { time } = payload;

	return (
		<div className="grid items-center gap-10 sm:grid-cols-2">
			<div className="space-y-6">
				<Reveal>
					<p className="retro-display">{hourLabel(time.peakHour)}</p>
				</Reveal>
				<Reveal delay={150}>
					<p className="max-w-prose text-lg opacity-75">
						C’est ton heure. Et le {weekdayName(time.peakWeekday)} est ton jour.
					</p>
				</Reveal>
				{time.latest && (
					<Reveal delay={280}>
						<p className="max-w-prose text-lg opacity-75">
							Ta commande la plus tardive : <strong>{time.latest.hour}h
							{String(time.latest.minute).padStart(2, "0")}</strong>, le{" "}
							{formatDayLong(time.latest.date)}
							{time.latest.productName ? <>, un {time.latest.productName}</> : null}. On ne juge
							pas.
						</p>
					</Reveal>
				)}
			</div>
			<Reveal delay={200} className="flex justify-center">
				<ClockDial byHour={time.byHour} peakHour={time.peakHour} />
			</Reveal>
		</div>
	);
}

export function CalendarSection({ payload }: { payload: RetroPayload }) {
	const { calendar, year } = payload;

	return (
		<div className="space-y-10">
			<Reveal>
				<YearHeatmap year={year} days={calendar.days} />
			</Reveal>
			<div className="grid gap-8 sm:grid-cols-2">
				<Reveal delay={150}>
					<p className="retro-headline">
						<CountUp value={calendar.longestStreak} /> jours d’affilée
					</p>
					<p className="mt-2 text-lg opacity-75">
						{calendar.longestStreakStart
							? `Ta plus longue série, à partir du ${formatDayLong(calendar.longestStreakStart)}.`
							: "Ta plus longue série de l’année."}
					</p>
				</Reveal>
				<Reveal delay={280}>
					<p className="retro-headline">
						<CountUp value={calendar.longestGap} /> jours de disette
					</p>
					<p className="mt-2 text-lg opacity-75">
						Ta plus longue absence entre deux passages. Les vacances, sans doute.
					</p>
				</Reveal>
			</div>
		</div>
	);
}

export function BestDaySection({ payload }: { payload: RetroPayload }) {
	const best = payload.calendar.bestDay;
	if (!best) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">Le jour record</p>
			</Reveal>
			<Reveal delay={120}>
				<p className="retro-display">{formatDayLong(best.date)}</p>
			</Reveal>
			<Reveal delay={260}>
				<p className="max-w-prose text-lg opacity-75">
					<strong>{formatPrice(best.cents)}</strong> en une seule journée.
					{best.topProducts.length > 0 ? (
						<> Au menu : {best.topProducts.join(", ")}.</>
					) : null}
				</p>
			</Reveal>
		</div>
	);
}
