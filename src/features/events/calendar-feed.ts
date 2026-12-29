import "server-only";

import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarFeeds } from "@/db/schema/calendar-feeds";
import { users } from "@/db/schema/users";

const TOKEN_BYTES = 32;

const createToken = () => randomBytes(TOKEN_BYTES).toString("base64url");
const toPath = (token: string) => `/api/calendar/${token}.ics`;

/** Chemin du lien d'abonnement, créé à la première demande. */
export async function getOrCreateFeedPath(userId: string): Promise<string> {
	await db
		.insert(calendarFeeds)
		.values({ userId, token: createToken() })
		.onConflictDoNothing({ target: calendarFeeds.userId });

	const [feed] = await db
		.select({ token: calendarFeeds.token })
		.from(calendarFeeds)
		.where(eq(calendarFeeds.userId, userId));
	return toPath(feed.token);
}

/** Remplace le lien : l'ancien cesse immédiatement de fonctionner. */
export async function resetFeedPath(userId: string): Promise<string> {
	const token = createToken();
	await db
		.insert(calendarFeeds)
		.values({ userId, token })
		.onConflictDoUpdate({
			target: calendarFeeds.userId,
			set: { token, createdAt: new Date() },
		});
	return toPath(token);
}

/** Utilisateur du lien, ou null si le lien est inconnu ou le compte désactivé. */
export async function findFeedUserId(token: string): Promise<string | null> {
	const [feed] = await db
		.select({ userId: users.id, isAsleep: users.isAsleep, isDeleted: users.isDeleted })
		.from(calendarFeeds)
		.innerJoin(users, eq(users.id, calendarFeeds.userId))
		.where(eq(calendarFeeds.token, token));
	if (!feed || feed.isAsleep || feed.isDeleted) return null;
	return feed.userId;
}
