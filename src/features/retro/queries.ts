import "server-only";

import { and, desc, eq, gte, lt, notInArray, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

import { db } from "@/db";
import { products, productVariants, shops, transactions, users } from "@/db/schema";

import { FIRST_RETRO_YEAR } from "./schemas";

/**
 * Bornes de l'année civile, calculées par la base.
 *
 * `created_at` est un `timestamp without time zone` : une heure murale, sans
 * fuseau. Lier des `Date` JavaScript comme bornes ferait dépendre le résultat
 * de la convention de conversion du driver et du fuseau du process Node — un
 * décalage de quelques heures suffirait à faire basculer les achats de fin de
 * soirée dans l'année suivante. On compare donc des dates SQL à des dates SQL.
 */
export function withinYear(column: PgColumn, year: number) {
	return and(
		gte(column, sql`make_date(${year}::int, 1, 1)`),
		lt(column, sql`make_date(${year + 1}::int, 1, 1)`),
	);
}

/**
 * Une transaction annulée reste en base avec le statut `CANCELLED` et se voit
 * compensée par une ligne `REFUND`. Les compter toutes les deux doublerait la
 * correction : on exclut donc systématiquement `CANCELLED` et `FAILED`, et on
 * traite les remboursements dans leur propre agrégat.
 */
export const validStatus = notInArray(transactions.status, ["CANCELLED", "FAILED"]);

function purchaseScope(userId: string, year: number) {
	return and(
		eq(transactions.targetUserId, userId),
		eq(transactions.type, "PURCHASE"),
		validStatus,
		withinYear(transactions.createdAt, year),
	);
}

/** Années où l'utilisateur a acheté quelque chose, de la plus récente à la plus ancienne. */
export async function fetchRetroYears(userId: string): Promise<number[]> {
	const year = sql<number>`extract(year from ${transactions.createdAt})::int`;

	const rows = await db
		.selectDistinct({ year })
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, userId),
				eq(transactions.type, "PURCHASE"),
				validStatus,
				gte(transactions.createdAt, sql`make_date(${FIRST_RETRO_YEAR}::int, 1, 1)`),
			),
		)
		.orderBy(desc(year));

	return rows.map((row) => Number(row.year));
}

export interface OrderPulse {
	shopId: string | null;
	shopName: string | null;
	/** Jour mural `YYYY-MM-DD`, tel que la base le voit. */
	day: string;
	/** Heure murale 0–23. */
	hour: number;
	/** 0 = lundi … 6 = dimanche. */
	weekday: number;
	cents: number;
	lines: number;
}

/**
 * Les achats sont enregistrés à raison d'une ligne par article, sans
 * identifiant de panier : toutes les lignes d'un même passage en caisse
 * partagent en revanche le même instant. On reconstitue donc le panier en
 * groupant sur (boquette, seconde).
 *
 * Une année d'achats tient en quelques centaines de lignes après ce
 * regroupement : le reste des statistiques temporelles (heure de pointe,
 * séries, jour record, boquette préférée) s'en déduit en TypeScript plutôt
 * qu'en multipliant les allers-retours SQL.
 */
export async function fetchOrderPulses(userId: string, year: number): Promise<OrderPulse[]> {
	const bucket = sql`date_trunc('second', ${transactions.createdAt})`;

	// Jour, heure et jour de semaine sont extraits par la base : ce sont des
	// composantes de l'heure murale, et les recalculer depuis un `Date`
	// JavaScript les exposerait au fuseau du process.
	const rows = await db
		.select({
			shopId: transactions.shopId,
			shopName: shops.name,
			day: sql<string>`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`,
			hour: sql<number>`extract(hour from ${transactions.createdAt})::int`,
			// `isodow` place lundi en 1 ; la rétro compte les jours à partir de 0.
			weekday: sql<number>`extract(isodow from ${transactions.createdAt})::int - 1`,
			cents: sql<number>`sum(abs(${transactions.amount}))`,
			lines: sql<number>`count(*)`,
		})
		.from(transactions)
		.leftJoin(shops, eq(transactions.shopId, shops.id))
		.where(purchaseScope(userId, year))
		.groupBy(
			transactions.shopId,
			shops.name,
			bucket,
			sql`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`,
			sql`extract(hour from ${transactions.createdAt})`,
			sql`extract(isodow from ${transactions.createdAt})`,
		)
		.orderBy(bucket);

	return rows.map((r) => ({
		shopId: r.shopId,
		shopName: r.shopName,
		day: r.day,
		hour: Number(r.hour),
		weekday: Number(r.weekday),
		cents: Number(r.cents),
		lines: Number(r.lines),
	}));
}

