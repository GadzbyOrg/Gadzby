"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { eventParticipants } from "@/db/schema/event-participants";
import { events } from "@/db/schema/events";
import { users } from "@/db/schema/users";
import { checkShopPermission } from "@/features/shops/utils";
import { authenticatedAction } from "@/lib/actions";

import {
	importRegistrations,
	registerParticipant,
	unregisterParticipant,
} from "../registration";
import {
	importParticipantsListSchema,
	importParticipantsSchema,
	joinEventSchema,
	leaveEventSchema,
	updateParticipantSchema,
} from "../schemas";

export const joinEvent = authenticatedAction(
	joinEventSchema,
	async (data, { session }) => {
		const targetUserId = data.userId || session.userId;
		const event = await db.query.events.findFirst({
			where: eq(events.id, data.eventId),
		});

		if (!event) return { error: "Event not found" };

		if (event.type === "COMMERCIAL") {
			return {
				error:
					"Les inscriptions sont désactivées pour les événements commerciaux.",
			};
		}

		if (targetUserId === session.userId) {
			const isOpen = event.status === "OPEN";
			if (!event.allowSelfRegistration || !isOpen) {
				const authorized = await checkShopPermission(
					session.userId,
					session.permissions,
					event.shopId,
					"MANAGE_EVENTS"
				);
				if (!authorized) {
					return {
						error: isOpen
							? "Self-registration not allowed"
							: "Les inscriptions ne sont pas ouvertes.",
					};
				}
			}
		} else {
			const authorized = await checkShopPermission(
				session.userId,
				session.permissions,
				event.shopId,
				"MANAGE_EVENTS"
			);
			if (!authorized) return { error: "Unauthorized to add other users" };
		}

		const isNew = await registerParticipant(
			{ eventId: event.id, userId: targetUserId, issuerId: session.userId },
			event.status
		);
		if (!isNew) return { success: "Already joined" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Joined successfully" };
	},
	{ name: "joinEvent" },
);

export const leaveEvent = authenticatedAction(
	leaveEventSchema,
	async (data, { session }) => {
		const targetUserId = data.userId || session.userId;
		const event = await db.query.events.findFirst({
			where: eq(events.id, data.eventId),
		});
		if (!event) return { error: "Event not found" };

		if (event.status === "STARTED") {
			return {
				error: "L'événement a commencé, impossible de quitter ou retirer un participant.",
			};
		}
		if (event.status === "CLOSED" || event.status === "ARCHIVED") {
			return { error: "L'événement est clôturé ou archivé." };
		}

		if (session.userId !== targetUserId) {
			const authorized = await checkShopPermission(
				session.userId,
				session.permissions,
				event.shopId,
				"MANAGE_EVENTS"
			);
			if (!authorized) return { error: "Unauthorized" };
		}

		const wasRegistered = await unregisterParticipant({
			eventId: event.id,
			userId: targetUserId,
			issuerId: session.userId,
		});
		if (!wasRegistered) return { error: "Cet utilisateur n'est pas inscrit." };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Left event" };
	},
	{ name: "leaveEvent" },
);

export const updateParticipant = authenticatedAction(
	updateParticipantSchema,
	async (data, { session }) => {
		const event = await db.query.events.findFirst({
			where: eq(events.id, data.eventId),
		});
		if (!event) return { error: "Event not found" };

		const authorized = await checkShopPermission(
			session.userId,
			session.permissions,
			event.shopId,
			"MANAGE_EVENTS"
		);
		if (!authorized) return { error: "Unauthorized" };

		await db
			.update(eventParticipants)
			.set({
				weight: data.weight,
				status: data.status,
			})
			.where(
				and(
					eq(eventParticipants.eventId, data.eventId),
					eq(eventParticipants.userId, data.userId)
				)
			);

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Participant updated" };
	},
	{ name: "updateParticipant" },
);

export const importParticipants = authenticatedAction(
	importParticipantsSchema,
	async (data, { session }) => {
		const event = await db.query.events.findFirst({
			where: eq(events.id, data.eventId),
		});
		if (!event) return { error: "Event not found" };

		const authorized = await checkShopPermission(
			session.userId,
			session.permissions,
			event.shopId,
			"MANAGE_EVENTS"
		);
		if (!authorized) return { error: "Unauthorized" };

		if (event.status === "STARTED") {
			return {
				error:
					"L'événement a commencé, impossible d'importer des participants.",
			};
		}

		if (event.type === "COMMERCIAL") {
			return {
				error:
					"Impossible d'importer des participants pour un événement commercial.",
			};
		}

		let usersToImport: { id: string }[] = [];

		if (data.promss) {
			usersToImport = await db.query.users.findMany({
				where: eq(users.promss, data.promss),
				columns: { id: true },
			});
		} else if (data.bucque) {
			usersToImport = await db.query.users.findMany({
				where: eq(users.bucque, data.bucque),
				columns: { id: true },
			});
		}

		await importRegistrations(
			event.id,
			usersToImport.map((u) => ({ userId: u.id, weight: 1 }))
		);

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: `Imported ${usersToImport.length} users` };
	},
	{ name: "importParticipants" },
);

export const importParticipantsFromList = authenticatedAction(
	importParticipantsListSchema,
	async (data, { session }) => {
		const event = await db.query.events.findFirst({
			where: eq(events.id, data.eventId),
		});
		if (!event) return { error: "Event not found" };

		const authorized = await checkShopPermission(
			session.userId,
			session.permissions,
			event.shopId,
			"MANAGE_EVENTS"
		);
		if (!authorized) return { error: "Unauthorized" };

		if (event.status === "STARTED") {
			return {
				error:
					"L'événement a commencé, impossible d'importer des participants.",
			};
		}

		if (event.type === "COMMERCIAL") {
			return {
				error:
					"Impossible d'importer des participants pour un événement commercial.",
			};
		}

		if (data.data.length === 0) return { success: "No data" };

		// Remove duplicates and empty strings
		const uniqueIdentifiers = Array.from(
			new Set(data.data.map((d) => d.identifier).filter(Boolean))
		);

		// Find users by username (num'ss + prom'ss)
		const usersFound = await db.query.users.findMany({
			where: inArray(users.username, uniqueIdentifiers),
			columns: { id: true, username: true },
		});

		const weightMap = new Map(data.data.map((d) => [d.identifier, d.weight || 1]));
		await importRegistrations(
			event.id,
			usersFound.map((u) => ({ userId: u.id, weight: weightMap.get(u.username) || 1 }))
		);

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { count: usersFound.length };
	},
	{ name: "importParticipantsFromList" },
);
