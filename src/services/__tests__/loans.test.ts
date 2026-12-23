import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { famss, productLoans, products, transactions, users } from "@/db/schema";

import { MAX_LOAN_UNITS } from "../loan-lines";
import { LoanService } from "../loan-service";
import { TransactionService } from "../transaction-service";

const state = vi.hoisted(() => ({
	product: {} as Record<string, unknown>,
	loan: undefined as Record<string, unknown> | undefined,
	feeLoan: undefined as { id: string } | undefined,
	transaction: {} as Record<string, unknown>,
	balance: 0,
	forUpdate: vi.fn(),
	insert: vi.fn(),
	update: vi.fn(),
	dispatch: vi.fn(),
}));

vi.mock("../webhook-service", () => ({ WebhookService: { dispatch: state.dispatch } }));
vi.mock("@/db", () => {
	const tx = {
		query: {
			products: { findMany: async () => [state.product] },
			users: { findFirst: async () => ({ balance: state.balance, isAsleep: false }) },
			famss: { findFirst: async () => ({ balance: state.balance }) },
			famsMembers: { findFirst: async () => ({ userId: "u1" }) },
			transactions: { findFirst: async () => state.transaction },
			productLoans: { findFirst: async () => state.feeLoan },
		},
		select: () => ({
			from: () => ({
				where: () =>
					Object.assign(Promise.resolve([state.product]), {
						for: async (mode: string) => {
							state.forUpdate(mode);
							return state.loan ? [state.loan] : [];
						},
					}),
			}),
		}),
		insert: (table: unknown) => ({ values: async (values: unknown) => state.insert(table, values) }),
		update: (table: unknown) => ({
			set: (values: unknown) => ({ where: async () => state.update(table, values) }),
		}),
	};
	return { db: { transaction: (run: (t: typeof tx) => unknown) => run(tx) } };
});

const inserted = (table: unknown) =>
	state.insert.mock.calls.filter(([t]) => t === table).flatMap(([, values]) => values);
const updates = (table: unknown) =>
	state.update.mock.calls.filter(([t]) => t === table).map(([, values]) => values);
const params = (query: SQL) => new PgDialect().sqlToQuery(query).params;

beforeEach(() => {
	vi.clearAllMocks();
	Object.assign(state, {
		product: {
			id: "p1", shopId: "s1", name: "Perceuse", price: 200, fcv: 1, eventId: null,
			depositAmount: 2000, loanDurationDays: 7,
		},
		loan: {
			id: "l1", shopId: "s1", productId: "p1", borrowerId: "u1", walletSource: "PERSONAL",
			famsId: null, depositAmount: 2000, stockQuantity: 1, status: "ACTIVE",
		},
		feeLoan: undefined,
		balance: 10_000,
	});
});

describe("borrowing", () => {
	const borrow = (quantity = 1, options = { acceptDeposit: true }, source: "PERSONAL" | "FAMILY" = "PERSONAL") =>
		TransactionService.processShopPurchase(
			"s1", "staff", "u1", [{ productId: "p1", quantity }], source,
			source === "FAMILY" ? "f1" : undefined, undefined, options,
		);

	test("charges the fee and the deposit on separate lines", async () => {
		await borrow();

		expect(inserted(transactions)).toEqual([
			expect.objectContaining({ type: "DEPOSIT", amount: -2000 }),
			expect.objectContaining({ type: "PURCHASE", amount: -200 }),
		]);
		expect(params(updates(users)[0].balance)).toEqual([2200]);
		expect(updates(products)).toHaveLength(1);
	});

	test("writes no purchase line and sends no webhook for a free loan", async () => {
		state.product = { ...state.product, price: 0 };

		await borrow();

		expect(inserted(transactions)).toEqual([expect.objectContaining({ type: "DEPOSIT" })]);
		expect(inserted(productLoans)[0].feeTransactionId).toBeNull();
		expect(state.dispatch).not.toHaveBeenCalled();
	});

	test("creates one loan per unit, linked to the shared lines", async () => {
		await borrow(3);

		const loans = inserted(productLoans);
		const [deposit, fee] = inserted(transactions);
		expect(deposit.amount).toBe(-6000);
		expect(loans).toHaveLength(3);
		expect(loans[0]).toMatchObject({
			borrowerId: "u1", depositAmount: 2000,
			depositTransactionId: deposit.id, feeTransactionId: fee.id,
		});
		expect(loans[0].dueAt).toBeInstanceOf(Date);
	});

	test("refuses when the balance covers the fee but not the deposit", async () => {
		state.balance = 2100;

		await expect(borrow()).rejects.toThrow("Solde insuffisant");
		expect(state.insert).not.toHaveBeenCalled();
	});

	test("remembers the fam'ss wallet that paid", async () => {
		await borrow(1, { acceptDeposit: true }, "FAMILY");

		expect(inserted(productLoans)[0]).toMatchObject({ walletSource: "FAMILY", famsId: "f1" });
		expect(updates(famss)).toHaveLength(1);
	});

	test.each([
		["the deposit was not accepted", 1, { acceptDeposit: false }, "soumis à une caution"],
		["the quantity is fractional", 1.5, { acceptDeposit: true }, "à l'unité"],
		["the quantity is too large", MAX_LOAN_UNITS + 1, { acceptDeposit: true }, "Maximum"],
	])("refuses when %s", async (_label, quantity, options, message) => {
		await expect(borrow(quantity, options)).rejects.toThrow(message);
		expect(state.insert).not.toHaveBeenCalled();
	});

	test("leaves ordinary products untouched", async () => {
		state.product = { ...state.product, depositAmount: null };

		await borrow(1, { acceptDeposit: false });

		expect(inserted(transactions)).toEqual([expect.objectContaining({ type: "PURCHASE" })]);
		expect(inserted(productLoans)).toEqual([]);
	});
});

