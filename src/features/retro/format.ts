const NUMBER = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

const WEEKDAYS = [
	"lundi",
	"mardi",
	"mercredi",
	"jeudi",
	"vendredi",
	"samedi",
	"dimanche",
] as const;

const MONTHS = [
	"janvier",
	"février",
	"mars",
	"avril",
	"mai",
	"juin",
	"juillet",
	"août",
	"septembre",
	"octobre",
	"novembre",
	"décembre",
] as const;

/**
 * Fréquence : le nombre de fois où le produit est apparu dans un panier.
 *
 * C'est aussi la clé de tri du top 5. Afficher une autre grandeur que celle
 * qui classe donnerait une liste qui paraît mal triée — un produit vu 34 fois
 * ne doit pas s'afficher au-dessus d'un produit vu 40 fois.
 */
export function timesLabel(lines: number): string {
	// « fois » est invariable.
	return `${NUMBER.format(lines)} fois`;
}

/**
 * Volume consommé, pour les produits vendus au litre ou au kilo.
 *
 * Les quantités sont stockées en unités de base : deux pintes valent `1.0`
 * litre. Retourne `null` pour les produits à la pièce, dont le volume n'a
 * rien à raconter de plus que la fréquence.
 */
export function volumeLabel(quantity: number, unit: "unit" | "liter" | "kg"): string | null {
	if (unit === "liter") return `${NUMBER.format(quantity)} L`;
	if (unit === "kg") return `${NUMBER.format(quantity)} kg`;
	return null;
}

export function hourLabel(hour: number): string {
	return `${hour} h`;
}

/** Index 0 = lundi, comme partout dans la rétro. */
export function weekdayName(index: number): string {
	return WEEKDAYS[index] ?? WEEKDAYS[0];
}

/** `2026-03-14` → `14 mars`. */
export function formatDayLong(isoDate: string): string {
	const [, month, day] = isoDate.split("-");
	const monthName = MONTHS[Number(month) - 1];
	const dayNumber = Number(day);
	return `${dayNumber === 1 ? "1er" : dayNumber} ${monthName}`;
}

/**
 * « une commande tous les N jours ». Retourne `null` quand la cadence n'a pas
 * de sens à annoncer (moins de deux commandes sur l'année).
 */
export function cadenceLabel(orderCount: number, daysInYear = 365): string | null {
	if (orderCount < 2) return null;

	const everyNDays = daysInYear / orderCount;
	if (everyNDays < 1) {
		const perDay = orderCount / daysInYear;
		return `${NUMBER.format(perDay)} commande${perDay >= 2 ? "s" : ""} par jour`;
	}

	return `une commande tous les ${NUMBER.format(everyNDays)} jours`;
}
