import type { events } from "@/db/schema/events";

const DAYS_PER_WEEK = 7;
const DAY_KEY_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/;

/** Jour calendaire "YYYY-MM-DD", sans heure ni fuseau. */
export type DayKey = string;

/** Heure de Paris "HH:MM". */
export type TimeKey = string;

type EventRow = typeof events.$inferSelect;

export interface AgendaEvent {
	id: string;
	name: string;
	description: string | null;
	shopName: string;
	/** Nom de fichier, voir `getCoverUrl`. */
	coverImage: string | null;
	type: EventRow["type"];
	status: EventRow["status"];
	startDay: DayKey;
	endDay: DayKey;
	startTime: TimeKey | null;
	endTime: TimeKey | null;
	acompte: number;
	allowSelfRegistration: boolean;
	maxParticipants: number | null;
	participantsCount: number;
	isJoined: boolean;
}

export type RegistrationState =
	| "joined"
	| "joined-started"
	| "joinable"
	| "full"
	| "info";

export const getCoverUrl = (filename: string) => `/api/event-covers/${filename}`;

/** Les dates d'événement sont enregistrées à minuit UTC : leur jour est le jour UTC. */
export function toDayKey(date: Date): DayKey {
	return date.toISOString().slice(0, 10);
}

export function dayKeyToDate(day: DayKey): Date {
	return new Date(`${day}T00:00:00Z`);
}

/** Postgres renvoie "HH:MM:SS" : on ne garde que "HH:MM". */
export function toTimeKey(time: string | null): TimeKey | null {
	return time ? time.slice(0, 5) : null;
}

export function parisToday(now: Date = new Date()): DayKey {
	// La locale suédoise produit directement le format YYYY-MM-DD.
	return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(now);
}

export function addDays(day: DayKey, amount: number): DayKey {
	const date = dayKeyToDate(day);
	return toDayKey(
		new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + amount)),
	);
}

export function isDayKey(value: unknown): value is DayKey {
	if (typeof value !== "string" || !DAY_KEY_PATTERN.test(value)) return false;
	const date = dayKeyToDate(value);
	// Rejette les dates impossibles que JS reporterait au mois suivant (31 février).
	return !Number.isNaN(date.getTime()) && toDayKey(date) === value;
}

/** Lundi de la semaine demandée, ou de la semaine courante si la valeur est invalide. */
export function resolveWeekStart(value: unknown, today: DayKey): DayKey {
	const day = isDayKey(value) ? value : today;
	const daysSinceMonday = (dayKeyToDate(day).getUTCDay() + 6) % DAYS_PER_WEEK;
	return addDays(day, -daysSinceMonday);
}

export function getWeekDays(weekStart: DayKey): DayKey[] {
	return Array.from({ length: DAYS_PER_WEEK }, (_, index) => addDays(weekStart, index));
}

export function getEventsForDay(agendaEvents: AgendaEvent[], day: DayKey): AgendaEvent[] {
	// Ce qui a commencé avant ou n'a pas d'horaire passe en premier.
	const sortKey = (event: AgendaEvent) =>
		event.startDay === day ? (event.startTime ?? "") : "";
	return agendaEvents
		.filter((event) => event.startDay <= day && day <= event.endDay)
		.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export function getRegistrationState(event: AgendaEvent, today: DayKey): RegistrationState {
	if (event.isJoined) return event.status === "OPEN" ? "joined" : "joined-started";

	const isRegistrationOpen =
		event.type === "SHARED_COST" &&
		event.status === "OPEN" &&
		event.allowSelfRegistration &&
		event.endDay >= today;
	if (!isRegistrationOpen) return "info";

	const isFull =
		event.maxParticipants !== null && event.participantsCount >= event.maxParticipants;
	return isFull ? "full" : "joinable";
}

export function formatDay(day: DayKey, options: Intl.DateTimeFormatOptions): string {
	return new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(
		dayKeyToDate(day),
	);
}

/** "20:30" devient "20h30", "20:00" devient "20h". */
export function formatTime(time: string): string {
	const [hours, minutes] = time.split(":");
	return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

/** Horaire à afficher pour un événement sur un jour donné. */
export function getTimeLabel(event: AgendaEvent, day: DayKey): string | null {
	const { startDay, endDay, startTime, endTime } = event;
	if (startDay === endDay) {
		if (!startTime) return null;
		return endTime ? `${formatTime(startTime)} – ${formatTime(endTime)}` : formatTime(startTime);
	}
	if (day === startDay && startTime) return `dès ${formatTime(startTime)}`;
	if (day === endDay && endTime) return `jusqu'à ${formatTime(endTime)}`;
	return null;
}

/** Dates et horaires complets, en toutes lettres. */
export function formatSchedule({ startDay, endDay, startTime, endTime }: AgendaEvent): string {
	const describe = (day: DayKey, time: TimeKey | null) => {
		const date = formatDay(day, {
			weekday: "long",
			day: "numeric",
			month: "long",
			year: "numeric",
		});
		return time ? `${date} à ${formatTime(time)}` : date;
	};

	if (startDay !== endDay) {
		return `du ${describe(startDay, startTime)} au ${describe(endDay, endTime)}`;
	}
	if (startTime && endTime) {
		return `${describe(startDay, null)}, de ${formatTime(startTime)} à ${formatTime(endTime)}`;
	}
	return describe(startDay, startTime);
}
