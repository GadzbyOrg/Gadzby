import { buildDays, peakIndex } from "./derive";
import type { RetroDay } from "./types";

/** Ventes d'une boquette pendant une heure donnée d'un jour donné. */
export interface SalesSlot {
	/** Jour mural `YYYY-MM-DD`. */
	day: string;
	/** Heure murale 0–23. */
	hour: number;
	/** 0 = lundi … 6 = dimanche. */
	weekday: number;
	cents: number;
	/** Passages en caisse. */
	orders: number;
}

function sumOrders(slots: readonly SalesSlot[], size: number, indexOf: (slot: SalesSlot) => number) {
	const counts = new Array<number>(size).fill(0);
	for (const slot of slots) counts[indexOf(slot)] += slot.orders;
	return counts;
}

export function buildShopTime(slots: readonly SalesSlot[]) {
	const byHour = sumOrders(slots, 24, (slot) => slot.hour);
	const byWeekday = sumOrders(slots, 7, (slot) => slot.weekday);

	return { byHour, peakHour: peakIndex(byHour), peakWeekday: peakIndex(byWeekday) };
}

export function buildShopCalendar(slots: readonly SalesSlot[]) {
	const days = buildDays(slots);
	const bestDay = days.reduce<RetroDay | null>(
		(best, day) => (best === null || day.cents > best.cents ? day : best),
		null,
	);

	return { days, bestDay };
}

export function sellerName({ bucque, prenom }: { bucque: string | null; prenom: string }): string {
	return bucque?.trim() || prenom;
}
