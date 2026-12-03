import { describe, expect, it } from "vitest";

import { isSnapshotFresh } from "./freshness";

describe("isSnapshotFresh", () => {
	it("keeps a snapshot computed after the year ended", () => {
		expect(isSnapshotFresh(2025, new Date(2026, 0, 2), new Date(2028, 5, 1))).toBe(true);
	});

	it("keeps a snapshot of the current year for a day", () => {
		expect(isSnapshotFresh(2026, new Date(2026, 2, 1, 10), new Date(2026, 2, 1, 20))).toBe(true);
	});

	it("drops a snapshot of the current year after a day", () => {
		expect(isSnapshotFresh(2026, new Date(2026, 2, 1), new Date(2026, 11, 3))).toBe(false);
	});

	it("drops a partial snapshot once the year is over", () => {
		expect(isSnapshotFresh(2026, new Date(2026, 11, 3), new Date(2027, 0, 5))).toBe(false);
	});
});
