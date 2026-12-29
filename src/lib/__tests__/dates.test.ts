import { describe, expect, it } from "vitest";

import { formatDate, formatTimeOfDay } from "../dates";

describe("formatDate", () => {
	it("affiche le jour avant le mois", () => {
		expect(formatDate(new Date("2026-12-29T12:00:00Z"))).toBe("29/12/2026");
	});

	it("garde le jour d'un événement enregistré à minuit UTC", () => {
		expect(formatDate(new Date("2026-12-29T00:00:00Z"))).toBe("29/12/2026");
		expect(formatDate(new Date("2026-07-14T00:00:00Z"))).toBe("14/07/2026");
	});

	it("utilise le jour de Paris en fin de soirée", () => {
		expect(formatDate(new Date("2026-12-31T23:30:00Z"))).toBe("01/01/2027");
	});

	it("accepte une date sérialisée", () => {
		expect(formatDate("2026-12-29T12:00:00.000Z")).toBe("29/12/2026");
	});
});

describe("formatTimeOfDay", () => {
	it("affiche l'heure de Paris, en été comme en hiver", () => {
		expect(formatTimeOfDay(new Date("2026-12-29T17:05:00Z"))).toBe("18:05");
		expect(formatTimeOfDay(new Date("2026-07-14T17:05:00Z"))).toBe("19:05");
	});
});
