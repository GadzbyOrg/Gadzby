import bcrypt from "bcryptjs";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { existsSync } from "fs";
import { unlink } from "fs/promises";
import { join } from "path";

import { db } from "@/db";
import {
	famsMembers,
	productLoans,
	roles,
	shopUsers,
	transactions,
	users,
} from "@/db/schema";
import type { ImportReadyRow } from "@/features/users/import-parser";
import type { Tbk } from "@/features/users/schemas";
import { AppError } from "@/lib/errors";

const UPLOAD_DIR = join(process.cwd(), "uploads", "avatars");

export class UserService {
	static async update(
		userId: string,
		data: {
			email: string;
			phone?: string | null;
			bucque?: string | null;
			preferredDashboardPath?: string | null;
		},
	) {
		await db
			.update(users)
			.set({
				phone: data.phone || null,
				bucque: data.bucque || null,
				email: data.email.toLowerCase(),
				preferredDashboardPath: data.preferredDashboardPath || null,
			})
			.where(eq(users.id, userId));
	}

	static async adminUpdate(
		targetUserId: string,
		adminUserId: string,
		data: {
			nom: string;
			prenom: string;
			email: string;
			phone?: string | null;
			bucque?: string | null;
			promss: string;
			nums?: string | null;
			tabagnss?: Tbk;
			username?: string | null;
			roleId: string;
			balance: number;
			isAsleep: boolean;
			newPassword?: string;
		},
	) {
		const {
			nom,
			prenom,
			nums,
			promss,
			username,
			balance,
			newPassword,
			email,
			phone,
			bucque,
			...rest
		} = data;

		const computedUsername =
			nums && nums.trim()
				? `${nums}${promss}`.toLowerCase()
				: `${prenom.trim().toLowerCase()}${nom.trim().toLowerCase()}`;

		const finalUsername =
			username && username.trim()
				? username.trim().toLowerCase()
				: computedUsername;

		await db.transaction(async (tx) => {
			// 1. Get current balance
			const currentUser = await tx.query.users.findFirst({
				where: eq(users.id, targetUserId),
				columns: { balance: true, isDeleted: true },
			});

			if (!currentUser) throw new AppError("Utilisateur non trouvé");
			if (currentUser.isDeleted)
				throw new AppError("Impossible de modifier un utilisateur supprimé");

			const diff = balance - currentUser.balance;

			// 2. If balance changed, log transaction
			if (diff !== 0) {
				await tx.insert(transactions).values({
					amount: diff,
					type: "ADJUSTMENT",
					walletSource: "PERSONAL",
					issuerId: adminUserId,
					targetUserId: targetUserId,
					description: "Mouvement exceptionnel (Correction Admin)",
				});
			}

			// 3. Update User
			await tx
				.update(users)
				.set({
					nom,
					prenom,
					email: email.toLowerCase(),
					nums: nums || null,
					promss: promss.toUpperCase(),
					username: finalUsername,
					balance,
					phone: phone || null,
					bucque: bucque || null,
					tabagnss: rest.tabagnss,
					...rest,
				})
				.where(eq(users.id, targetUserId));

			// 4. Update Password if provided
			if (newPassword && newPassword.trim() !== "") {
				const salt = await bcrypt.genSalt(10);
				const hash = await bcrypt.hash(newPassword, salt);
				await tx
					.update(users)
					.set({ passwordHash: hash })
					.where(eq(users.id, targetUserId));
			}
		});
	}

