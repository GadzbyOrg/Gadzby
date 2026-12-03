import { describe, expect, it } from "vitest";

import { cardColors } from "./colors";

describe("cardColors", () => {
	it("follows the theme and the mode", () => {
		expect(cardColors("ocean", "dark")).toMatchObject({ background: "#0a1628", logo: "#06b6d4" });
		expect(cardColors("ocean", "light")).toMatchObject({ background: "#eff6ff", logo: "#06b6d4" });
	});

	it("falls back to the default dark theme for unknown values", () => {
		expect(cardColors("<script>", null)).toEqual(cardColors("", "dark"));
		expect(cardColors(null, null)).toEqual(cardColors("", "dark"));
	});
});
