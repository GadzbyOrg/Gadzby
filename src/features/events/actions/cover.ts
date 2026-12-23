"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { events } from "@/db/schema/events";
import { authenticatedAction } from "@/lib/actions";

import { requireManagedEvent } from "../authorization";
import { deleteCover, saveCover } from "../cover-storage";
import { eventIdSchema, uploadCoverSchema } from "../schemas";

async function replaceCover(
	event: { id: string; coverImage: string | null },
	coverImage: string | null,
) {
	await db.update(events).set({ coverImage }).where(eq(events.id, event.id));
	await deleteCover(event.coverImage);
	revalidatePath("/", "layout");
}

export const uploadEventCover = authenticatedAction(
	uploadCoverSchema,
	async ({ eventId, file }, { session }) => {
		const event = await requireManagedEvent(eventId, session);
		await replaceCover(event, await saveCover(file));
		return { success: "Visuel enregistré" };
	},
	{ name: "uploadEventCover" },
);

export const removeEventCover = authenticatedAction(
	eventIdSchema,
	async ({ eventId }, { session }) => {
		const event = await requireManagedEvent(eventId, session);
		await replaceCover(event, null);
		return { success: "Visuel supprimé" };
	},
	{ name: "removeEventCover" },
);