	static async create(data: {
		nom: string;
		prenom: string;
		email: string;
		phone?: string | null;
		bucque?: string | null;
		promss: string;
		nums?: string | null;
		tabagnss: Tbk;
		password: string;
		roleId: string;
		balance: number;
	}) {
		const {
			nom,
			prenom,
			email,
			phone,
			bucque,
			promss,
			nums,
			tabagnss,
			password,
			roleId,
			balance,
		} = data;

		const username =
			nums && nums.trim()
				? `${nums}${promss}`.toLowerCase()
				: `${prenom.trim().toLowerCase()}${nom.trim().toLowerCase()}`;

		const existingUser = await db.query.users.findFirst({
			where: (users, { eq, or }) => {
				const conditions = [
					eq(users.username, username),
					eq(users.email, email),
				];
				if (phone) {
					conditions.push(eq(users.phone, phone));
				}
				return or(...conditions);
			},
		});

		if (existingUser) {
			throw new AppError(
				"Un utilisateur avec ce username, email ou téléphone existe déjà",
			);
		}

		const passwordHash = await bcrypt.hash(password, 10);

		await db.insert(users).values({
			nom,
			prenom,
			email: email.toLowerCase(),
			phone: phone || null,
			bucque: bucque || null,
			promss: promss.toUpperCase(),
			nums: nums || null,
			tabagnss: tabagnss,
			username,
			passwordHash,
			roleId,
			balance,
		});
	}

	static async delete(userId: string) {
		await db.transaction(async (tx) => {
			const user = await tx.query.users.findFirst({
				where: eq(users.id, userId),
				columns: { balance: true, roleId: true, image: true },
			});

			if (!user) throw new AppError("Utilisateur non trouvé");

			if (user.balance != 0) {
				throw new AppError(
					"Impossible de supprimer un utilisateur avec un solde positif.",
				);
			}

			const activeLoan = await tx.query.productLoans.findFirst({
				where: and(
					eq(productLoans.borrowerId, userId),
					eq(productLoans.status, "ACTIVE"),
				),
				columns: { id: true },
			});
			if (activeLoan) {
				throw new AppError(
					"Impossible de supprimer un utilisateur avec un emprunt sous caution en cours.",
				);
			}

			// Prevent deleting ADMIN users
			const role = await tx.query.roles.findFirst({
				where: eq(roles.id, user.roleId as string),
				columns: { name: true },
			});

			if (role?.name === "ADMIN") {
				throw new AppError(
					"Impossible de supprimer un utilisateur avec le rôle ADMIN.",
				);
			}

			await tx.delete(shopUsers).where(eq(shopUsers.userId, userId));
			await tx.delete(famsMembers).where(eq(famsMembers.userId, userId));

			// Delete avatar file if exists
			if (user.image) {
				const filePath = join(UPLOAD_DIR, user.image);
				if (existsSync(filePath)) {
					try {
						await unlink(filePath);
					} catch (e) {
						console.error("Failed to delete avatar file:", e);
					}
				}
			}

			const timestamp = Date.now();

			await tx
				.update(users)
				.set({
					nom: "Utilisateur Supprimé",
					prenom: ``,
					username: `deleted_user_${timestamp}`,
					passwordHash: "DELETED_USER_NO_ACCESS",
					bucque: "",
					promss: "",
					nums: "",
					roleId: null,
					isAsleep: true,
					emailVerified: null,
					email: `deleted_${timestamp}@gadzby.local`,
					phone: null,
					image: null,
					isDeleted: true,
				})
				.where(eq(users.id, userId));
		});
	}

	static async toggleStatus(userId: string, isAsleep: boolean) {
		await db.update(users).set({ isAsleep }).where(eq(users.id, userId));
	}

