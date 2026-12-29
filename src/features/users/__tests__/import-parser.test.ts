import { describe, expect, test } from "vitest";
import * as XLSX from "xlsx";

import { type ImportSheetRow, parseUserImport } from "../import-parser";
import { readImportSheet } from "../import-sheet";

const VALID = {
	Nom: "Dupont",
	Prenom: "Jean",
	Email: "Jean.Dupont@example.com",
	Phone: "0612345678",
	Bucque: "Bob",
	Promss: "Me226",
	Nums: "87",
	"Tabagn'ss": "ME",
	Balance: 0,
};

const sheetRow = (
	overrides: Record<string, unknown> = {},
	line = 2,
): ImportSheetRow => ({ line, values: { ...VALID, ...overrides } });

const without = (column: string): ImportSheetRow => ({
	line: 2,
	values: Object.fromEntries(
		Object.entries(VALID).filter(([key]) => key !== column),
	),
});

const parseRow = (overrides: Record<string, unknown> = {}) => {
	const result = parseUserImport([sheetRow(overrides)]);
	if ("error" in result) throw new Error(result.error);
	return result.rows[0];
};

describe("parseUserImport", () => {
	test("accepts a valid row", () => {
		const row = parseRow();

		expect(row.errors).toEqual([]);
		expect(row.warnings).toEqual([]);
		expect(row.username).toBe("87me226");
		expect(row.data).toMatchObject({
			email: "jean.dupont@example.com",
			promss: "ME226",
			nums: "87",
			tabagnss: "ME",
			phone: "0612345678",
		});
	});

	describe("missing columns", () => {
		test.each(["Nom", "Prenom", "Email", "Promss", "Nums", "Tabagn'ss"])(
			"blocks the import when %s is missing",
			(column) => {
				const result = parseUserImport([without(column)]);

				expect(result).toEqual({ error: expect.stringContaining(column) });
			},
		);

		test("lists the columns found, so that a renamed header is easy to spot", () => {
			const { values } = without("Nums");

			const result = parseUserImport([
				{ line: 2, values: { ...values, "Num's": "87" } },
			]);

			expect(result).toEqual({ error: expect.stringContaining("Num's") });
		});

		test("does not require Phone, Bucque or Balance", () => {
			for (const column of ["Phone", "Bucque", "Balance"]) {
				expect(parseUserImport([without(column)])).not.toHaveProperty("error");
			}
		});

		test("reports an empty file", () => {
			expect(parseUserImport([])).toEqual({ error: "Le fichier est vide" });
		});
	});

	describe("campus", () => {
		test.each([
			["me", "ME"],
			["Me", "ME"],
			["Châlons", "CH"],
			["chalon'ss", "CH"],
			["Chalon’ss", "CH"],
			["Angers", "AN"],
			["kin", "AI"],
		])("recognises %s as %s", (value, expected) => {
			expect(parseRow({ "Tabagn'ss": value }).data?.tabagnss).toBe(expected);
		});

		test.each(["", "Boquete", "toString"])(
			"rejects %j instead of guessing",
			(value) => {
				const row = parseRow({ "Tabagn'ss": value });

				expect(row.data).toBeNull();
				expect(row.errors[0]).toContain("Tabagn'ss");
			},
		);
	});

	describe("nums", () => {
		test("warns when empty and falls back to prenomnom", () => {
			const row = parseRow({ Nums: "" });

			expect(row.errors).toEqual([]);
			expect(row.warnings[0]).toContain("Nums vide");
			expect(row.username).toBe("jeandupont");
		});

		test.each([
			["32 - 35", "32-35"],
			["18 -151- 69", "18-151-69"],
			["4 - 5 - 6", "4-5-6"],
			[87, "87"],
		])("tidies %j into %s", (value, expected) => {
			const row = parseRow({ Nums: value });

			expect(row.data?.nums).toBe(expected);
			expect(row.warnings).toEqual([]);
		});

		test.each(["62->", "180²", "77 93"])("keeps %s but warns", (value) => {
			const row = parseRow({ Nums: value });

			expect(row.data?.nums).toBe(value);
			expect(row.warnings[0]).toContain("inhabituel");
		});

		test("warns about a nums that Excel turned into a date", () => {
			expect(parseRow({ Nums: 46364 }).warnings[0]).toContain("date");
		});
	});

	describe("values stored as numbers by Excel", () => {
		test.each([
			[612345678, "0612345678"],
			["612345678", "0612345678"],
			["0612345678", "0612345678"],
			["+33612345678", "+33612345678"],
		])("reads phone %j as %s", (value, expected) => {
			expect(parseRow({ Phone: value }).data?.phone).toBe(expected);
		});

		test("reads a numeric bucque and promss", () => {
			expect(parseRow({ Bucque: 12, Promss: 226 }).data).toMatchObject({
				bucque: "12",
				promss: "226",
			});
		});
	});

	test.each([
		["", 0],
		[12.5, 12.5],
		["12,50", 12.5],
	])("reads balance %j as %d", (value, expected) => {
		expect(parseRow({ Balance: value }).data?.balance).toBe(expected);
	});

	test("rejects an unreadable balance", () => {
		expect(parseRow({ Balance: "dix" }).errors[0]).toContain("Balance");
	});

	test("rejects only the faulty rows", () => {
		const result = parseUserImport([
			sheetRow(),
			sheetRow({ Nom: "", Email: "pas-un-email", Nums: "88", Phone: "" }, 3),
		]);
		if ("error" in result) throw new Error(result.error);

		expect(result.rows[0].data).not.toBeNull();
		expect(result.rows[1].data).toBeNull();
		expect(result.rows[1].errors).toHaveLength(2);
	});

	test("points to the first line of a duplicate", () => {
		const result = parseUserImport([
			sheetRow({}, 36),
			sheetRow({ Email: "autre@example.com", Phone: "" }, 108),
		]);
		if ("error" in result) throw new Error(result.error);

		expect(result.rows[0].errors).toEqual([]);
		expect(result.rows[1].data).toBeNull();
		expect(result.rows[1].errors[0]).toContain("87me226");
		expect(result.rows[1].errors[0]).toContain("ligne 36");
	});

	test("an explicit Username wins over nums + promss", () => {
		expect(parseRow({ Username: "62Me226", Nums: "62->" }).username).toBe(
			"62me226",
		);
	});
});

describe("readImportSheet", () => {
	const toBuffer = (cells: unknown[][]): ArrayBuffer => {
		const workbook = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(
			workbook,
			XLSX.utils.aoa_to_sheet(cells),
			"Modele",
		);
		return XLSX.write(workbook, { type: "array", bookType: "xlsx" });
	};

	test("keeps columns whose cells are all empty, and real line numbers", () => {
		const rows = readImportSheet(
			toBuffer([
				["Nom", "Nums"],
				["Dupont", null],
				[null, null],
				["Martin", null],
			]),
		);

		expect(rows).toEqual([
			{ line: 2, values: { Nom: "Dupont", Nums: "" } },
			{ line: 4, values: { Nom: "Martin", Nums: "" } },
		]);
	});
});
