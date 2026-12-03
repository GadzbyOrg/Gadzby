import { describe, expect, it } from "vitest";

import { buildShopCalendar, buildShopTime, sellerName } from "./shop-derive";

const slot = (day: string, hour: number, weekday: number, cents: number, orders: number) => ({
	day,
	hour,
	weekday,
	cents,
	orders,
});

const SLOTS = [
	slot("2026-05-04", 18, 0, 1000, 3),
	slot("2026-05-04", 19, 0, 500, 6),
	slot("2026-05-05", 18, 1, 4000, 4),
];

describe("buildShopTime", () => {
	it("weighs each slot by its number of orders", () => {
		const time = buildShopTime(SLOTS);

		expect(time.byHour[18]).toBe(7);
		expect(time.peakHour).toBe(18);
		expect(time.peakWeekday).toBe(0);
	});
});

describe("buildShopCalendar", () => {
	it("merges the slots of a day and finds the best one", () => {
		const { bestDay, days } = buildShopCalendar(SLOTS);

		expect(days).toEqual([
			{ date: "2026-05-04", cents: 1500, orders: 9 },
			{ date: "2026-05-05", cents: 4000, orders: 4 },
		]);
		expect(bestDay?.date).toBe("2026-05-05");
	});

	it("has no best day without sales", () => {
		expect(buildShopCalendar([])).toEqual({ days: [], bestDay: null });
	});
});

describe("sellerName", () => {
	it("prefers the bucque and falls back to the first name", () => {
		expect(sellerName({ bucque: "Zag", prenom: "Camille" })).toBe("Zag");
		expect(sellerName({ bucque: " ", prenom: "Camille" })).toBe("Camille");
		expect(sellerName({ bucque: null, prenom: "Camille" })).toBe("Camille");
	});
});
