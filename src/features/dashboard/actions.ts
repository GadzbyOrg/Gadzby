"use server";

import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db";
import { products, shops, transactions, users } from "@/db/schema";
import { PUBLIC_USER_COLUMNS } from "@/db/user-columns";
import { AppError } from "@/lib/errors";
import { verifySession } from "@/lib/session";

export async function getUserStats() {
	const session = await verifySession();
	if (!session) redirect("/login");

	// 1. Get User Balance
	const user = await db.query.users.findFirst({
		where: eq(users.id, session.userId),
		columns: {
			balance: true,
		},
	});

	if (!user) throw new AppError("Utilisateur introuvable");

	// 2. Get Expenses for Current Month
	const now = new Date();
	const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
	const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

	const currentMonthExpenses = await db
		.select({
			amount: sql<number>`sum(${transactions.amount})`,
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				gte(transactions.createdAt, startOfMonth),
				lt(transactions.createdAt, startOfNextMonth),
			),
		);

	// 3. Get Expenses for Last Month
	const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

	const lastMonthExpenses = await db
		.select({
			amount: sql<number>`sum(${transactions.amount})`,
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				gte(transactions.createdAt, startOfLastMonth),
				lt(transactions.createdAt, startOfMonth),
			),
		);

	const currentAmount = Math.abs(currentMonthExpenses[0]?.amount || 0);
	const lastAmount = Math.abs(lastMonthExpenses[0]?.amount || 0);

	// Calculate percentage change
	let percentageChange = 0;
	if (lastAmount > 0) {
		percentageChange = ((currentAmount - lastAmount) / lastAmount) * 100;
	} else if (currentAmount > 0) {
		percentageChange = 100;
	}

	return {
		balance: user.balance / 100, // Convert to euros
		expenses: currentAmount / 100, // Convert to euros
		percentageChange: Math.round(percentageChange),
		transactionsCount: 0, // Placeholder, can be fetched if needed
	};
}

export async function getUserRecentActivity() {
	const session = await verifySession();
	if (!session) redirect("/login");

	const recentTransactions = await db.query.transactions.findMany({
		where: and(eq(transactions.targetUserId, session.userId)),
		with: {
			shop: true,
			fams: true,
			product: true,
			issuer: { columns: PUBLIC_USER_COLUMNS },
			receiverUser: { columns: PUBLIC_USER_COLUMNS },
			targetUser: { columns: PUBLIC_USER_COLUMNS },
		},
		orderBy: [desc(transactions.createdAt)],
		limit: 10,
	});

	return recentTransactions;
}

export async function getUserExpensesByShop() {
	const session = await verifySession();
	if (!session) redirect("/login");

	const expensesByShop = await db
		.select({
			shopName: shops.name,
			amount: sql<number>`sum(abs(${transactions.amount}))`, // Use abs because purchases are negative
		})
		.from(transactions)
		.leftJoin(shops, eq(transactions.shopId, shops.id))
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				eq(transactions.status, "COMPLETED"),
			),
		)
		.groupBy(shops.name)
		.orderBy(sql`sum(abs(${transactions.amount})) desc`);

	return expensesByShop.map((item) => ({
		name: item.shopName || "Inconnu",
		value: Number(item.amount) / 100,
	}));
}

export async function getUserExpensesOverTime() {
	const session = await verifySession();
	if (!session) redirect("/login");

	// Get last 30 days
	const now = new Date();
	const thirtyDaysAgo = new Date();
	thirtyDaysAgo.setDate(now.getDate() - 30);

	// This is a bit complex in pure SQL without specific date functions that might vary by DB
	// Assuming Postgres
	const expensesOverTime = await db
		.select({
			date: sql<string>`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`,
			amount: sql<number>`sum(abs(${transactions.amount}))`,
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				eq(transactions.status, "COMPLETED"),
				gte(transactions.createdAt, thirtyDaysAgo),
			),
		)
		.groupBy(sql`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`)
		.orderBy(sql`to_char(${transactions.createdAt}, 'YYYY-MM-DD') asc`);

	return expensesOverTime.map((item) => {
		const [, month, day] = item.date.split("-");
		return {
			date: `${day}/${month}`,
			amount: Number(item.amount) / 100,
		};
	});
}

export async function getUserTopProducts() {
	const session = await verifySession();
	if (!session) redirect("/login");

	const topProducts = await db
		.select({
			name: products.name,
			amount: sql<number>`sum(abs(${transactions.amount}))`,
			quantity: sql<number>`sum(coalesce(${transactions.quantity}, 1))`,
		})
		.from(transactions)
		.innerJoin(products, eq(transactions.productId, products.id))
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				eq(transactions.status, "COMPLETED"),
			),
		)
		.groupBy(products.id, products.name)
		.orderBy(sql`sum(coalesce(${transactions.quantity}, 1)) desc`);

	return topProducts.map((item) => ({
		name: item.name,
		amount: Number(item.amount) / 100,
		quantity: Number(item.quantity),
	}));
}

export async function getUserExpensesByWeekday() {
	const session = await verifySession();
	if (!session) redirect("/login");

	// Postgres: EXTRACT(DOW) returns 0 (Sunday) .. 6 (Saturday)
	const expensesByWeekday = await db
		.select({
			dow: sql<number>`extract(dow from ${transactions.createdAt})`,
			amount: sql<number>`sum(abs(${transactions.amount}))`,
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, session.userId),
				eq(transactions.type, "PURCHASE"),
				eq(transactions.status, "COMPLETED"),
			),
		)
		.groupBy(sql`extract(dow from ${transactions.createdAt})`);

	const amountsByDow = new Map<number, number>();
	for (const item of expensesByWeekday) {
		amountsByDow.set(Number(item.dow), Number(item.amount) / 100);
	}

	// Order Monday -> Sunday. DOW: 1=Mon .. 6=Sat, 0=Sun
	const weekdays = [
		{ day: "Lun", dow: 1 },
		{ day: "Mar", dow: 2 },
		{ day: "Mer", dow: 3 },
		{ day: "Jeu", dow: 4 },
		{ day: "Ven", dow: 5 },
		{ day: "Sam", dow: 6 },
		{ day: "Dim", dow: 0 },
	];

	return weekdays.map(({ day, dow }) => ({
		day,
		amount: amountsByDow.get(dow) ?? 0,
	}));
}
