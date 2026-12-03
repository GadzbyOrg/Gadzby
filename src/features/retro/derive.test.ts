import { describe, expect, it } from "vitest";

import {
	buildCalendar,
	buildDays,
	buildShops,
	buildTime,
	computeRank,
	computeStreaks,
} from "./derive";
import type { OrderPulse } from "./queries";

function pulse(overrides: Partial<OrderPulse> = {}): OrderPulse {
	return {
		shopId: "shop-a",
		shopName: "La Boquette",
		day: "2026-01-05",
		hour: 22,
		weekday: 0,
		cents: 500,
		lines: 1,
		...overrides,
	};
}

describe("buildTime", () => {
	it("counts orders per hour and per weekday", () => {
		const result = buildTime([
			pulse({ hour: 22, weekday: 0 }),
			pulse({ hour: 22, weekday: 0 }),
			pulse({ hour: 12, weekday: 1 }),
		]);

		expect(result.byHour[22]).toBe(2);
		expect(result.byHour[12]).toBe(1);
		expect(result.byWeekday[0]).toBe(2);
		expect(result.byWeekday[1]).toBe(1);
		expect(result.peakHour).toBe(22);
		expect(result.peakWeekday).toBe(0);
	});

	it("keeps midnight in its own bucket rather than folding it into the evening", () => {
		const result = buildTime([pulse({ hour: 0 }), pulse({ hour: 0 }), pulse({ hour: 23 })]);
		expect(result.byHour[0]).toBe(2);
		expect(result.peakHour).toBe(0);
	});

	it("returns zeroed arrays when there is no activity", () => {
		const result = buildTime([]);
		expect(result.byHour).toHaveLength(24);
		expect(result.byHour.every((v) => v === 0)).toBe(true);
		expect(result.byWeekday.every((v) => v === 0)).toBe(true);
	});
});

describe("buildShops", () => {
	it("aggregates spend and orders per shop, keeping the earliest visit", () => {
		const result = buildShops([
			pulse({ shopId: "b", shopName: "Boquette B", day: "2026-03-10", cents: 400 }),
			pulse({ shopId: "a", shopName: "Boquette A", day: "2026-02-01", cents: 100 }),
			pulse({ shopId: "a", shopName: "Boquette A", day: "2026-05-20", cents: 900 }),
		]);

		expect(result).toHaveLength(2);
		// Trié par dépense décroissante
		expect(result[0].shopId).toBe("a");
		expect(result[0].cents).toBe(1000);
		expect(result[0].orders).toBe(2);
		expect(result[0].firstVisit).toBe("2026-02-01");
	});

	it("ignores pulses with no shop (topups, transfers)", () => {
		expect(buildShops([pulse({ shopId: null, shopName: null })])).toEqual([]);
	});
});

describe("buildDays", () => {
	it("merges several orders on the same day", () => {
		const days = buildDays([
			pulse({ day: "2026-01-05", cents: 300 }),
			pulse({ day: "2026-01-05", cents: 700 }),
			pulse({ day: "2026-01-07", cents: 200 }),
		]);

		expect(days).toEqual([
			{ date: "2026-01-05", cents: 1000, orders: 2 },
			{ date: "2026-01-07", cents: 200, orders: 1 },
		]);
	});
});

describe("computeStreaks", () => {
	const day = (date: string) => ({ date, cents: 100, orders: 1 });

	it("returns zeros for an empty year", () => {
		expect(computeStreaks([])).toEqual({
			longestStreak: 0,
			longestStreakStart: null,
			longestGap: 0,
		});
	});

	it("counts a single active day as a streak of one", () => {
		const result = computeStreaks([day("2026-01-05")]);
		expect(result.longestStreak).toBe(1);
		expect(result.longestStreakStart).toBe("2026-01-05");
		expect(result.longestGap).toBe(0);
	});

	it("finds the longest run of consecutive days and where it starts", () => {
		const result = computeStreaks([
			day("2026-01-01"),
			day("2026-01-02"),
			day("2026-01-10"),
			day("2026-01-11"),
			day("2026-01-12"),
		]);

		expect(result.longestStreak).toBe(3);
		expect(result.longestStreakStart).toBe("2026-01-10");
	});

	it("measures the longest gap between two active days", () => {
		const result = computeStreaks([day("2026-01-01"), day("2026-01-05"), day("2026-01-06")]);
		expect(result.longestGap).toBe(3);
	});

	it("handles a streak spanning a month boundary", () => {
		const result = computeStreaks([day("2026-01-30"), day("2026-01-31"), day("2026-02-01")]);
		expect(result.longestStreak).toBe(3);
	});

	it("handles a streak spanning a leap day", () => {
		const result = computeStreaks([day("2024-02-28"), day("2024-02-29"), day("2024-03-01")]);
		expect(result.longestStreak).toBe(3);
	});

	it("handles a streak spanning the spring DST change", () => {
		// Nuit du 28 au 29 mars 2026 en Europe : la journée ne dure que 23 h.
		const result = computeStreaks([day("2026-03-28"), day("2026-03-29"), day("2026-03-30")]);
		expect(result.longestStreak).toBe(3);
		expect(result.longestGap).toBe(0);
	});

	it("handles a streak spanning the autumn DST change", () => {
		// Nuit du 24 au 25 octobre 2026 : la journée dure 25 h.
		const result = computeStreaks([day("2026-10-24"), day("2026-10-25"), day("2026-10-26")]);
		expect(result.longestStreak).toBe(3);
		expect(result.longestGap).toBe(0);
	});
});

describe("buildCalendar", () => {
	it("picks the highest-spending day as the record day", () => {
		const calendar = buildCalendar([
			pulse({ day: "2026-01-05", cents: 300 }),
			pulse({ day: "2026-01-06", cents: 4260 }),
			pulse({ day: "2026-01-07", cents: 800 }),
		]);

		expect(calendar.bestDay).toEqual({ date: "2026-01-06", cents: 4260, topProducts: [] });
		expect(calendar.longestStreak).toBe(3);
	});

	it("has no record day when nothing was bought", () => {
		expect(buildCalendar([]).bestDay).toBeNull();
	});
});

describe("computeRank", () => {
	const ranking = [
		{ userId: "a", cents: 5000 },
		{ userId: "b", cents: 3000 },
		{ userId: "c", cents: 3000 },
		{ userId: "d", cents: 1000 },
	];

	it("puts the top spender at position 1", () => {
		expect(computeRank(ranking, "a")).toEqual({ percentile: 75, position: 1, cohortSize: 4 });
	});

	it("gives tied users the same position and percentile", () => {
		expect(computeRank(ranking, "b")).toEqual(computeRank(ranking, "c"));
		expect(computeRank(ranking, "b")?.position).toBe(2);
	});

	it("returns null for someone absent from the cohort", () => {
		expect(computeRank(ranking, "ghost")).toBeNull();
	});

	it("returns null for an empty cohort", () => {
		expect(computeRank([], "a")).toBeNull();
	});
});
