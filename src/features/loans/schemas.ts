import { z } from "zod";

export const MAX_REASON_LENGTH = 200;

export const settleLoanSchema = z
	.object({
		shopSlug: z.string(),
		loanId: z.string().uuid(),
		retainedAmount: z.number().int().min(0), // En centimes
		reason: z.string().trim().max(MAX_REASON_LENGTH).optional(),
		restock: z.boolean(),
	})
	.refine((data) => data.retainedAmount === 0 || Boolean(data.reason), {
		message: "Indique pourquoi la caution est retenue",
		path: ["reason"],
	});
