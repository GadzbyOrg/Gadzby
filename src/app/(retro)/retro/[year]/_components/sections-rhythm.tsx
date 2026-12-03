import { formatDayLong, hourLabel, weekdayName } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { type Fact, Facts } from "../../../_components/facts";
import { HourBars } from "../../../_components/hour-bars";
import { YearHeatmap } from "../../../_components/year-heatmap";

export function HoursSection({ payload }: { payload: RetroPayload }) {
	const { latest, byHour, peakHour, peakWeekday } = payload.time;

	return (
		<>
			<h2 className="retro-title">
				Surtout le {weekdayName(peakWeekday)}, surtout vers {hourLabel(peakHour)}
			</h2>
			<HourBars byHour={byHour} peakHour={peakHour} />
			{latest && (
				<p className="retro-note">
					Ton achat le plus tardif : {latest.productName ?? "un article"} à{" "}
					<span className="whitespace-nowrap">
						{latest.hour} h {String(latest.minute).padStart(2, "0")}
					</span>
					, le {formatDayLong(latest.date)}.
				</p>
			)}
		</>
	);
}

export function CalendarSection({ payload }: { payload: RetroPayload }) {
	const { calendar, year } = payload;
	const { bestDay, longestGap, longestStreak } = calendar;

	const facts: Fact[] = [
		{ label: "Plus longue série", value: `${longestStreak} jour${longestStreak > 1 ? "s" : ""}` },
		...(longestGap > 0
			? [{ label: "Plus longue pause", value: `${longestGap} jour${longestGap > 1 ? "s" : ""}` }]
			: []),
	];

	return (
		<>
			<h2 className="retro-title">
				{bestDay
					? `Le ${formatDayLong(bestDay.date)}, ta plus grosse journée : ${formatPrice(bestDay.cents)}`
					: "Tes jours de passage"}
			</h2>
			{bestDay && bestDay.topProducts.length > 0 && (
				<p className="retro-note">{bestDay.topProducts.join(", ")}.</p>
			)}
			<YearHeatmap year={year} days={calendar.days} bestDate={bestDay?.date ?? null} />
			<Facts facts={facts} />
		</>
	);
}
