import "server-only";

import { and, asc, desc, eq, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { type LoanStatus, productLoans } from "@/db/schema";
import { PUBLIC_USER_COLUMNS } from "@/db/user-columns";

const HISTORY_LIMIT = 100;

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/**
 * Sous-requêtes en SQL brut : dans un `where` relationnel, Drizzle réécrit toute
 * colonne avec l'alias de la table principale, y compris celles d'autres tables.
 */
function matchesSearch(search: string) {
	const pattern = `%${escapeLike(search)}%`;
	return or(
		sql`exists (select 1 from products p where p.id = ${productLoans.productId} and p.name ilike ${pattern})`,
		sql`exists (select 1 from users u where u.id = ${productLoans.borrowerId} and (
			u.username ilike ${pattern}
			or u.bucque ilike ${pattern}
			or u.prenom || ' ' || u.nom ilike ${pattern}
			or u.nom || ' ' || u.prenom ilike ${pattern}
		))`,
	);
}

/** L'appelant doit avoir vérifié la permission SELL sur la boquette. */
export async function getShopLoans(shopId: string, status: LoanStatus, search = "") {
	return db.query.productLoans.findMany({
		where: and(
			eq(productLoans.shopId, shopId),
			eq(productLoans.status, status),
			search ? matchesSearch(search) : undefined,
		),
		with: {
			product: { columns: { name: true } },
			borrower: { columns: PUBLIC_USER_COLUMNS },
			settler: { columns: PUBLIC_USER_COLUMNS },
			fams: { columns: { name: true } },
		},
		// Échéance la plus ancienne d'abord : les retards arrivent en tête.
		orderBy:
			status === "ACTIVE"
				? [sql`${productLoans.dueAt} asc nulls last`, asc(productLoans.borrowedAt)]
				: [desc(productLoans.settledAt)],
		limit: status === "ACTIVE" ? undefined : HISTORY_LIMIT,
	});
}

export type ShopLoan = Awaited<ReturnType<typeof getShopLoans>>[number];

export async function getHeldDeposits(shopId: string): Promise<{ count: number; total: number }> {
	const [row] = await db
		.select({
			count: sql<number>`count(*)`.mapWith(Number),
			total: sql<number>`coalesce(sum(${productLoans.depositAmount}), 0)`.mapWith(Number),
		})
		.from(productLoans)
		.where(and(eq(productLoans.shopId, shopId), eq(productLoans.status, "ACTIVE")));
	return row;
}

export async function getActiveLoansOf(userId: string) {
	return db.query.productLoans.findMany({
		where: and(eq(productLoans.borrowerId, userId), eq(productLoans.status, "ACTIVE")),
		with: {
			product: { columns: { name: true } },
			shop: { columns: { name: true } },
		},
		orderBy: [sql`${productLoans.dueAt} asc nulls last`, asc(productLoans.borrowedAt)],
	});
}
