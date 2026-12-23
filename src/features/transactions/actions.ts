"use server";

import {
	asc,
	desc,
	eq,
	inArray,
	or,
	sql,
} from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { transactions, users } from "@/db/schema";
import { PUBLIC_USER_COLUMNS } from "@/db/user-columns";
import { authenticatedAction } from "@/lib/actions";
import { TransactionService } from "@/services/transaction-service";

import { getTransactionsQuery } from "./queries";
import {
	editTopupAmountSchema,
	topUpUserSchema,
	transactionQuerySchema,
	transferMoneySchema,
} from "./schemas";

export const getUserTransactionsAction = authenticatedAction(
	z.object({
		page: z.number().default(1),
		limit: z.number().default(50),
	}),
	async (data, { session }) => {
		const { page, limit } = data;
		const offset = (page - 1) * limit;

		// Query using Drizzle's query builder to get relations automatically
		const userTransactions = await db.query.transactions.findMany({
			where: eq(transactions.targetUserId, session.userId),
			orderBy: [desc(transactions.createdAt)],
			with: {
				shop: true,
				fams: true,
				product: true,
				issuer: { columns: PUBLIC_USER_COLUMNS },
				receiverUser: { columns: PUBLIC_USER_COLUMNS },
				targetUser: { columns: PUBLIC_USER_COLUMNS },
			},
			limit: limit,
			offset: offset,
		});

		return { success: "OK", data: userTransactions };
	},
	{ name: "getUserTransactionsAction" },
);

export const getAllTransactionsAction = authenticatedAction(
	transactionQuerySchema,
	async (data) => {
		const { page, limit, search, type, status, sort, startDate, endDate } = data;
		const offset = (page - 1) * limit;

        const start = startDate ? new Date(startDate) : undefined;
        const end = endDate ? new Date(endDate) : undefined;

		const queryOptions = await getTransactionsQuery(
			search,
			type,
			sort,
			undefined, // No limit on base where generation
			undefined,
            start,
            end,
            undefined,
            status
		);

        // STAGE 1: Get the "Visual Rows" (Group Keys)
        // Groups often share groupId. Singles have null groupId.
        // We want to paginate on the unique entities (Group or Single).
        
        let orderByClause = [desc(sql`MAX(${transactions.createdAt})`)];
        if (sort === "DATE_ASC") orderByClause = [asc(sql`MAX(${transactions.createdAt})`)];
        // Note: Sort by Amount is tricky with grouping, currently defaulting to Date for grouping structure
        // If sorting by Amount is strictly required for groups, we'd need SUM(amount).
        if (sort === "AMOUNT_DESC") orderByClause = [desc(sql`SUM(${transactions.amount})`)];
        if (sort === "AMOUNT_ASC") orderByClause = [asc(sql`SUM(${transactions.amount})`)];
        if (sort === "TYPE_DESC") orderByClause = [desc(sql`MIN(${transactions.type})`)];
        if (sort === "TYPE_ASC") orderByClause = [asc(sql`MIN(${transactions.type})`)];
        if (sort === "USER_DESC") orderByClause = [desc(sql`MIN(${users.nom})`), desc(sql`MIN(${users.prenom})`)];
        if (sort === "USER_ASC") orderByClause = [asc(sql`MIN(${users.nom})`), asc(sql`MIN(${users.prenom})`)];


		// STAGE 0: Count Total "Visual Rows" (Groups) for Pagination
		const countResult = await db
			.select({
				count: sql<number>`cast(count(distinct coalesce(${transactions.groupId}::text, ${transactions.id}::text)) as integer)`,
			})
			.from(transactions)
			.where(queryOptions.where);
			
		const totalCount = countResult[0]?.count || 0;

		const keysResult = await db
            .select({
                key: sql`COALESCE(${transactions.groupId}::text, ${transactions.id}::text)`.mapWith(String),
            })
            .from(transactions)
            .leftJoin(users, eq(transactions.targetUserId, users.id))
            .where(queryOptions.where)
            .groupBy(sql`COALESCE(${transactions.groupId}::text, ${transactions.id}::text)`)
            .orderBy(...orderByClause)
            .limit(limit)
            .offset(offset);

         
        const keys = keysResult.map((k: any) => k.key as string);

        if (keys.length === 0) {
            return { success: "OK", data: [], totalCount };
        }

        // STAGE 2: Fetch full details for these keys
        // If key is a groupId, we want all txs with that groupId.
        // If key is a txId, we want that tx (which has that id).
		 
		const allTransactions = await db.query.transactions.findMany({
            where: or(
                inArray(transactions.groupId, keys),
                inArray(sql`${transactions.id}::text`, keys)
            ),
            with: {
                shop: true,
				fams: true,
				product: true,
				issuer: { columns: PUBLIC_USER_COLUMNS },
				receiverUser: { columns: PUBLIC_USER_COLUMNS },
				targetUser: { columns: PUBLIC_USER_COLUMNS },
            },
            orderBy: [desc(transactions.createdAt)] 
        });

		return { success: "OK", data: allTransactions, totalCount };
	},
	{ name: "getAllTransactionsAction", permissions: ["ADMIN_ACCESS", "VIEW_TRANSACTIONS"] }
);

