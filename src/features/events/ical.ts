import { addDays, type AgendaEvent, type DayKey } from "./agenda";

const MAX_LINE_BYTES = 75;
const MIDNIGHT = "00:00";

/** Règles d'heure d'été de Paris, exigées par la RFC 5545 pour utiliser TZID. */
const PARIS_TIMEZONE = [
	"BEGIN:VTIMEZONE",
	"TZID:Europe/Paris",
	"BEGIN:DAYLIGHT",
	"TZOFFSETFROM:+0100",
	"TZOFFSETTO:+0200",
	"TZNAME:CEST",
	"DTSTART:19700329T020000",
	"RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
	"END:DAYLIGHT",
	"BEGIN:STANDARD",
	"TZOFFSETFROM:+0200",
	"TZOFFSETTO:+0100",
	"TZNAME:CET",
	"DTSTART:19701025T030000",
	"RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
	"END:STANDARD",
	"END:VTIMEZONE",
];

function escapeText(value: string): string {
	return value
		.replace(/\\/g, "\\\\")
		.replace(/([;,])/g, "\\$1")
		.replace(/\r\n|\r|\n/g, "\\n");
}

/** Plie à 75 octets, sans couper un caractère multi-octets. */
function foldLine(line: string): string {
	const encoder = new TextEncoder();
	const folded: string[] = [];
	let current = "";
	let currentBytes = 0;
	for (const char of line) {
		const charBytes = encoder.encode(char).length;
		if (currentBytes + charBytes > MAX_LINE_BYTES) {
			folded.push(current);
			current = " ";
			currentBytes = 1;
		}
		current += char;
		currentBytes += charBytes;
	}
	return [...folded, current].join("\r\n");
}

const compactDay = (day: DayKey) => day.replaceAll("-", "");
const dateValue = (day: DayKey) => `;VALUE=DATE:${compactDay(day)}`;
const dateTimeValue = (day: DayKey, time: string) =>
	`;TZID=Europe/Paris:${compactDay(day)}T${time.replace(":", "")}00`;

function buildDates(event: AgendaEvent): string[] {
	const { startDay, endDay, startTime, endTime } = event;
	const isSingleDay = startDay === endDay;

	if (!startTime) {
		return [
			`DTSTART${dateValue(startDay)}`,
			// La date de fin est exclusive.
			`DTEND${dateValue(addDays(endDay, 1))}`,
			"TRANSP:TRANSPARENT",
		];
	}

	const start = `DTSTART${dateTimeValue(startDay, startTime)}`;
	if (!endTime) {
		return isSingleDay
			? [start]
			: [start, `DTEND${dateTimeValue(addDays(endDay, 1), MIDNIGHT)}`];
	}

	const endsAfterMidnight = isSingleDay && endTime <= startTime;
	return [start, `DTEND${dateTimeValue(endsAfterMidnight ? addDays(endDay, 1) : endDay, endTime)}`];
}

function buildEvent(event: AgendaEvent, timestamp: string): string[] {
	const description = [
		`Organisé par ${event.shopName}`,
		...(event.isJoined ? ["Inscription confirmée"] : []),
		...(event.description ? ["", event.description] : []),
	].join("\n");

	return [
		"BEGIN:VEVENT",
		`UID:${event.id}@gadzby`,
		`DTSTAMP:${timestamp}`,
		...buildDates(event),
		`SUMMARY:${escapeText(event.name)}`,
		`DESCRIPTION:${escapeText(description)}`,
		"END:VEVENT",
	];
}

export function buildCalendar(
	events: AgendaEvent[],
	{ name, now }: { name: string; now: Date },
): string {
	const timestamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Gadzby//Agenda//FR",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`X-WR-CALNAME:${escapeText(name)}`,
		"REFRESH-INTERVAL;VALUE=DURATION:PT1H",
		"X-PUBLISHED-TTL:PT1H",
		...PARIS_TIMEZONE,
		...events.flatMap((event) => buildEvent(event, timestamp)),
		"END:VCALENDAR",
	];
	return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