	/** Comptes existants qui empêchent l'import d'une ligne, par numéro de ligne. */
	static async findImportConflicts(
		rows: ImportReadyRow[],
	): Promise<Map<number, string[]>> {
		if (rows.length === 0) return new Map();

		const emails = rows.flatMap(({ data }) => data.email || []);
		const phones = rows.flatMap(({ data }) => data.phone || []);
		const existingUsers = await db.query.users.findMany({
			where: or(
				inArray(
					users.username,
					rows.map((row) => row.username),
				),
				emails.length > 0 ? inArray(users.email, emails) : undefined,
				phones.length > 0 ? inArray(users.phone, phones) : undefined,
			),
			columns: { username: true, email: true, phone: true },
		});

		const usernames = new Set(existingUsers.map((u) => u.username));
		const ownerByEmail = new Map(existingUsers.map((u) => [u.email, u.username]));
		const ownerByPhone = new Map(existingUsers.map((u) => [u.phone, u.username]));

		return new Map(
			rows.flatMap(({ line, username, data }): [number, string[]][] => {
				const emailOwner = data.email && ownerByEmail.get(data.email);
				const phoneOwner = data.phone && ownerByPhone.get(data.phone);
				const conflicts = [
					usernames.has(username) && `Identifiant ${username} déjà utilisé`,
					emailOwner && `Email ${data.email} déjà utilisé par ${emailOwner}`,
					phoneOwner && `Téléphone ${data.phone} déjà utilisé par ${phoneOwner}`,
				].filter((conflict): conflict is string => !!conflict);
				return conflicts.length > 0 ? [[line, conflicts]] : [];
			}),
		);
	}

	static async importBatch(rows: ImportReadyRow[]) {
		const userRole = await db.query.roles.findFirst({
			where: eq(roles.name, "USER"),
		});
		if (!userRole) throw new AppError("Rôle USER introuvable pour les imports");

		const conflicts = await UserService.findImportConflicts(rows);
		const usersToInsert = await Promise.all(
			rows
				.filter(({ line }) => !conflicts.has(line))
				.map(async ({ username, data }) => ({
					nom: data.nom,
					prenom: data.prenom,
					email: data.email || `${username}@gadzby.local`,
					phone: data.phone || null,
					bucque: data.bucque || null,
					promss: data.promss,
					nums: data.nums || null,
					tabagnss: data.tabagnss,
					username,
					passwordHash: await bcrypt.hash(
						Math.random().toString(36).slice(-10),
						10,
					),
					roleId: userRole.id,
					balance: Math.round((data.balance ?? 0) * 100),
				})),
		);

		if (usersToInsert.length > 0) {
			await db.insert(users).values(usersToInsert);
		}

		return {
			importedCount: usersToInsert.length,
			errors: [...conflicts].map(
				([line, reasons]) => `Ligne ${line} : ${reasons.join(", ")}`,
			),
		};
	}

	/**
	 * Renomme une prom'ss pour tous ses membres (ex : faute de frappe à l'import).
	 * Les usernames auto-générés (`nums + promss`) sont recalculés ; les usernames
	 * personnalisés et ceux sans nums (prenomnom) sont conservés.
	 * Tout ou rien : un conflit de username annule l'opération.
	 */
	static async renamePromss(
		fromPromss: string,
		toPromss: string,
	): Promise<{ updatedCount: number; renamedUsernameCount: number }> {
		// La casse stockée en base n'est pas homogène (ex : "An220") : la prom'ss
		// source est recherchée sans tenir compte de la casse, la cible est normalisée.
		const oldPromss = fromPromss.trim();
		const newPromss = toPromss.trim().toUpperCase();

		if (!oldPromss || !newPromss) {
			throw new AppError("Les deux prom'ss sont requises");
		}
		if (oldPromss === newPromss) {
			throw new AppError("La nouvelle prom'ss est identique à l'ancienne");
		}

		return db.transaction(async (tx) => {
			const members = await tx.query.users.findMany({
				where: and(
					sql`lower(${users.promss}) = ${oldPromss.toLowerCase()}`,
					eq(users.isDeleted, false),
				),
				columns: { id: true, username: true, nums: true },
			});

			if (members.length === 0) {
				throw new AppError(`Aucun utilisateur dans la prom'ss ${oldPromss}`);
			}

			const plan = members.map((member) => {
				const nums = member.nums?.trim();
				const isAutoUsername =
					!!nums && member.username === `${nums}${oldPromss}`.toLowerCase();
				return {
					id: member.id,
					username: isAutoUsername
						? `${nums}${newPromss}`.toLowerCase()
						: member.username,
					isRenamed: isAutoUsername,
				};
			});

			const newUsernames = plan
				.filter((p) => p.isRenamed)
				.map((p) => p.username);

			if (newUsernames.length > 0) {
				const taken = await tx.query.users.findMany({
					where: inArray(users.username, newUsernames),
					columns: { username: true },
				});
				if (taken.length > 0) {
					const list = taken.map((t) => t.username).join(", ");
					throw new AppError(
						`Renommage annulé : ces usernames existent déjà (${list})`,
					);
				}
			}

			for (const { id, username } of plan) {
				await tx
					.update(users)
					.set({ promss: newPromss, username })
					.where(eq(users.id, id));
			}

			return {
				updatedCount: plan.length,
				renamedUsernameCount: newUsernames.length,
			};
		});
	}

