import { describe, expect, it } from "vitest";

import type { AgendaEvent } from "../agenda";
import { buildCalendar } from "../ical";

const NOW = new Date("2026-12-23T10:00:00Z");

const makeEvent = (overrides: Partial<AgendaEvent> = {}): AgendaEvent => ({
	id: "e1",
	name: "Barbecue",
	description: null,
	shopName: "Foyer",
	coverImage: null,
	type: "SHARED_COST",
	status: "OPEN",
	startDay: "2026-12-24",
	endDay: "2026-12-24",
	startTime: null,
	endTime: null,
	acompte: 0,
	allowSelfRegistration: true,
	maxParticipants: null,
	participantsCount: 0,
	isJoined: false,
	...overrides,
});

const build = (overrides: Partial<AgendaEvent> = {}) =>
	buildCalendar([makeEvent(overrides)], { name: "Gadzby", now: NOW });
/** Lignes de l'événement seul, dépliées. */
const eventLines = (ics: string) =>
	ics.split("BEGIN:VEVENT")[1].replace(/\r\n /g, "").split("\r\n");

describe("buildCalendar", () => {
	it("produit un calendrier complet en CRLF", () => {
		const ics = build();
		expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
		expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
		expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
		expect(eventLines(ics)).toContain("UID:e1@gadzby");
		expect(eventLines(ics)).toContain("DTSTAMP:20261223T100000Z");
	});

	it("reste valide sans événement", () => {
		expect(buildCalendar([], { name: "Gadzby", now: NOW })).toContain("END:VCALENDAR");
	});

	it.each<[string, Partial<AgendaEvent>, string, string | null]>([
		["journée entière, fin exclusive", {}, ";VALUE=DATE:20261224", ";VALUE=DATE:20261225"],
		["plusieurs jours", { startDay: "2026-12-30", endDay: "2027-01-02" }, ";VALUE=DATE:20261230", ";VALUE=DATE:20270103"],
		["avec horaires", { startTime: "20:00", endTime: "23:30" }, ";TZID=Europe/Paris:20261224T200000", ";TZID=Europe/Paris:20261224T233000"],
		["après minuit", { startTime: "21:00", endTime: "02:00" }, ";TZID=Europe/Paris:20261224T210000", ";TZID=Europe/Paris:20261225T020000"],
		["sans heure de fin", { startTime: "20:00" }, ";TZID=Europe/Paris:20261224T200000", null],
		["plusieurs jours sans heure de fin", { endDay: "2026-12-26", startTime: "20:00" }, ";TZID=Europe/Paris:20261224T200000", ";TZID=Europe/Paris:20261227T000000"],
		["plusieurs jours, fin plus tôt que le début", { endDay: "2026-12-26", startTime: "20:00", endTime: "10:00" }, ";TZID=Europe/Paris:20261224T200000", ";TZID=Europe/Paris:20261226T100000"],
	])("%s", (_label, overrides, start, end) => {
		const lines = eventLines(build(overrides));
		expect(lines).toContain(`DTSTART${start}`);
		expect(lines.find((line) => line.startsWith("DTEND"))).toBe(end ? `DTEND${end}` : undefined);
	});

	it("échappe le texte et empêche l'injection de lignes", () => {
		const lines = eventLines(build({ name: "A, B; C\\D\r\nATTENDEE:x" }));
		expect(lines).toContain("SUMMARY:A\\, B\\; C\\\\D\\nATTENDEE:x");
		expect(lines).not.toContain("ATTENDEE:x");
	});

	it("plie les lignes à 75 octets sans couper un caractère", () => {
		const name = "Soirée éà🎄 ".repeat(20).trim();
		const ics = build({ name });
		for (const line of ics.split("\r\n")) {
			expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
		}
		expect(eventLines(ics)).toContain(`SUMMARY:${name}`);
	});

	it("signale l'inscription dans la description", () => {
		const description = eventLines(build({ isJoined: true, description: "Au lac" })).find((l) =>
			l.startsWith("DESCRIPTION"),
		);
		expect(description).toBe("DESCRIPTION:Organisé par Foyer\\nInscription confirmée\\n\\nAu lac");
	});
});