export interface RawTotals {
	spentCents: number;
	spentFamsCents: number;
	toppedUpCents: number;
	refundedCents: number;
	lineCount: number;
}

/** Un seul passage sur la table, avec des agrégats filtrés par type. */
export async function fetchTotals(userId: string, year: number): Promise<RawTotals> {
	const [row] = await db
		.select({
			spentCents: sql<number>`coalesce(sum(case when ${transactions.type} = 'PURCHASE' and ${transactions.walletSource} = 'PERSONAL' then abs(${transactions.amount}) else 0 end), 0)`,
			spentFamsCents: sql<number>`coalesce(sum(case when ${transactions.type} = 'PURCHASE' and ${transactions.walletSource} = 'FAMILY' then abs(${transactions.amount}) else 0 end), 0)`,
			toppedUpCents: sql<number>`coalesce(sum(case when ${transactions.type} = 'TOPUP' then abs(${transactions.amount}) else 0 end), 0)`,
			refundedCents: sql<number>`coalesce(sum(case when ${transactions.type} = 'REFUND' then abs(${transactions.amount}) else 0 end), 0)`,
			lineCount: sql<number>`count(*) filter (where ${transactions.type} = 'PURCHASE')`,
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.targetUserId, userId),
				validStatus,
				withinYear(transactions.createdAt, year),
			),
		);

	return {
		spentCents: Number(row?.spentCents ?? 0),
		spentFamsCents: Number(row?.spentFamsCents ?? 0),
		toppedUpCents: Number(row?.toppedUpCents ?? 0),
		refundedCents: Number(row?.refundedCents ?? 0),
		lineCount: Number(row?.lineCount ?? 0),
	};
}

export interface RawProduct {
	productId: string;
	name: string;
	shopName: string | null;
	unit: "unit" | "liter" | "kg";
	quantity: number;
	cents: number;
	lines: number;
}

/**
 * `quantity` est stocké en unités de base : deux pintes valent `1.0` litre.
 * On remonte donc `unit` pour que l'affichage choisisse le bon libellé au lieu
 * de présenter « 1 bière » là où il y en a eu deux.
 */
export async function fetchTopProducts(
	userId: string,
	year: number,
	limit = 5,
): Promise<RawProduct[]> {
	const rows = await db
		.select({
			productId: products.id,
			name: products.name,
			shopName: shops.name,
			unit: products.unit,
			quantity: sql<number>`sum(coalesce(${transactions.quantity}, 1))`,
			cents: sql<number>`sum(abs(${transactions.amount}))`,
			lines: sql<number>`count(*)`,
		})
		.from(transactions)
		.innerJoin(products, eq(transactions.productId, products.id))
		.leftJoin(shops, eq(products.shopId, shops.id))
		.where(purchaseScope(userId, year))
		.groupBy(products.id, products.name, products.unit, shops.name)
		.orderBy(desc(sql`count(*)`))
		.limit(limit);

	return rows.map((r) => ({
		productId: r.productId,
		name: r.name,
		shopName: r.shopName,
		unit: r.unit as RawProduct["unit"],
		quantity: Number(r.quantity),
		cents: Number(r.cents),
		lines: Number(r.lines),
	}));
}

