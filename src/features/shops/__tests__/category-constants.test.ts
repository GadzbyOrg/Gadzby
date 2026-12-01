import { describe, expect, it } from "vitest";

import {
	ARCHIVED_CATEGORY_NAME,
	isReservedCategoryName,
} from "../category-constants";

describe("isReservedCategoryName", () => {
	it("detects the system archive category name", () => {
		expect(isReservedCategoryName(ARCHIVED_CATEGORY_NAME)).toBe(true);
	});

	it("ignores case and surrounding whitespace", () => {
		expect(isReservedCategoryName("  __SYSTEM_Archived ")).toBe(true);
	});

	it("accepts regular category names", () => {
		expect(isReservedCategoryName("Boissons")).toBe(false);
		expect(isReservedCategoryName("archived")).toBe(false);
	});
});
