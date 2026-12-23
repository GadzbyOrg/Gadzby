import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { events } from "@/db/schema/events";
import { checkShopPermission } from "@/features/shops/utils";
import { AppError } from "@/lib/errors";

/**
 * Renvoie l'événement si l'utilisateur gère les événements de SA boquette.
 * La boquette est toujours lue en base.
 */
export async function requireManagedEvent(
	eventId: string,
	session: { userId: string; permissions: string[] },
) {
	const event = await db.query.events.findFirst({
		where: eq(events.id, eventId),
		columns: { id: true, shopId: true, coverImage: true },
	});
	if (!event) throw new AppError("Événement introuvable", { status: 404 });

	const authorized = await checkShopPermission(
		session.userId,
		session.permissions,
		event.shopId,
		"MANAGE_EVENTS",
	);
	if (!authorized) throw new AppError("Non autorisé", { status: 403 });
	return event;
}
