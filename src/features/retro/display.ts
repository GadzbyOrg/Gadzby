import type { RetroDay, RetroShop } from "./types";

const MONTHS_IN_YEAR = 12;
const HOURS_IN_DAY = 24;
const FIRST_HOUR = 6;
const INTENSITY_LEVELS = 4;

/** `1` → `1er`, `51` → `51e`. */
export function ordinalLabel(position: number): string {
	return position === 1 ? "1er" : `${position}e`;
}

/** Le nom du tabagn'ss vient des réglages ; il peut ne pas être renseigné. */
export function yearLabel(year: number, campusName: string): string {
	const campus = campusName.trim();
	return campus ? `année ${year} à ${campus}` : `année ${year} en boquette`;
}

export interface GroupedShops {
	top: RetroShop[];
	rest: { count: number; orders: number } | null;
}

/**
 * Garde les boquettes les plus fréquentées et additionne les autres. Une seule
 * boquette restante est affichée telle quelle : « 1 autre » prendrait la même
 * place que son nom.
 */
export function groupShops(shops: readonly RetroShop[], max: number): GroupedShops {
	const sorted = [...shops].sort((a, b) => b.orders - a.orders);
	if (sorted.length <= max + 1) return { top: sorted, rest: null };

	const rest = sorted.slice(max);
	return {
		top: sorted.slice(0, max),
		rest: { count: rest.length, orders: rest.reduce((sum, s) => sum + s.orders, 0) },
	};
}

/** La journée commence à 6 h : une soirée qui passe minuit reste d'un bloc. */
export function hoursFromMorning(byHour: readonly number[]): { hour: number; value: number }[] {
	return Array.from({ length: HOURS_IN_DAY }, (_, i) => {
		const hour = (i + FIRST_HOUR) % HOURS_IN_DAY;
		return { hour, value: byHour[hour] ?? 0 };
	});
}

export interface MonthRow {
	/** 0 = janvier. */
	month: number;
	days: { date: string; level: number }[];
}

/**
 * Une ligne par mois. Trente et une colonnes tiennent sur un téléphone, là où
 * les cinquante-deux semaines d'un calendrier à la GitHub deviennent illisibles.
 *
 * L'intensité suit la racine carrée du montant : une seule grosse journée
 * écraserait sinon toutes les autres au niveau le plus pâle.
 */
export function buildMonthRows(year: number, days: readonly RetroDay[]): MonthRow[] {
	const centsByDate = new Map(days.map((day) => [day.date, day.cents]));
	const max = days.reduce((acc, day) => Math.max(acc, day.cents), 0);

	const levelOf = (cents: number | undefined): number => {
		if (cents === undefined) return 0;
		if (max === 0) return 1;
		return Math.max(1, Math.ceil(Math.sqrt(cents / max) * INTENSITY_LEVELS));
	};

	return Array.from({ length: MONTHS_IN_YEAR }, (_, month) => {
		const dayCount = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
		return {
			month,
			days: Array.from({ length: dayCount }, (_, i) => {
				const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
				return { date, level: levelOf(centsByDate.get(date)) };
			}),
		};
	});
}
