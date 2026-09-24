import { z } from "zod";

/** Première année où Gadzby a tourné en production. */
export const FIRST_RETRO_YEAR = 2024;

export const retroYearSchema = z.object({
	year: z.coerce
		.number()
		.int()
		.min(FIRST_RETRO_YEAR, "Année hors période")
		.max(new Date().getFullYear(), "Année hors période"),
});

export type RetroYearInput = z.infer<typeof retroYearSchema>;