/** « Plutôt pinte ou plutôt demi ? » — la déclinaison la plus commandée. */
export async function fetchTopVariant(
	userId: string,
	year: number,
): Promise<{ name: string; lines: number } | null> {
	const [row] = await db
		.select({
			name: productVariants.name,
			lines: sql<number>`count(*)`,
		})
		.from(transactions)
		.innerJoin(productVariants, eq(transactions.productVariantId, productVariants.id))
		.where(purchaseScope(userId, year))
		.groupBy(productVariants.name)
		.orderBy(desc(sql`count(*)`))
		.limit(1);

	return row ? { name: row.name, lines: Number(row.lines) } : null;
}

export interface RawLatePurchase {
	day: string;
	hour: number;
	minute: number;
	productName: string | null;
	shopName: string | null;
}

/**
 * L'achat « le plus tard » de l'année. Une commande à 2 h du matin est plus
 * tardive qu'une commande à 23 h : on décale donc les petites heures après
 * minuit pour les classer à la fin de la soirée, pas au début de la journée.
 */
export async function fetchLatestPurchase(
	userId: string,
	year: number,
): Promise<RawLatePurchase | null> {
	const nightRank = sql`
		extract(hour from ${transactions.createdAt})
		+ case when extract(hour from ${transactions.createdAt}) < 6 then 24 else 0 end
	`;

	const [row] = await db
		.select({
			day: sql<string>`to_char(${transactions.createdAt}, 'YYYY-MM-DD')`,
			hour: sql<number>`extract(hour from ${transactions.createdAt})::int`,
			minute: sql<number>`extract(minute from ${transactions.createdAt})::int`,
			productName: products.name,
			shopName: shops.name,
		})
		.from(transactions)
		.leftJoin(products, eq(transactions.productId, products.id))
		.leftJoin(shops, eq(transactions.shopId, shops.id))
		.where(purchaseScope(userId, year))
		.orderBy(desc(nightRank), desc(sql`extract(minute from ${transactions.createdAt})`))
		.limit(1);

	return row
		? {
				day: row.day,
				hour: Number(row.hour),
				minute: Number(row.minute),
				productName: row.productName,
				shopName: row.shopName,
			}
		: null;
}

/** Les articles du jour record, une fois celui-ci identifié côté TypeScript. */
export async function fetchProductsOnDay(
	userId: string,
	/** Jour mural `YYYY-MM-DD`. */
	day: string,
	limit = 3,
): Promise<string[]> {
	const rows = await db
		.select({
			name: products.name,
			lines: sql<number>`count(*)`,
		})
		.from(transactions)
		.innerJoin(products, eq(transactions.productId, products.id))
		.where(
			and(
				eq(transactions.targetUserId, userId),
				eq(transactions.type, "PURCHASE"),
				validStatus,
				gte(transactions.createdAt, sql`${day}::date`),
				lt(transactions.createdAt, sql`${day}::date + interval '1 day'`),
			),
		)
		.groupBy(products.name)
		.orderBy(desc(sql`count(*)`))
		.limit(limit);

	return rows.map((r) => r.name);
}

/**
 * Rang au sein de la proms : on classe tous les comptes de la même promotion
 * sur leurs achats de l'année. `lte` plutôt que `lt` pour que deux ex æquo
 * obtiennent le même percentile.
 */
export async function fetchPromoRanking(
	promss: string,
	year: number,
): Promise<{ userId: string; cents: number }[]> {
	const rows = await db
		.select({
			userId: transactions.targetUserId,
			cents: sql<number>`sum(abs(${transactions.amount}))`,
		})
		.from(transactions)
		.innerJoin(users, eq(users.id, transactions.targetUserId))
		.where(
			and(
				eq(users.promss, promss),
				eq(users.isDeleted, false),
				eq(transactions.type, "PURCHASE"),
				validStatus,
				withinYear(transactions.createdAt, year),
			),
		)
		.groupBy(transactions.targetUserId)
		.orderBy(desc(sql`sum(abs(${transactions.amount}))`));

	return rows.map((r) => ({ userId: r.userId, cents: Number(r.cents) }));
}
