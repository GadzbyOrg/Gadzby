import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { famss, productLoans, products, transactions, users } from "@/db/schema";
import { AppError } from "@/lib/errors";

interface SettleLoanInput {
	loanId: string;
	shopId: string;
	staffId: string;
	/** Part de la caution gardée par la boquette, en centimes. */
	retainedAmount: number;
	reason?: string;
	restock: boolean;
}

export class LoanService {
	/**
	 * Clôture un emprunt : la caution est rendue en entier, puis la part gardée
	 * est encaissée comme un achat pour compter dans les recettes de la boquette.
	 */
	static async settleLoan({
		loanId,
		shopId,
		staffId,
		retainedAmount,
		reason,
		restock,
	}: SettleLoanInput): Promise<{ refunded: number }> {
		const trimmedReason = reason?.trim();
		if (!Number.isInteger(retainedAmount) || retainedAmount < 0) {
			throw new AppError("Montant retenu invalide");
		}
		if (retainedAmount > 0 && !trimmedReason) {
			throw new AppError("Indique pourquoi la caution est retenue");
		}

		return db.transaction(async (tx) => {
			// Le verrou sérialise deux retours simultanés : le second voit RETURNED.
			const [loan] = await tx
				.select()
				.from(productLoans)
				.where(and(eq(productLoans.id, loanId), eq(productLoans.shopId, shopId)))
				.for("update");

			if (!loan) throw new AppError("Emprunt introuvable", { status: 404 });
			if (loan.status !== "ACTIVE") throw new AppError("Cet emprunt est déjà clôturé");
			if (retainedAmount > loan.depositAmount) {
				throw new AppError("Le montant retenu dépasse la caution");
			}

			const [product] = await tx
				.select({ name: products.name })
				.from(products)
				.where(eq(products.id, loan.productId));

			const refunded = loan.depositAmount - retainedAmount;
			if (refunded > 0) {
				if (loan.walletSource === "FAMILY") {
					if (!loan.famsId) throw new AppError("Fam'ss de l'emprunt introuvable");
					await tx
						.update(famss)
						.set({ balance: sql`${famss.balance} + ${refunded}` })
						.where(eq(famss.id, loan.famsId));
				} else {
					await tx
						.update(users)
						.set({ balance: sql`${users.balance} + ${refunded}` })
						.where(eq(users.id, loan.borrowerId));
				}
			}

			const line = {
				walletSource: loan.walletSource,
				famsId: loan.famsId,
				issuerId: staffId,
				targetUserId: loan.borrowerId,
				shopId: loan.shopId,
			};
			await tx.insert(transactions).values([
				{
					...line,
					amount: loan.depositAmount,
					type: "DEPOSIT" as const,
					productId: loan.productId,
					quantity: 1,
					description: `Caution rendue ${product.name}`,
				},
				// Sans productId : ce n'est pas une vente, et l'annuler ne restocke rien.
				...(retainedAmount > 0
					? [{
							...line,
							amount: -retainedAmount,
							type: "PURCHASE" as const,
							description: `Caution retenue : ${product.name}, ${trimmedReason}`,
						}]
					: []),
			]);

			if (restock) {
				await tx
					.update(products)
					.set({ stock: sql`${products.stock} + ${loan.stockQuantity}::double precision` })
					.where(eq(products.id, loan.productId));
			}

			await tx
				.update(productLoans)
				.set({
					status: "RETURNED",
					settledAt: new Date(),
					settledBy: staffId,
					retainedAmount,
					retentionReason: retainedAmount > 0 ? trimmedReason : null,
				})
				.where(eq(productLoans.id, loan.id));

			return { refunded };
		});
	}
}
