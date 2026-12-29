const PARIS_DATE = new Intl.DateTimeFormat("fr-FR", {
	timeZone: "Europe/Paris",
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
});

const PARIS_TIME = new Intl.DateTimeFormat("fr-FR", {
	timeZone: "Europe/Paris",
	hour: "2-digit",
	minute: "2-digit",
});

/**
 * "29/12/2026", quels que soient la langue et le fuseau du serveur ou du
 * navigateur. Convient aussi aux dates d'événement, enregistrées à minuit UTC.
 */
export const formatDate = (date: Date | string): string => PARIS_DATE.format(new Date(date));

/** "18:05", à l'heure de Paris. */
export const formatTimeOfDay = (date: Date | string): string => PARIS_TIME.format(new Date(date));
