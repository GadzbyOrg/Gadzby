import { describe, expect, it } from "vitest";

import {
	addDays,
	type AgendaEvent,
	formatSchedule,
	formatTime,
	getEventsForDay,
	getRegistrationState,
	getTimeLabel,
	getWeekDays,
	parisToday,
	resolveWeekStart,
	toDayKey,
} from "../agenda";

const TODAY = "2026-12-23"; // mercredi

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

describe("resolveWeekStart", () => {
	it.each([
		["2026-12-21", "2026-12-21"], // lundi
		["2026-12-27", "2026-12-21"], // dimanche
		["2027-01-01", "2026-12-28"], // passage d'année
	])("ramène %s au lundi %s", (day, monday) => {
		expect(resolveWeekStart(day, TODAY)).toBe(monday);
	});

	it.each([
		undefined,
		"",
		"demain",
		"2026-02-31",
		"2026-13-01",
		"0000-01-01",
		["2026-01-05", "2026-01-12"],
	])("retombe sur la semaine courante pour %j", (value) => {
		expect(resolveWeekStart(value, TODAY)).toBe("2026-12-21");
	});
});

describe("jours", () => {
	it("liste les 7 jours à cheval sur deux années", () => {
		const days = getWeekDays("2026-12-28");
		expect(days).toHaveLength(7);
		expect(days[6]).toBe("2027-01-03");
	});

	it("ne dérive pas au changement d'heure", () => {
		expect(addDays("2026-03-23", 7)).toBe("2026-03-30");
	});

	it("utilise le jour UTC d'un événement", () => {
		expect(toDayKey(new Date("2026-12-24T00:00:00Z"))).toBe("2026-12-24");
	});

	it("calcule aujourd'hui à Paris, hiver comme été", () => {
		expect(parisToday(new Date("2026-12-22T23:30:00Z"))).toBe("2026-12-23");
		expect(parisToday(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
		expect(parisToday(new Date("2026-12-22T22:30:00Z"))).toBe("2026-12-22");
	});
});

describe("horaires", () => {
	const multiDay = { startDay: "2026-12-30", endDay: "2027-01-02" };

	it.each([
		["20:00", "20h"],
		["20:30:00", "20h30"],
		["08:05", "8h05"],
		["00:00", "0h"],
	])("formate %s en %s", (time, expected) => {
		expect(formatTime(time)).toBe(expected);
	});

	it.each<[Partial<AgendaEvent>, string]>([
		[{}, "jeudi 24 décembre 2026"],
		[{ startTime: "20:00" }, "jeudi 24 décembre 2026 à 20h"],
		[{ startTime: "20:00", endTime: "02:00" }, "jeudi 24 décembre 2026, de 20h à 2h"],
		[multiDay, "du mercredi 30 décembre 2026 au samedi 2 janvier 2027"],
		[
			{ ...multiDay, startTime: "18:00", endTime: "14:30" },
			"du mercredi 30 décembre 2026 à 18h au samedi 2 janvier 2027 à 14h30",
		],
	])("décrit les dates de %j", (overrides, expected) => {
		expect(formatSchedule(makeEvent(overrides))).toBe(expected);
	});

	it.each<[string, Partial<AgendaEvent>, string, string | null]>([
		["sans horaire", {}, "2026-12-24", null],
		["début seul", { startTime: "20:00" }, "2026-12-24", "20h"],
		["un jour", { startTime: "20:00", endTime: "23:00" }, "2026-12-24", "20h – 23h"],
		["premier jour", { ...multiDay, startTime: "18:00", endTime: "14:00" }, "2026-12-30", "dès 18h"],
		["jour intermédiaire", { ...multiDay, startTime: "18:00", endTime: "14:00" }, "2026-12-31", null],
		["dernier jour", { ...multiDay, startTime: "18:00", endTime: "14:00" }, "2027-01-02", "jusqu'à 14h"],
	])("affiche l'horaire du jour : %s", (_label, overrides, day, expected) => {
		expect(getTimeLabel(makeEvent(overrides), day)).toBe(expected);
	});
});

describe("getEventsForDay", () => {
	it("répète un événement sur chaque jour couvert", () => {
		const event = makeEvent({ startDay: "2026-12-26", endDay: "2026-12-29" });
		const covered = [...getWeekDays("2026-12-21"), ...getWeekDays("2026-12-28")].filter(
			(day) => getEventsForDay([event], day).length > 0,
		);
		expect(covered).toEqual(["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"]);
	});
});

describe("ordre dans la journée", () => {
	it("place les événements en cours et sans horaire avant ceux du jour, triés par heure", () => {
		const events = [
			makeEvent({ id: "soir", startTime: "20:00" }),
			makeEvent({ id: "matin", startTime: "09:00" }),
			makeEvent({ id: "journee" }),
			makeEvent({ id: "commence-hier", startDay: "2026-12-23", startTime: "22:00" }),
		];
		expect(getEventsForDay(events, "2026-12-24").map((e) => e.id)).toEqual([
			"journee",
			"commence-hier",
			"matin",
			"soir",
		]);
	});
});

describe("getRegistrationState", () => {
	it.each<[string, Partial<AgendaEvent>, string]>([
		["ouvert", {}, "joinable"],
		["aujourd'hui", { startDay: TODAY, endDay: TODAY }, "joinable"],
		["plusieurs jours, encore en cours", { startDay: "2026-12-20", endDay: TODAY }, "joinable"],
		["inscrit", { isJoined: true }, "joined"],
		["inscrit et complet", { isJoined: true, maxParticipants: 1, participantsCount: 1 }, "joined"],
		["inscrit et démarré", { isJoined: true, status: "STARTED" }, "joined-started"],
		["complet", { maxParticipants: 2, participantsCount: 2 }, "full"],
		["démarré", { status: "STARTED" }, "info"],
		["commercial", { type: "COMMERCIAL" }, "info"],
		["sans auto-inscription", { allowSelfRegistration: false }, "info"],
		["passé", { startDay: "2026-12-22", endDay: "2026-12-22" }, "info"],
	])("%s", (_label, overrides, expected) => {
		expect(getRegistrationState(makeEvent(overrides), TODAY)).toBe(expected);
	});
});
