import { describe, expect, test } from "vitest";

import { getCartTotals } from "../cart";

const products = [
	{ id: "coca", price: 150 },
	{ id: "drill", price: 200, depositAmount: 2000 },
	{
		id: "beer", price: 400,
		variants: [
			{ id: "pint", quantity: 0.5, price: null },
			{ id: "jug", quantity: 1, price: 350 },
		],
	},
];

describe("getCartTotals", () => {
	test("separates items from refundable deposits", () => {
		expect(getCartTotals({ coca: 2, drill: 2 }, products)).toEqual({
			items: 700, deposits: 4000, total: 4700,
		});
	});

	test("prices variants pro rata unless they have their own price", () => {
		expect(getCartTotals({ "beer:pint": 1, "beer:jug": 1 }, products).total).toBe(550);
	});

	test("ignores products missing from the catalogue", () => {
		expect(getCartTotals({ gone: 3 }, products).total).toBe(0);
	});
});
