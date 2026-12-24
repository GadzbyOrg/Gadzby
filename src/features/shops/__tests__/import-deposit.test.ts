import { describe, expect, test } from "vitest";

import { parseDepositCells } from "../import-deposit";

const lent = { depositAmount: 2000, loanDurationDays: 7, unit: "unit" };
const none = { depositAmount: null, loanDurationDays: null };

describe("parseDepositCells", () => {
	test.each([
		["numbers", 20, 7, 2000, 7],
		["French decimals and euro sign", "20,50 €", "14", 2050, 14],
		["no duration", 15, undefined, 1500, null],
	])("reads %s", (_label, deposit, duration, depositAmount, loanDurationDays) => {
		expect(parseDepositCells({ deposit, duration })).toEqual({ depositAmount, loanDurationDays });
	});

	test("creates an ordinary product when the cells are empty", () => {
		expect(parseDepositCells({ deposit: undefined, duration: "" })).toEqual(none);
	});

	test("keeps the current deposit of a product when the cells are empty", () => {
		expect(parseDepositCells({ deposit: "", duration: undefined }, lent)).toEqual({
			depositAmount: 2000, loanDurationDays: 7,
		});
	});

	test("removes the deposit, or only the duration, with 0", () => {
		expect(parseDepositCells({ deposit: 0, duration: undefined }, lent)).toEqual(none);
		expect(parseDepositCells({ deposit: undefined, duration: "0" }, lent)).toEqual({
			depositAmount: 2000, loanDurationDays: null,
		});
	});

	test.each([
		["text deposit", "vingt", 7],
		["negative deposit", -5, 7],
		["deposit under one cent", 0.001, 7],
		["fractional duration", 20, 1.5],
		["negative duration", 20, -1],
		["excessive duration", 20, 99999],
	])("rejects a %s", (_label, deposit, duration) => {
		expect(parseDepositCells({ deposit, duration })).toHaveProperty("error");
	});

	test("rejects a deposit on a product sold by volume", () => {
		const beer = { ...none, unit: "liter" };
		expect(parseDepositCells({ deposit: 20, duration: undefined }, beer)).toHaveProperty("error");
		expect(parseDepositCells({ deposit: undefined, duration: undefined }, beer)).toEqual(none);
	});
});
