import { describe, expect, test } from "vitest";

import { settleLoanSchema } from "../schemas";
import { isLoanLate } from "../utils";

describe("isLoanLate", () => {
	const due = new Date("2026-12-23T10:00:00Z");

	test.each([
		["later the same day", "2026-12-23T22:30:00Z", false],
		["after midnight in Paris", "2026-12-23T23:30:00Z", true],
		["the day before", "2026-12-22T10:00:00Z", false],
	])("%s", (_label, now, expected) => {
		expect(isLoanLate(due, new Date(now))).toBe(expected);
	});

	test("never late without a due date", () => {
		expect(isLoanLate(null)).toBe(false);
	});
});

describe("settleLoanSchema", () => {
	const input = { shopSlug: "bq", loanId: "931fdf78-c0b3-46ea-967b-117c2a71d794", retainedAmount: 0, restock: true };

	test("requires a reason only when money is kept", () => {
		expect(settleLoanSchema.safeParse(input).success).toBe(true);
		expect(settleLoanSchema.safeParse({ ...input, retainedAmount: 100, reason: " " }).success).toBe(false);
	});
});
