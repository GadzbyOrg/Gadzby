"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { eventRevenues } from "@/db/schema/events";
import { eventExpenseSplits,shopExpenses } from "@/db/schema/expenses";
import { checkShopPermission } from "@/features/shops/utils";
import { authenticatedAction } from "@/lib/actions";

import { requireManagedEvent } from "../authorization";
import {
	createRevenueSchema,
	deleteRevenueSchema,
	deleteSplitSchema,
	linkExpenseSchema,
	shopIdSchema,
	splitExpenseSchema,
	unlinkExpenseSchema,
} from "../schemas";

// Revenues
export const createEventRevenue = authenticatedAction(
	createRevenueSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		await db.insert(eventRevenues).values({
			eventId: data.eventId,
			shopId: event.shopId,
			description: data.description,
			amount: data.amount,
			issuerId: session.userId,
			date: new Date(),
		});

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Revenue created" };
	},
	{ name: "createEventRevenue" },
);

export const deleteEventRevenue = authenticatedAction(
	deleteRevenueSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const deleted = await db
			.delete(eventRevenues)
			.where(and(eq(eventRevenues.id, data.revenueId), eq(eventRevenues.eventId, event.id)))
			.returning({ id: eventRevenues.id });
		if (deleted.length === 0) return { error: "Recette introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Revenue deleted" };
	},
	{ name: "deleteEventRevenue" },
);

// Expenses
export const getAvailableExpensesAction = authenticatedAction(
	shopIdSchema,
	async (data, { session }) => {
		const authorized = await checkShopPermission(
			session.userId,
			session.permissions,
			data.shopId,
			"MANAGE_EVENTS"
		);
		if (!authorized) return { error: "Unauthorized" };

		const expenses = await db.query.shopExpenses.findMany({
			where: and(
				eq(shopExpenses.shopId, data.shopId),
				isNull(shopExpenses.eventId)
			),
		});

		return { success: "Expenses retrieved", data: expenses };
	},
	{ name: "getAvailableExpensesAction" },
);

export const linkExpenseToEvent = authenticatedAction(
	linkExpenseSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const linked = await db
			.update(shopExpenses)
			.set({ eventId: event.id })
			.where(and(eq(shopExpenses.id, data.expenseId), eq(shopExpenses.shopId, event.shopId)))
			.returning({ id: shopExpenses.id });
		if (linked.length === 0) return { error: "Dépense introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Expense linked" };
	},
	{ name: "linkExpenseToEvent" },
);

export const unlinkExpenseFromEvent = authenticatedAction(
	unlinkExpenseSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const unlinked = await db
			.update(shopExpenses)
			.set({ eventId: null })
			.where(and(eq(shopExpenses.id, data.expenseId), eq(shopExpenses.eventId, event.id)))
			.returning({ id: shopExpenses.id });
		if (unlinked.length === 0) return { error: "Dépense introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Expense unlinked" };
	},
	{ name: "unlinkExpenseFromEvent" },
);

export const splitExpense = authenticatedAction(
	splitExpenseSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const expense = await db.query.shopExpenses.findFirst({
			where: and(eq(shopExpenses.id, data.expenseId), eq(shopExpenses.shopId, event.shopId)),
			columns: { id: true },
		});
		if (!expense) return { error: "Dépense introuvable" };

		await db.insert(eventExpenseSplits).values({
			eventId: data.eventId,
			expenseId: data.expenseId,
			amount: data.amount,
		});

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Expense split created" };
	},
	{ name: "splitExpense" },
);

export const deleteExpenseSplit = authenticatedAction(
	deleteSplitSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const deleted = await db
			.delete(eventExpenseSplits)
			.where(
				and(eq(eventExpenseSplits.id, data.splitId), eq(eventExpenseSplits.eventId, event.id))
			)
			.returning({ id: eventExpenseSplits.id });
		if (deleted.length === 0) return { error: "Part de dépense introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Split deleted" };
	},
	{ name: "deleteExpenseSplit" },
);
