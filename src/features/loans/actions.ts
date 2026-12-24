"use server";

import { revalidatePath } from "next/cache";

import { SHOP_PERM } from "@/features/shops/permissions";
import { getShopOrThrow } from "@/features/shops/utils";
import { authenticatedAction } from "@/lib/actions";
import { LoanService } from "@/services/loan-service";

import { settleLoanSchema } from "./schemas";
import { formatCents } from "./utils";

export const settleLoanAction = authenticatedAction(
	settleLoanSchema,
	async ({ shopSlug, loanId, retainedAmount, reason, restock }, { session }) => {
		const shop = await getShopOrThrow(
			shopSlug,
			session.userId,
			session.permissions,
			SHOP_PERM.SELL,
		);

		const { refunded } = await LoanService.settleLoan({
			loanId,
			shopId: shop.id,
			staffId: session.userId,
			retainedAmount,
			reason,
			restock,
		});

		revalidatePath(`/shops/${shopSlug}`, "layout");
		revalidatePath("/");
		return { success: `Retour enregistré, ${formatCents(refunded)} remboursés` };
	},
	{ name: "settleLoanAction" },
);
