import { describe, expect, it } from "vitest";

import { isRetroSeason, retroYearFor } from "./retro-banner";

describe("isRetroSeason", () => {
	it("shows the banner throughout December", () => {
		expect(isRetroSeason(new Date(2026, 11, 1))).toBe(true);
		expect(isRetroSeason(new Date(2026, 11, 31))).toBe(true);
	});

	it("keeps showing it until mid-January", () => {
		expect(isRetroSeason(new Date(2027, 0, 15))).toBe(true);
	});

	it("hides it after mid-January", () => {
		expect(isRetroSeason(new Date(2027, 0, 16))).toBe(false);
	});

	it("hides it for the rest of the year", () => {
		expect(isRetroSeason(new Date(2026, 5, 10))).toBe(false);
		expect(isRetroSeason(new Date(2026, 10, 30))).toBe(false);
	});
});

describe("retroYearFor", () => {
	it("uses the current year in December", () => {
		expect(retroYearFor(new Date(2026, 11, 20))).toBe(2026);
	});

	it("still refers to the year just ended in January", () => {
		expect(retroYearFor(new Date(2027, 0, 5))).toBe(2026);
	});
});
