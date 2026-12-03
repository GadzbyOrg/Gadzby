"use server";

import { authenticatedAction } from "@/lib/actions";

import { retroYearSchema } from "./schemas";
import { getOrCreateRetro } from "./snapshot";

/**
 * Rétro de l'utilisateur courant. Toujours cantonnée à `session.userId` :
 * l'année est le seul paramètre accepté, il n'existe pas de chemin permettant
 * de demander la rétro de quelqu'un d'autre.
 */
export const getMyRetro = authenticatedAction(
	retroYearSchema,
	async ({ year }, { session }) => {
		const retro = await getOrCreateRetro(session.userId, year);
		return { retro };
	},
	{ name: "getMyRetro" },
);