export const exportTransactionsAction = authenticatedAction(
	transactionQuerySchema, // Reuse same schema
	async (data) => {
		const { search, type, sort, startDate, endDate } = data;
        
        const start = startDate ? new Date(startDate) : undefined;
        const end = endDate ? new Date(endDate) : undefined;

		// No limit for export
		const queryOptions = await getTransactionsQuery(search, type, sort, undefined, undefined, start, end);

		 
		const txs = await db.query.transactions.findMany(queryOptions as any);

		const TYPE_LABELS: Record<string, string> = {
			PURCHASE: "Achat",
			TOPUP: "Rechargement",
			TRANSFER: "Virement",
			REFUND: "Remboursement",
			DEPOSIT: "Caution / Pénalité",
			ADJUSTMENT: "Ajustement",
		};
		const STATUS_LABELS: Record<string, string> = {
			COMPLETED: "Complété",
			CANCELLED: "Annulé",
			PENDING: "En attente",
			FAILED: "Échoué",
		};

		const formattedData = txs.map((t: any) => ({
			Date: new Date(t.createdAt).toLocaleString("fr-FR"),
			Type: TYPE_LABELS[t.type] ?? t.type,
			Statut: STATUS_LABELS[t.status] ?? t.status,
			"Montant (€)": (t.amount / 100).toFixed(2),
			Quantité: t.quantity != null && t.type === "PURCHASE" ? t.quantity : "",
			Portefeuille: t.walletSource === "FAMILY" ? "Fam'ss" : "Personnel",
			Utilisateur: t.targetUser
				? `${t.targetUser.nom} ${t.targetUser.prenom} (${t.targetUser.username})`
				: "",
			"Destinataire (virement)": t.receiverUser
				? `${t.receiverUser.nom} ${t.receiverUser.prenom} (${t.receiverUser.username})`
				: "",
			Auteur: t.issuer
				? `${t.issuer.nom} ${t.issuer.prenom} (${t.issuer.username})`
				: "",
			Description: t.description || "",
			Boutique: t.shop?.name || "",
			Produit: t.product?.name || "",
			"Fam'ss": t.fams?.name || "",
		}));

		return { success: "Export OK", data: formattedData };
	},
	{ name: "exportTransactionsAction", permissions: ["ADMIN_ACCESS", "VIEW_TRANSACTIONS"] }
);

export const cancelTransactionAction = authenticatedAction(
	z.object({ transactionId: z.string() }),
	async ({ transactionId }, { session }) => {
		const tx = await db.query.transactions.findFirst({
			where: eq(transactions.id, transactionId),
			with: { shop: true },
		});

		await TransactionService.cancelTransaction(transactionId, session.userId);
		revalidatePath("/admin");
		revalidatePath("/admin/users");
		if (tx?.shop?.slug) {
			revalidatePath(`/shops/${tx.shop.slug}`, "layout");
		}
		return { success: "Transaction annulée avec succès" };
	},
	{ name: "cancelTransactionAction", permissions: ["ADMIN_ACCESS", "CANCEL_TRANSACTIONS"] }
);

export const transferMoneyAction = authenticatedAction(
	transferMoneySchema,
	async (data, { session }) => {
		const { recipientId, amount, description } = data;

		await TransactionService.transferUserToUser(
			session.userId,
			recipientId,
			amount,
			description
		);
		revalidatePath("/transfer");
		revalidatePath("/");
		return { success: "Virement effectué avec succès" };
	},
	{ name: "transferMoneyAction" },
);

export const topUpUserAction = authenticatedAction(
	topUpUserSchema,
	async (data, { session }) => {
		const { targetUserId, amount, paymentMethod } = data;

		await TransactionService.topUpUser(
			session.userId,
			session.role,
			targetUserId,
			amount,
			paymentMethod
		);

		revalidatePath("/admin/users");
		revalidatePath("/credit");
		return { success: "Rechargement effectué avec succès" };
	},
	{ name: "topUpUserAction", permissions: ["TOPUP_USER", "ADMIN_ACCESS"] }
);

export const cancelTransactionGroupAction = authenticatedAction(
	z.object({ groupId: z.string() }),
	async ({ groupId }, { session }) => {
		const tx = await db.query.transactions.findFirst({
			where: eq(transactions.groupId, groupId),
			with: { shop: true },
		});

		const result = await TransactionService.cancelTransactionGroup(
			groupId,
			session.userId
		);
		revalidatePath("/admin");
		revalidatePath("/admin/transactions");
		revalidatePath("/");
		if (tx?.shop?.slug) {
			revalidatePath(`/shops/${tx.shop.slug}`, "layout");
		}
		return { success: `${result.count} transactions annulées avec succès` };
	},
	{ name: "cancelTransactionGroupAction", permissions: ["ADMIN_ACCESS", "CANCEL_TRANSACTIONS"] }
);

export const updateTransactionQuantityAction = authenticatedAction(
	z.object({
		transactionId: z.string(),
		newQuantity: z.number().min(0),
	}),
	async ({ transactionId, newQuantity }, { session }) => {
		const tx = await db.query.transactions.findFirst({
			where: eq(transactions.id, transactionId),
			with: { shop: true },
		});

		const result = await TransactionService.updateTransactionQuantity(
			transactionId,
			newQuantity,
			session.userId
		);
		revalidatePath("/admin");
		revalidatePath("/admin/transactions");
		revalidatePath("/");
		if (tx?.shop?.slug) {
			revalidatePath(`/shops/${tx.shop.slug}`, "layout");
		}
		return { success: result.message || "Quantité mise à jour avec succès" };
	},
	{ name: "updateTransactionQuantityAction", permissions: ["ADMIN_ACCESS", "CANCEL_TRANSACTIONS"] }
);

export const editTopupAmountAction = authenticatedAction(
	editTopupAmountSchema,
	async ({ transactionId, amount }, { session }) => {
		await TransactionService.editTopupAmount(transactionId, amount, session.userId);
		revalidatePath("/credit");
		return { success: "Rechargement modifié avec succès" };
	},
	{ name: "editTopupAmountAction", permissions: ["TOPUP_USER", "ADMIN_ACCESS"] }
);
