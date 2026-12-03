import "server-only";

import { and, desc, eq, gte, lt, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { products, transactions, users } from "@/db/schema";

import { validStatus, withinYear } from "./queries";
import { FIRST_RETRO_YEAR } from "./schemas";
import { buildShopCalendar, buildShopTime, type SalesSlot, sellerName } from "./shop-derive";

const TOP_PRODUCTS = 5;
const TOP_SELLERS = 5;
const TOP_PROMSS = 5;
const BEST_DAY_PRODUCTS = 3;

/** En dessous, une prom'ss désignerait presque nommément ses clients. */
const MIN_PROMSS_CUSTOMERS = 5;

/** En dessous, les heures de pointe et les classements ne veulent rien dire. */
const MIN_LINES_FOR_FULL_RECAP = 100;

/** Une ligne par article : un passage en caisse partage client et seconde. */
const orderCount = sql<number>`count(distinct (${transactions.targetUserId}, date_trunc('second', ${transactions.createdAt})))`;
const lineCount = sql<number>`count(*)`;
const customerCount = sql<number>`count(distinct ${transactions.targetUserId})`;

const shopSales = (shopId: string) =>
	and(eq(transactions.shopId, shopId), eq(transactions.type, "PURCHASE"), validStatus);

const salesScope = (shopId: string, year: number) =>
	and(shopSales(shopId), withinYear(transactions.createdAt, year));

/** Années où la boquette a vendu quelque chose, de la plus récente à la plus ancienne. */
export async function fetchShopRecapYears(shopId: string): Promise<number[]> {
	const year = sql<number>`extract(year from ${transactions.createdAt})::int`;

	const rows = await db
		.selectDistinct({ year })
		.from(transactions)
		.where(
			and(
				shopSales(shopId),
				gte(transactions.createdAt, sql`make_date(${FIRST_RETRO_YEAR}::int, 1, 1)`),
			),
		)
		.orderBy(desc(year));

	return rows.map((row) => Number(row.year));
}

async function fetchTotals(shopId: string, year: number) {
	const [row] = await db
		.select({
			cents: sql<number>`coalesce(sum(abs(${transactions.amount})), 0)`,
			lines: lineCount,
			customers: customerCount,
		})
		.from(transactions)
		.where(salesScope(shopId, year));

	return {
		cents: Number(row?.cents ?? 0),
		lines: Number(row?.lines ?? 0),
		customers: Number(row?.customers ?? 0),
	};
}

async function fetchSlots(shopId: string, year: number): Promise<SalesSlot[]> {
	const day = sql<string>`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`;
	const hour = sql<number>`extract(hour from ${transactions.createdAt})::int`;
	const weekday = sql<number>`extract(isodow from ${transactions.createdAt})::int - 1`;

	const rows = await db
		.select({
			day,
			hour,
			weekday,
			cents: sql<number>`sum(abs(${transactions.amount}))`,
			orders: orderCount,
		})
		.from(transactions)
		.where(salesScope(shopId, year))
		// Par position : répéter les expressions créerait des paramètres distincts.
		.groupBy(sql`1, 2, 3`)
		.orderBy(sql`1, 2`);

	return rows.map((row) => ({
		day: row.day,
		hour: Number(row.hour),
		weekday: Number(row.weekday),
		cents: Number(row.cents),
		orders: Number(row.orders),
	}));
}

async function fetchProducts(shopId: string, year: number) {
	const rows = await db
		.select({ id: products.id, name: products.name, lines: lineCount })
		.from(transactions)
		.innerJoin(products, eq(transactions.productId, products.id))
		.where(salesScope(shopId, year))
		.groupBy(products.id, products.name)
		.orderBy(desc(lineCount))
		.limit(TOP_PRODUCTS);

	return rows.map((row) => ({ ...row, lines: Number(row.lines) }));
}

/** Seules comptent les ventes faites à quelqu'un d'autre, ce qui écarte le libre-service. */
async function fetchSellers(shopId: string, year: number) {
	const rows = await db
		.select({ id: users.id, bucque: users.bucque, prenom: users.prenom, lines: lineCount })
		.from(transactions)
		.innerJoin(users, eq(users.id, transactions.issuerId))
		.where(
			and(
				salesScope(shopId, year),
				ne(transactions.issuerId, transactions.targetUserId),
				eq(users.isDeleted, false),
			),
		)
		.groupBy(users.id, users.bucque, users.prenom)
		.orderBy(desc(lineCount))
		.limit(TOP_SELLERS);

	return rows.map((row) => ({ id: row.id, name: sellerName(row), lines: Number(row.lines) }));
}

async function fetchPromss(shopId: string, year: number) {
	const rows = await db
		.select({ name: users.promss, customers: customerCount })
		.from(transactions)
		.innerJoin(users, eq(users.id, transactions.targetUserId))
		.where(salesScope(shopId, year))
		.groupBy(users.promss)
		.having(gte(customerCount, MIN_PROMSS_CUSTOMERS))
		.orderBy(desc(customerCount))
		.limit(TOP_PROMSS);

	return rows.flatMap(({ customers, name }) => (name ? [{ name, customers: Number(customers) }] : []));
}

async function fetchDayProducts(shopId: string, day: string): Promise<string[]> {
	const rows = await db
		.select({ name: products.name })
		.from(transactions)
		.innerJoin(products, eq(transactions.productId, products.id))
		.where(
			and(
				shopSales(shopId),
				gte(transactions.createdAt, sql`${day}::date`),
				lt(transactions.createdAt, sql`${day}::date + interval '1 day'`),
			),
		)
		.groupBy(products.name)
		.orderBy(desc(lineCount))
		.limit(BEST_DAY_PRODUCTS);

	return rows.map((row) => row.name);
}

/** `null` si la boquette n'a rien vendu cette année-là. L'accès est vérifié par l'appelant. */
export async function getShopRecap(shopId: string, year: number) {
	const [totals, slots, topProducts, sellers, promss] = await Promise.all([
		fetchTotals(shopId, year),
		fetchSlots(shopId, year),
		fetchProducts(shopId, year),
		fetchSellers(shopId, year),
		fetchPromss(shopId, year),
	]);
	if (totals.lines === 0) return null;

	const { bestDay, days } = buildShopCalendar(slots);

	return {
		year,
		isFull: totals.lines >= MIN_LINES_FOR_FULL_RECAP,
		totals: { ...totals, orders: slots.reduce((sum, slot) => sum + slot.orders, 0) },
		time: buildShopTime(slots),
		days,
		bestDay: bestDay && { ...bestDay, products: await fetchDayProducts(shopId, bestDay.date) },
		topProducts,
		sellers,
		promss,
	};
}

export type ShopRecap = NonNullable<Awaited<ReturnType<typeof getShopRecap>>>;
