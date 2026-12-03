import type { OrderPulse } from "./queries";
import type { RetroCalendar, RetroDay, RetroShop, RetroTime } from "./types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Écart en jours entre deux jours muraux `YYYY-MM-DD`.
 *
 * Les deux bornes sont construites à midi : un changement d'heure ferait durer
 * la journée 23 ou 25 heures, et un arrondi depuis minuit pourrait alors
 * renvoyer 0 ou 2 au lieu de 1.
 */
function daysBetween(from: string, to: string): number {
	const a = new Date(`${from}T12:00:00`).getTime();
	const b = new Date(`${to}T12:00:00`).getTime();
	return Math.round((b - a) / MS_PER_DAY);
}

/** Index de la plus grande valeur ; la première en cas d'égalité. */
export function peakIndex(counts: readonly number[]): number {
	return counts.reduce((best, value, i) => (value > counts[best] ? i : best), 0);
}

export function buildTime(pulses: readonly OrderPulse[]): RetroTime {
	const byHour = new Array<number>(24).fill(0);
	const byWeekday = new Array<number>(7).fill(0);

	for (const pulse of pulses) {
		byHour[pulse.hour] += 1;
		byWeekday[pulse.weekday] += 1;
	}

	return {
		byHour,
		byWeekday,
		peakHour: peakIndex(byHour),
		peakWeekday: peakIndex(byWeekday),
		latest: null,
	};
}

export function buildShops(pulses: readonly OrderPulse[]): RetroShop[] {
	const byShop = new Map<string, RetroShop>();

	for (const pulse of pulses) {
		if (!pulse.shopId) continue;

		const existing = byShop.get(pulse.shopId);
		if (!existing) {
			byShop.set(pulse.shopId, {
				shopId: pulse.shopId,
				name: pulse.shopName ?? "Inconnue",
				cents: pulse.cents,
				orders: 1,
				firstVisit: pulse.day,
			});
			continue;
		}

		// Immuable : on remplace l'entrée au lieu de muter celle déjà stockée.
		byShop.set(pulse.shopId, {
			...existing,
			cents: existing.cents + pulse.cents,
			orders: existing.orders + 1,
			firstVisit: pulse.day < existing.firstVisit ? pulse.day : existing.firstVisit,
		});
	}

	return [...byShop.values()].sort((a, b) => b.cents - a.cents);
}

/** Jours distincts où au moins un achat a eu lieu, agrégés et triés. */
export function buildDays(
	pulses: readonly { day: string; cents: number; orders?: number }[],
): RetroDay[] {
	const byDay = new Map<string, RetroDay>();

	for (const pulse of pulses) {
		const existing = byDay.get(pulse.day);
		byDay.set(
			pulse.day,
			existing
				? { ...existing, cents: existing.cents + pulse.cents, orders: existing.orders + (pulse.orders ?? 1) }
				: { date: pulse.day, cents: pulse.cents, orders: pulse.orders ?? 1 },
		);
	}

	return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

interface StreakResult {
	longestStreak: number;
	longestStreakStart: string | null;
	longestGap: number;
}

/**
 * Plus longue série de jours consécutifs avec achat, et plus longue disette.
 *
 * La disette se mesure entre le premier et le dernier jour d'activité : la
 * calculer sur l'année entière punirait injustement quelqu'un dont la rétro
 * est générée en cours d'année, ou qui a rejoint l'école en septembre.
 */
export function computeStreaks(days: readonly RetroDay[]): StreakResult {
	if (days.length === 0) {
		return { longestStreak: 0, longestStreakStart: null, longestGap: 0 };
	}

	let longestStreak = 1;
	let longestStreakStart = days[0].date;
	let currentStreak = 1;
	let currentStart = days[0].date;
	let longestGap = 0;

	for (let i = 1; i < days.length; i += 1) {
		const delta = daysBetween(days[i - 1].date, days[i].date);

		if (delta === 1) {
			currentStreak += 1;
		} else {
			longestGap = Math.max(longestGap, delta - 1);
			currentStreak = 1;
			currentStart = days[i].date;
		}

		if (currentStreak > longestStreak) {
			longestStreak = currentStreak;
			longestStreakStart = currentStart;
		}
	}

	return { longestStreak, longestStreakStart, longestGap };
}

export function buildCalendar(pulses: readonly OrderPulse[]): RetroCalendar {
	const days = buildDays(pulses);
	const { longestStreak, longestStreakStart, longestGap } = computeStreaks(days);

	const best = days.reduce<RetroDay | null>(
		(champion, day) => (champion === null || day.cents > champion.cents ? day : champion),
		null,
	);

	return {
		days,
		longestStreak,
		longestStreakStart,
		longestGap,
		bestDay: best ? { date: best.date, cents: best.cents, topProducts: [] } : null,
	};
}

/**
 * Percentile au sein de la proms : part des pairs ayant strictement moins
 * dépensé. Les ex æquo partagent donc la même position.
 */
export function computeRank(
	ranking: readonly { userId: string; cents: number }[],
	userId: string,
): { percentile: number; position: number; cohortSize: number } | null {
	const cohortSize = ranking.length;
	const mine = ranking.find((r) => r.userId === userId);
	if (!mine || cohortSize === 0) return null;

	const strictlyBelow = ranking.filter((r) => r.cents < mine.cents).length;
	const strictlyAbove = ranking.filter((r) => r.cents > mine.cents).length;

	return {
		percentile: Math.round((strictlyBelow / cohortSize) * 100),
		position: strictlyAbove + 1,
		cohortSize,
	};
}
