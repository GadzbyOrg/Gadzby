import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { retroSnapshots } from "@/db/schema";

import { computeRetro } from "./compute";
import { RETRO_PAYLOAD_VERSION, type RetroPayload } from "./types";

/**
 * Sert la rétro depuis l'instantané, en la calculant à la première demande.
 *
 * Un instantané produit par une version antérieure du payload est recalculé :
 * c'est le seul mécanisme d'invalidation, et il suffit tant que la rétro reste
 * en lecture seule une fois l'année écoulée.
 */
export async function getOrCreateRetro(userId: string, year: number): Promise<RetroPayload> {
	const existing = await db.query.retroSnapshots.findFirst({
		where: and(eq(retroSnapshots.userId, userId), eq(retroSnapshots.year, year)),
	});

	const cached = existing?.payload as RetroPayload | undefined;
	if (cached?.version === RETRO_PAYLOAD_VERSION) return cached;

	const payload = await computeRetro(userId, year);

	await db
		.insert(retroSnapshots)
		.values({ userId, year, payload })
		.onConflictDoUpdate({
			target: [retroSnapshots.userId, retroSnapshots.year],
			set: { payload, generatedAt: new Date() },
		});

	return payload;
}
