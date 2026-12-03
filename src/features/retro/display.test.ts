import { describe, expect, it } from "vitest";

import { buildMonthRows, groupShops, hoursFromMorning, ordinalLabel, yearLabel } from "./display";
import type { RetroShop } from "./types";

const shop = (name: string, orders: number): RetroShop => ({
	shopId: name,
	name,
	orders,
	cents: orders * 100,
	firstVisit: "2026-04-26",
});

describe("ordinalLabel", () => {
	it("writes French ordinals", () => {
		expect(ordinalLabel(1)).toBe("1er");
		expect(ordinalLabel(2)).toBe("2e");
		expect(ordinalLabel(51)).toBe("51e");
	});
});

describe("yearLabel", () => {
	it("names the campus", () => {
		expect(yearLabel(2026, "Metz")).toBe("année 2026 à Metz");
	});

	it("falls back when no campus name is configured", () => {
		expect(yearLabel(2026, " ")).toBe("année 2026 en boquette");
	});
});

describe("groupShops", () => {
	it("keeps every shop when they fit", () => {
		const result = groupShops([shop("BR", 5), shop("Foy'ss", 2)], 4);
		expect(result).toEqual({ top: [shop("BR", 5), shop("Foy'ss", 2)], rest: null });
	});

	it("sorts by orders and sums the remaining shops", () => {
		const result = groupShops([shop("A", 1), shop("B", 9), shop("C", 4), shop("D", 2)], 2);
		expect(result.top.map((s) => s.name)).toEqual(["B", "C"]);
		expect(result.rest).toEqual({ count: 2, orders: 3 });
	});

	it("does not replace a single leftover shop with a group of one", () => {
		const result = groupShops([shop("A", 3), shop("B", 2), shop("C", 1)], 2);
		expect(result.top).toHaveLength(3);
		expect(result.rest).toBeNull();
	});
});

describe("hoursFromMorning", () => {
	it("starts at 6 h so that the night stays in one piece", () => {
		const byHour = Array.from({ length: 24 }, (_, hour) => hour * 10);
		const result = hoursFromMorning(byHour);
		expect(result).toHaveLength(24);
		expect(result[0]).toEqual({ hour: 6, value: 60 });
		expect(result[23]).toEqual({ hour: 5, value: 50 });
	});
});

describe("buildMonthRows", () => {
	it("gives each month its real number of days", () => {
		expect(buildMonthRows(2026, []).map((m) => m.days.length)).toEqual([
			31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
		]);
		expect(buildMonthRows(2028, [])[1].days).toHaveLength(29);
	});

	it("scales intensity from 0 (nothing) to 4 (busiest day)", () => {
		const rows = buildMonthRows(2026, [
			{ date: "2026-04-26", cents: 1, orders: 1 },
			{ date: "2026-09-18", cents: 2657, orders: 9 },
		]);
		expect(rows[3].days[25]).toEqual({ date: "2026-04-26", level: 1 });
		expect(rows[8].days[17]).toEqual({ date: "2026-09-18", level: 4 });
		expect(rows[0].days[0].level).toBe(0);
	});
});