	static async changePassword(
		userId: string,
		currentPassword: string,
		newPassword: string,
	) {
		const user = await db.query.users.findFirst({
			where: eq(users.id, userId),
		});

		if (!user) throw new AppError("Utilisateur introuvable");

		const match = await bcrypt.compare(currentPassword, user.passwordHash);
		if (!match) {
			throw new AppError("Mot de passe actuel incorrect");
		}

		const salt = await bcrypt.genSalt(10);
		const hash = await bcrypt.hash(newPassword, salt);

		await db
			.update(users)
			.set({ passwordHash: hash })
			.where(eq(users.id, userId));
	}
	static async searchPublic(query: string, currentUserId?: string) {
		if (!query || query.length < 1) return [];

		const searchPattern = `%${query}%`;

		return await db.query.users.findMany({
			where: (users, { or, and, ilike, ne, eq }) => {
				const conditions = [
					eq(users.isDeleted, false),
					eq(users.isAsleep, false),
					or(
						ilike(users.username, searchPattern),
						ilike(users.nom, searchPattern),
						ilike(users.prenom, searchPattern),
						...(currentUserId ? [ilike(users.email, searchPattern)] : []),
						ilike(users.bucque, searchPattern),
					),
				];

				if (currentUserId) {
					conditions.push(ne(users.id, currentUserId));
				}

				return and(...conditions);
			},
			orderBy: (users, { asc, desc }) => [
				desc(sql`CASE WHEN ${users.username} ILIKE ${query} THEN 1 ELSE 0 END`),
				desc(
					sql`CASE WHEN ${users.username} ILIKE ${query + "%"} THEN 1 ELSE 0 END`,
				),
				asc(sql`LENGTH(${users.username})`),
				desc(users.promss),
				asc(users.username),
			],
			columns: {
				id: true,
				username: true,
				nom: true,
				prenom: true,
				image: true,
				bucque: true,
				promss: true,
				tabagnss: true,
			},
			limit: 10,
		});
	}

	static async searchWithBalance(query: string) {
		if (!query || query.length < 1) return [];

		const searchPattern = `%${query}%`;

		return await db.query.users.findMany({
			where: (users, { or, and, ilike, ne, eq }) => {
				const conditions = [
					eq(users.isDeleted, false),
					eq(users.isAsleep, false),
					or(
						ilike(users.username, searchPattern),
						ilike(users.nom, searchPattern),
						ilike(users.prenom, searchPattern),
						ilike(users.email, searchPattern),
						ilike(users.bucque, searchPattern),
					),
				];

				return and(...conditions);
			},
			orderBy: (users, { asc, desc }) => [
				desc(sql`CASE WHEN ${users.username} ILIKE ${query} THEN 1 ELSE 0 END`),
				desc(
					sql`CASE WHEN ${users.username} ILIKE ${query + "%"} THEN 1 ELSE 0 END`,
				),
				asc(sql`LENGTH(${users.username})`),
				desc(users.promss),
				asc(users.username),
			],
			columns: {
				id: true,
				username: true,
				nom: true,
				prenom: true,
				image: true,
				bucque: true,
				promss: true,
				tabagnss: true,
				balance: true,
			},
			limit: 10,
		});
	}
}
