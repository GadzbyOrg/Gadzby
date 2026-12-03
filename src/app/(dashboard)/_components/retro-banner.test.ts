import { describe, expect, it } from "vitest";

import { isRetroSeason } from "./retro-banner";

describe("isRetroSeason", () => {
	it("shows the banner throughout December", () => {
		expect(isRetroSeason(new Date(2026, 11, 1))).toBe(true);
		expect(isRetroSeason(new Date(2026, 11, 31))).toBe(true);
	});

	it("hides it from the 1st of January", () => {
		expect(isRetroSeason(new Date(2026, 11, 31, 23, 59))).toBe(true);
		expect(isRetroSeason(new Date(2027, 0, 1))).toBe(false);
	});

	it("hides it for the rest of the year", () => {
		expect(isRetroSeason(new Date(2026, 5, 10))).toBe(false);
		expect(isRetroSeason(new Date(2026, 10, 30))).toBe(false);
	});
});
