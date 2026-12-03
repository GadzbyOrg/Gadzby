import { describe, expect, it } from "vitest";

import { cadenceLabel, formatDayLong, hourLabel, timesLabel, volumeLabel, weekdayName } from "./format";

describe("timesLabel", () => {
	it("keeps « fois » invariable", () => {
		expect(timesLabel(1)).toBe("1 fois");
		expect(timesLabel(50)).toBe("50 fois");
	});
});

describe("volumeLabel", () => {
	it("shows litres for products sold by volume", () => {
		expect(volumeLabel(12.5, "liter")).toBe("12,5 L");
	});

	it("shows kilos for products sold by weight", () => {
		expect(volumeLabel(3, "kg")).toBe("3 kg");
	});

	it("has nothing to add for unit products", () => {
		expect(volumeLabel(7, "unit")).toBeNull();
	});
});

describe("hourLabel", () => {
	it("formats an hour the French way", () => {
		expect(hourLabel(22)).toBe("22 h");
	});
});

describe("weekdayName", () => {
	it("treats index 0 as Monday", () => {
		expect(weekdayName(0)).toBe("lundi");
		expect(weekdayName(6)).toBe("dimanche");
	});

	it("falls back to Monday for an out-of-range index", () => {
		expect(weekdayName(99)).toBe("lundi");
	});
});

describe("formatDayLong", () => {
	it("drops the leading zero and names the month", () => {
		expect(formatDayLong("2026-03-14")).toBe("14 mars");
		expect(formatDayLong("2026-01-05")).toBe("5 janvier");
	});
});

describe("cadenceLabel", () => {
	it("returns null when there is nothing to describe", () => {
		expect(cadenceLabel(0)).toBeNull();
		expect(cadenceLabel(1)).toBeNull();
	});

	it("describes a weekly-ish rhythm", () => {
		expect(cadenceLabel(52)).toBe("une commande tous les 7 jours");
	});

	it("switches phrasing above one order a day", () => {
		expect(cadenceLabel(730)).toBe("2 commandes par jour");
	});
});

describe("formatDayLong, premier du mois", () => {
	it("writes the first day as an ordinal", () => {
		expect(formatDayLong("2026-05-01")).toBe("1er mai");
		expect(formatDayLong("2026-05-21")).toBe("21 mai");
	});
});
