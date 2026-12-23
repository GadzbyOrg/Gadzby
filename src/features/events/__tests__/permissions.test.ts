import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { checkShopPermission } from "@/features/shops/utils";

import * as finances from "../actions/finances";
import * as management from "../actions/management";
import * as products from "../actions/products";
import { getEvent, getEventStats, getShopEvents } from "../queries";

const mocks = vi.hoisted(() => {
	const where = vi.fn();
	const values = vi.fn();
	return { where, values, returning: vi.fn() };
});

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => {
	const chain = { where: mocks.where };
	return {
		db: {
			query: {
				events: { findFirst: vi.fn(), findMany: vi.fn() },
				shopExpenses: { findFirst: vi.fn() },
			},
			insert: vi.fn(() => ({ values: mocks.values })),
			update: vi.fn(() => ({ set: vi.fn(() => chain) })),
			delete: vi.fn(() => chain),
			transaction: vi.fn(),
			select: vi.fn(),
		},
	};
});
vi.mock("@/features/shops/utils", () => ({ checkShopPermission: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logAction: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({
	verifySession: vi.fn().mockResolvedValue({ userId: "u1", permissions: [] }),
}));

/** L'utilisateur gère « mine » ; l'événement e1 appartient à « theirs ». */
const forged = { shopId: "mine", eventId: "e1" };
const lastWhere = () => new PgDialect().sqlToQuery(mocks.where.mock.calls.at(-1)![0] as SQL);

describe("droits sur les événements", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.where.mockReturnValue({ returning: mocks.returning });
		mocks.returning.mockResolvedValue([{ id: "x" }]);
		vi.mocked(checkShopPermission).mockImplementation(async (_u, _p, shopId) => shopId === "mine");
		vi.mocked(db.query.events.findFirst).mockResolvedValue({ id: "e1", shopId: "theirs" } as any);
	});

	it.each<[string, () => Promise<any>]>([
		["updateEvent", () => management.updateEvent({ ...forged, name: "Piraté" })],
		["deleteEvent", () => management.deleteEvent(forged)],
		["activateEvent", () => management.activateEvent(forged)],
		["startEvent", () => management.startEvent(forged)],
		["closeEvent", () => management.closeEvent({ eventId: "e1" })],
		["createEventRevenue", () => finances.createEventRevenue({ ...forged, description: "x", amount: 1 })],
		["deleteEventRevenue", () => finances.deleteEventRevenue({ ...forged, revenueId: "r1" })],
		["linkExpenseToEvent", () => finances.linkExpenseToEvent({ ...forged, expenseId: "x1" })],
		["unlinkExpenseFromEvent", () => finances.unlinkExpenseFromEvent({ ...forged, expenseId: "x1" })],
		["splitExpense", () => finances.splitExpense({ ...forged, expenseId: "x1", amount: 1 })],
		["deleteExpenseSplit", () => finances.deleteExpenseSplit({ ...forged, splitId: "s1" })],
		["linkProductsToEvent", () => products.linkProductsToEvent({ ...forged, productIds: ["p1"] })],
		["unlinkProductFromEvent", () => products.unlinkProductFromEvent({ ...forged, productId: "p1" })],
		["setEventProductPrice", () => products.setEventProductPrice({ ...forged, productId: "p1", eventPrice: 1 })],
	])("%s refuse l'événement d'une autre boquette", async (_name, call) => {
		const result = await call();
		expect(result.error).toMatch(/Non autorisé|Unauthorized/);
		for (const write of [db.insert, db.update, db.delete, db.transaction]) {
			expect(write).not.toHaveBeenCalled();
		}
	});

	it("n'expose ni l'événement ni ses statistiques sans droit", async () => {
		await expect(getEvent("e1")).rejects.toThrow("Non autorisé");
		await expect(getEventStats("e1")).rejects.toThrow("Non autorisé");
		await expect(getShopEvents({ shopId: "theirs" })).rejects.toThrow("Non autorisé");
	});

	describe("sur son propre événement", () => {
		beforeEach(() => {
			vi.mocked(db.query.events.findFirst).mockResolvedValue({ id: "e1", shopId: "mine" } as any);
		});

		it("autorise la modification", async () => {
			expect((await management.updateEvent({ ...forged, name: "Ok" })).error).toBeUndefined();
			expect(db.update).toHaveBeenCalledOnce();
		});

		it.each<[string, () => Promise<any>, string[]]>([
			["deleteEventRevenue", () => finances.deleteEventRevenue({ ...forged, revenueId: "r1" }), ["r1", "e1"]],
			["linkExpenseToEvent", () => finances.linkExpenseToEvent({ ...forged, expenseId: "x1" }), ["x1", "mine"]],
			["unlinkExpenseFromEvent", () => finances.unlinkExpenseFromEvent({ ...forged, expenseId: "x1" }), ["x1", "e1"]],
			["deleteExpenseSplit", () => finances.deleteExpenseSplit({ ...forged, splitId: "s1" }), ["s1", "e1"]],
			["linkProductsToEvent", () => products.linkProductsToEvent({ ...forged, productIds: ["p1"] }), ["p1", "mine"]],
			["unlinkProductFromEvent", () => products.unlinkProductFromEvent({ ...forged, productId: "p1" }), ["p1", "e1"]],
			["setEventProductPrice", () => products.setEventProductPrice({ ...forged, productId: "p1", eventPrice: 1 }), ["p1", "e1"]],
		])("%s ne touche que les éléments liés, et signale les autres", async (_name, call, params) => {
			expect((await call()).success).toBeDefined();
			expect(lastWhere().params).toEqual(params);

			mocks.returning.mockResolvedValue([]);
			expect((await call()).error).toMatch(/introuvable/);
		});

		it("splitExpense refuse la dépense d'une autre boquette", async () => {
			vi.mocked(db.query.shopExpenses.findFirst).mockResolvedValue(undefined);
			const result = await finances.splitExpense({ ...forged, expenseId: "x1", amount: 1 });
			expect(result.error).toMatch(/introuvable/);
			expect(mocks.values).not.toHaveBeenCalled();
		});

		it("getEvent ne charge aucun secret des utilisateurs", async () => {
			await getEvent("e1");
			const relations = vi.mocked(db.query.events.findFirst).mock.calls.at(-1)![0]!.with as any;
			const people = [
				relations.participants.with.user,
				relations.revenues.with.issuer,
				relations.expenses.with.issuer,
				relations.expenseSplits.with.expense.with.issuer,
			];
			for (const person of people) {
				expect(Object.values(person.columns)).not.toContain(false);
				expect(Object.keys(person.columns).join()).not.toMatch(/password/i);
			}
		});
	});
});
