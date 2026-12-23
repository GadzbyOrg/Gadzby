"use server";

import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { users } from "@/db/schema";
import { transactions } from "@/db/schema";
import { WITHOUT_USER_SECRETS } from "@/db/user-columns";
import { getLoginHideUserDetails } from "@/features/settings/queries";
import { canSellInAnyShop } from "@/features/shops/utils";
import { authenticatedAction } from "@/lib/actions";
import { verifySession } from "@/lib/session";
import { UserService } from "@/services/user-service";

import {
	adminDeleteUserSchema,
	adminUpdateUserSchema,
	changeSelfPasswordSchema,
	createUserSchema,
	importUserRowSchema,
	importUsersBatchSchema,
	renamePromssSchema,
	toggleUserStatusSchema,
	updateUserSchema,
} from "./schemas";

export const updateUserAction = authenticatedAction(
	updateUserSchema,
	async (data, { session }) => {
		await UserService.update(session.userId, data);

		revalidatePath("/settings");
		return { success: "Profil mis à jour avec succès" };
	},
	{ name: "updateUserAction" },
);

export async function getUsers(
	page = 1,
	limit = 20,
	search = "",
	sort: string | null = null,
	order: "asc" | "desc" | null = null,
	role: string | null = null,
	promss: string | null = null,
	status: string | null = null
) {
	const session = await verifySession();
	if (
		!session ||
		!(
			session.permissions.includes("ADMIN_ACCESS") ||
			session.permissions.includes("MANAGE_USERS")
		)
	) {
		return { error: "Non autorisé" };
	}

	const offset = (page - 1) * limit;

	try {
		const conditions = [eq(users.isDeleted, false)];

		if (search) {
			conditions.push(
				or(
					ilike(users.username, `%${search}%`),
					ilike(users.nom, `%${search}%`),
					ilike(users.prenom, `%${search}%`),
					ilike(users.email, `%${search}%`),
					ilike(users.bucque, `%${search}%`)
				)!
			);
		}

		if (role) {
			const isUuid =
				/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
					role
				);
			if (isUuid) {
				conditions.push(eq(users.roleId, role));
			}
		}

		if (promss) {
			conditions.push(eq(users.promss, promss));
		}

		if (status === "active") {
			conditions.push(or(eq(users.isAsleep, false), isNull(users.isAsleep))!);
		} else if (status === "inactive") {
			conditions.push(eq(users.isAsleep, true));
		}

		const whereCondition = and(...conditions);

		const [allUsers, countResult] = await Promise.all([
			db.query.users.findMany({
				where: whereCondition,
				columns: WITHOUT_USER_SECRETS,
				orderBy: (t, { asc, desc }) => {
					if (sort) {
						const sortKey = sort === "role" ? "roleId" : sort;
						const column = t[sortKey as keyof typeof t];
						if (column) {
							return (order === "desc") ? [desc(column)] : [asc(column)];
						}
					}
					return [desc(t.username)];
				},
				limit: limit,
				offset: offset,
				with: {
					role: true,
				},
			}),
			db.select({ count: count() }).from(users).where(whereCondition)
		]);

		const totalCount = countResult[0]?.count || 0;

		return { users: allUsers, totalCount };
	} catch (error) {
		console.error("Failed to fetch users:", error);
		return { error: "Erreur lors de la récupération des utilisateurs" };
	}
}

