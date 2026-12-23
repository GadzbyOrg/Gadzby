import "server-only";

import { and, asc, gte, inArray, lt, or } from "drizzle-orm";

import { db } from "@/db";
import { events } from "@/db/schema/events";

import { type AgendaEvent, type DayKey, dayKeyToDate, toDayKey, toTimeKey } from "./agenda";

/**
 * Événements publiés des boquettes actives, à partir du jour `from` et, si
 * fourni, avant le jour `until`. La liste des participants ne sort pas d'ici.
 */
export async function fetchAgendaEvents(
	userId: string,
	from: DayKey,
	until?: DayKey,
): Promise<AgendaEvent[]> {
	const fromDate = dayKeyToDate(from);

	const rows = await db.query.events.findMany({
		where: and(
			inArray(events.status, ["OPEN", "STARTED"]),
			until ? lt(events.startDate, dayKeyToDate(until)) : undefined,
			or(gte(events.startDate, fromDate), gte(events.endDate, fromDate)),
		),
		orderBy: [asc(events.startDate), asc(events.name)],
		with: {
			shop: { columns: { name: true, isActive: true } },
			participants: { columns: { userId: true } },
		},
	});

	return rows
		.filter((event) => event.shop.isActive !== false)
		.map((event) => {
			const startDay = toDayKey(event.startDate);
			const endDay = event.endDate ? toDayKey(event.endDate) : startDay;
			return {
				id: event.id,
				name: event.name,
				description: event.description,
				shopName: event.shop.name,
				coverImage: event.coverImage,
				type: event.type,
				status: event.status,
				startDay,
				endDay: endDay < startDay ? startDay : endDay,
				startTime: toTimeKey(event.startTime),
				endTime: toTimeKey(event.endTime),
				acompte: event.acompte ?? 0,
				allowSelfRegistration: event.allowSelfRegistration ?? false,
				maxParticipants: event.maxParticipants,
				participantsCount: event.participants.length,
				isJoined: event.participants.some((p) => p.userId === userId),
			};
		});
}
