import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { retroSnapshots } from "@/db/schema";

import { computeRetro } from "./compute";
import { isSnapshotFresh } from "./freshness";
import { RETRO_PAYLOAD_VERSION, type RetroPayload } from "./types";

/**
 * Sert la rétro depuis l'instantané, en la calculant à la première demande.
 *
 * Un instantané est recalculé s'il vient d'une version antérieure du payload,
 * ou s'il a été pris avant la fin de l'année (voir `isSnapshotFresh`).
 */
export async function getOrCreateRetro(userId: string, year: number): Promise<RetroPayload> {
	const existing = await db.query.retroSnapshots.findFirst({
		where: and(eq(retroSnapshots.userId, userId), eq(retroSnapshots.year, year)),
	});

	if (existing && isSnapshotFresh(year, existing.generatedAt, new Date())) {
		const cached = existing.payload as RetroPayload;
		if (cached.version === RETRO_PAYLOAD_VERSION) return cached;
	}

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