export const getPromssListAction = authenticatedAction(
	z.object({}),
	async () => {
		const result = await db
			.selectDistinct({ promss: users.promss })
			.from(users)
			.where(sql`${users.promss} != '' AND ${users.promss} IS NOT NULL`)
			.orderBy(desc(users.promss));

		return { promss: result.map((r) => r.promss).filter(Boolean) as string[] };
	},
	{ name: "actions.getPromssListAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export const adminUpdateUserAction = authenticatedAction(
	adminUpdateUserSchema,
	async (data, { session }) => {
		await UserService.adminUpdate(data.userId, session.userId, data);

		revalidatePath("/admin/users");
		return { success: "Utilisateur mis à jour avec succès" };
	},
	{ name: "adminUpdateUserAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export const getUserTransactions = authenticatedAction(
	z.object({ userId: z.uuid(), limit: z.number().default(50) }),
	async (data) => {
		const { userId, limit } = data;

		try {
			const history = await db.query.transactions.findMany({
				where: (transactions, { eq }) =>
					eq(transactions.targetUserId, userId),
				orderBy: [desc(transactions.createdAt)],
				limit: limit,
				with: {
					issuer: {
						columns: {
							id: true,
							username: true,
							prenom: true,
							nom: true,
						},
					},
					targetUser: {
						columns: {
							id: true,
							username: true,
							prenom: true,
							nom: true,
						},
					},
					receiverUser: {
						columns: {
							id: true,
							username: true,
							prenom: true,
							nom: true,
						},
					},
					fams: {
						columns: {
							id: true,
							name: true,
						},
					},
					shop: {
						columns: {
							name: true,
						},
					},
					product: {
						columns: {
							name: true,
						},
					},
				},
			});

			return { transactions: history };
		} catch (error) {
			console.error("Failed to fetch user transactions:", error);
			return { error: "Erreur lors de la récupération de l'historique" };
		}
	},
	{ name: "getUserTransactions", permissions: ["ADMIN_ACCESS", "VIEW_TRANSACTIONS"] }
);

export const createUserAction = authenticatedAction(
	createUserSchema,
	async (data) => {
		await UserService.create(data);

		revalidatePath("/admin/users");
		return { success: "Utilisateur créé avec succès" };
	},
	{ name: "createUserAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);


export const importUsersBatchAction = authenticatedAction(
	importUsersBatchSchema,
	async (data) => {
		const { rows: rawRows } = data;

		// server-side mapping to match what ExcelImportModal used to do
		const mappedRows = rawRows.map((row: Record<string, any>) => {
			const s = (v: any) => (typeof v === "string" ? v.trim() : v);
			return {
				nom: s(row["Nom"] || row["nom"]),
				prenom: s(row["Prenom"] || row["Prénom"] || row["prenom"]),
				email: s(row["Email"] || row["email"]),
				phone: s(row["Phone"] || row["phone"] || row["téléphone"]),
				bucque: s(row["Bucque"] || row["bucque"] || ""),
				promss: String(s(row["Promss"] || row["promss"] || "")),
				nums: String(s(row["Nums"] || row["nums"] || "")),
				tabagnss: s(row["Tabagn'ss"] || row["Tabagnss"] || row["tabagnss"] || "Chalon'ss"),
				username: s(row["Username"] || row["username"] || ""),
				balance: row["Balance"] || row["balance"] || 0,
			};
		});

		// Validate mapped rows against the strict schema
		const parseResult = z.array(importUserRowSchema).safeParse(mappedRows);

		if (!parseResult.success) {
			const errorMsg = parseResult.error.issues.map((e: z.ZodIssue) => `${e.path.join(".")}: ${e.message}`).join(", ");
			return { error: `Erreur de validation: ${errorMsg}` };
		}

		const rows = parseResult.data;

		try {
			const result = await UserService.importBatch(rows);
			const { successCount, skippedCount, failCount, skipped, errors } = result;

			revalidatePath("/admin/users");

			let summary = `Import terminé: ${successCount} importés`;
			if (skippedCount > 0) summary += `, ${skippedCount} ignorés (déjà existants)`;
			if (failCount > 0) summary += `, ${failCount} erreurs`;

			return {
				success: summary,
				importedCount: successCount,
				skippedCount,
				failCount,
				skipped,
				errors: failCount > 0 ? errors : undefined
			};
		} catch (error) {
			console.error("Failed to import users batch:", error);
			return { error: "Erreur lors de l'import du lot" };
		}
	},
	{ name: "importUsersBatchAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export const renamePromssAction = authenticatedAction(
	renamePromssSchema,
	async ({ fromPromss, toPromss }) => {
		const { updatedCount, renamedUsernameCount } = await UserService.renamePromss(
			fromPromss,
			toPromss,
		);

		revalidatePath("/admin/users");
		return {
			success: `${updatedCount} utilisateur(s) passé(s) de ${fromPromss} à ${toPromss}, ${renamedUsernameCount} username(s) mis à jour`,
			data: { toPromss },
		};
	},
	{ name: "renamePromssAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export const hardDeleteUserAction = authenticatedAction(
	adminDeleteUserSchema,
	async (data) => {
		const { userId } = data;
		try {
			await UserService.delete(userId);
			revalidatePath("/admin/users");
			return { success: "Utilisateur supprimé avec succès" };
		} catch (error) {
			return { error: error instanceof Error ? error.message : "Erreur lors de la suppression" };
		}
	},
	{ name: "hardDeleteUserAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export const toggleUserStatusAction = authenticatedAction(
	toggleUserStatusSchema,
	async (data) => {
		const { userId, isAsleep } = data;
		try {
			await UserService.toggleStatus(userId, isAsleep);

			revalidatePath("/admin/users");
			return {
				success: isAsleep ? "Utilisateur désactivé" : "Utilisateur réactivé",
			};
		} catch (error) {
			console.error("Failed to toggle user status:", error);
			return { error: "Erreur lors de la modification du statut" };
		}
	},
	{ name: "toggleUserStatusAction", permissions: ["ADMIN_ACCESS", "MANAGE_USERS"] }
);

export async function searchUsersPublicAction(query: string) {
	const session = await verifySession();
	try {
		if (session) {
			return { users: await UserService.searchPublic(query, session.userId) };
		}

		// Page de connexion : appel anonyme, on ne renvoie que ce qui s'affiche.
		const [found, isHidden] = await Promise.all([
			UserService.searchPublic(query),
			getLoginHideUserDetails(),
		]);
		if (!isHidden) return { users: found };
		return {
			users: found.map(({ id, username, promss }) => ({ id, username, promss })),
		};
	} catch (error) {
		console.error("Failed to search users:", error);
		return { error: "Erreur lors de la recherche" };
	}
}

/** Recherche de la caisse : expose les soldes, donc réservée aux vendeurs. */
export async function searchUsersWithBalanceAction(query: string) {
	const session = await verifySession();
	if (!session || !(await canSellInAnyShop(session.userId, session.permissions))) {
		return { error: "Non autorisé" };
	}

	try {
		const users = await UserService.searchWithBalance(query);
		return { users };
	} catch (error) {
		console.error("Failed to search users:", error);
		return { error: "Erreur lors de la recherche" };
	}
}

export const changeSelfPasswordAction = authenticatedAction(
	changeSelfPasswordSchema,
	async (data, { session }) => {
		const { currentPassword, newPassword } = data;

		try {
			await UserService.changePassword(session.userId, currentPassword, newPassword);
			return { success: "Mot de passe modifié avec succès" };

		} catch (error) {
			return { error: error instanceof Error ? error.message : "Erreur lors du changement de mot de passe" };
		}
	},
	{ name: "changeSelfPasswordAction" },
);

export const updateUserPreferencesAction = authenticatedAction(
	z.object({ preferredDashboardPath: z.string() }),
	async ({ preferredDashboardPath }, { session }) => {
		await db.update(users)
			.set({ preferredDashboardPath })
			.where(eq(users.id, session.userId));

		revalidatePath("/settings");
		return { success: "Préférences mises à jour" };
	},
	{ name: "updateUserPreferencesAction" },
);
