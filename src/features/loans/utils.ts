const PARIS_DAY = new Intl.DateTimeFormat("fr-CA", {
	timeZone: "Europe/Paris",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

const PARIS_DATE_LABEL = new Intl.DateTimeFormat("fr-FR", {
	timeZone: "Europe/Paris",
	day: "numeric",
	month: "short",
	year: "numeric",
});

/** En retard à partir du lendemain de l'échéance, heure de Paris. */
export function isLoanLate(dueAt: Date | null, now: Date = new Date()): boolean {
	return dueAt !== null && PARIS_DAY.format(now) > PARIS_DAY.format(dueAt);
}

export const formatLoanDate = (date: Date): string => PARIS_DATE_LABEL.format(date);

export const formatCents = (cents: number): string =>
	`${(cents / 100).toFixed(2).replace(".", ",")} €`;
