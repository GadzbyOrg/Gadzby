import { randomUUID } from "crypto";

import type { productLoans, products, transactions } from "@/db/schema";
import { AppError } from "@/lib/errors";

export const MAX_LOAN_UNITS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

type TransactionInsert = typeof transactions.$inferInsert;
type LoanInsert = typeof productLoans.$inferInsert;
type LoanProduct = Pick<
	typeof products.$inferSelect,
	"id" | "shopId" | "name" | "fcv" | "depositAmount" | "loanDurationDays"
>;

interface LoanLinesInput {
	product: LoanProduct;
	quantity: number;
	variantId?: string;
	issuerId: string;
	borrowerId: string;
	walletSource: "PERSONAL" | "FAMILY";
	famsId: string | null;
	/** Ligne d'achat des frais, si l'emprunt est payant. */
	feeTransactionId: string | null;
	now?: Date;
}

/** Ligne de caution (une par ligne de panier) et emprunts (un par objet). */
export function buildLoanLines({
	product,
	quantity,
	variantId,
	issuerId,
	borrowerId,
	walletSource,
	famsId,
	feeTransactionId,
	now = new Date(),
}: LoanLinesInput): { deposit: TransactionInsert; loans: LoanInsert[] } {
	const unitDeposit = product.depositAmount ?? 0;
	if (unitDeposit <= 0) throw new AppError(`Caution invalide pour ${product.name}`);
	if (variantId || !Number.isInteger(quantity) || quantity < 1) {
		throw new AppError(`${product.name} s'emprunte uniquement à l'unité`);
	}
	if (quantity > MAX_LOAN_UNITS) {
		throw new AppError(`Maximum ${MAX_LOAN_UNITS} emprunts de ${product.name} à la fois`);
	}

	const depositTransactionId = randomUUID();
	const dueAt = product.loanDurationDays
		? new Date(now.getTime() + product.loanDurationDays * DAY_MS)
		: null;

	return {
		deposit: {
			id: depositTransactionId,
			amount: -unitDeposit * quantity,
			type: "DEPOSIT",
			walletSource,
			issuerId,
			targetUserId: borrowerId,
			shopId: product.shopId,
			productId: product.id,
			quantity,
			famsId,
			description: `Caution ${product.name} x${quantity}`,
		},
		loans: Array.from({ length: quantity }, () => ({
			shopId: product.shopId,
			productId: product.id,
			borrowerId,
			walletSource,
			famsId,
			depositAmount: unitDeposit,
			stockQuantity: product.fcv || 1,
			dueAt,
			depositTransactionId,
			feeTransactionId,
		})),
	};
}