describe("settling a loan", () => {
	const settle = (input: Partial<Parameters<typeof LoanService.settleLoan>[0]> = {}) =>
		LoanService.settleLoan({
			loanId: "l1", shopId: "s1", staffId: "staff", retainedAmount: 0, restock: true, ...input,
		});

	test("refunds everything and restocks", async () => {
		await expect(settle()).resolves.toEqual({ refunded: 2000 });

		expect(state.forUpdate).toHaveBeenCalledWith("update");
		expect(params(updates(users)[0].balance)).toEqual([2000]);
		expect(inserted(transactions)).toEqual([
			expect.objectContaining({ type: "DEPOSIT", amount: 2000 }),
		]);
		expect(updates(products)).toHaveLength(1);
		expect(updates(productLoans)[0]).toMatchObject({ status: "RETURNED", retainedAmount: 0 });
	});

	test("keeps part of the deposit as shop revenue, without a product", async () => {
		await settle({ retainedAmount: 500, reason: "Mèche cassée" });

		expect(params(updates(users)[0].balance)).toEqual([1500]);
		const [refund, kept] = inserted(transactions);
		expect(refund.amount).toBe(2000);
		expect(kept).toMatchObject({ type: "PURCHASE", amount: -500, shopId: "s1" });
		expect(kept.productId).toBeUndefined();
		expect(kept.description).toContain("Mèche cassée");
	});

	test("keeps everything for a lost item: no refund, no restock", async () => {
		await settle({ retainedAmount: 2000, reason: "Perdue", restock: false });

		expect(updates(users)).toEqual([]);
		expect(updates(products)).toEqual([]);
	});

	test("refunds the fam'ss when it paid", async () => {
		state.loan = { ...state.loan, walletSource: "FAMILY", famsId: "f1" };

		await settle();

		expect(updates(famss)).toHaveLength(1);
		expect(updates(users)).toEqual([]);
	});

	test.each([
		["already settled", { status: "RETURNED" }, {}, "déjà clôturé"],
		["retention above the deposit", {}, { retainedAmount: 2001, reason: "x" }, "dépasse la caution"],
		["negative retention", {}, { retainedAmount: -1 }, "invalide"],
		["retention without a reason", {}, { retainedAmount: 100, reason: "  " }, "pourquoi"],
	])("refuses: %s", async (_label, loan, input, message) => {
		state.loan = { ...state.loan, ...loan };

		await expect(settle(input)).rejects.toThrow(message);
		expect(state.update).not.toHaveBeenCalled();
	});

	test("refuses a loan from another shop", async () => {
		state.loan = undefined;

		await expect(settle()).rejects.toMatchObject({ status: 404 });
	});
});

describe("cancelling loan lines", () => {
	const line = {
		id: "t1", status: "COMPLETED", targetUserId: "u1", walletSource: "PERSONAL",
		shopId: "s1", productId: "p1", quantity: 2, createdAt: new Date(),
	};

	test("refuses to cancel a deposit", async () => {
		state.transaction = { ...line, type: "DEPOSIT", amount: -4000 };

		await expect(TransactionService.cancelTransaction("t1", "admin")).rejects.toThrow("page Cautions");
		expect(state.update).not.toHaveBeenCalled();
	});

	test("refunds a loan fee without touching stock", async () => {
		state.transaction = { ...line, type: "PURCHASE", amount: -400 };
		state.feeLoan = { id: "l1" };

		await TransactionService.cancelTransaction("t1", "admin");

		expect(updates(users)).toHaveLength(1);
		expect(updates(products)).toEqual([]);
	});

	test("refuses to change the quantity of a loan fee", async () => {
		state.transaction = { ...line, type: "PURCHASE", amount: -400 };
		state.feeLoan = { id: "l1" };

		await expect(TransactionService.updateTransactionQuantity("t1", 1, "admin")).rejects.toThrow(
			"ne peut pas être modifiée",
		);
	});
});
