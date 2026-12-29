import type { NextRequest } from "next/server";

import { addDays, parisToday } from "@/features/events/agenda";
import { fetchAgendaEvents } from "@/features/events/agenda-data";
import { findFeedUserId } from "@/features/events/calendar-feed";
import { buildCalendar } from "@/features/events/ical";
import { getCampusName } from "@/features/settings/queries";
import { rateLimit } from "@/lib/api-auth";
import { handleRouteError, jsonError, RATE_LIMITS, rateLimitResponse } from "@/lib/api-http";

const TOKEN_PATTERN = /^[\w-]{43}$/;
const PAST_DAYS = 90;

/**
 * Flux iCal personnel. Les applications d'agenda n'envoient pas de cookie :
 * le jeton du lien tient lieu d'authentification.
 */
export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ token: string }> },
) {
	try {
		const token = (await params).token.replace(/\.ics$/, "");
		const userId = TOKEN_PATTERN.test(token) ? await findFeedUserId(token) : null;
		if (!userId) return jsonError(404, "Not Found");

		const limit = await rateLimit(req, userId, RATE_LIMITS.calendar);
		if (!limit.success) return rateLimitResponse(limit);

		const [events, campusName] = await Promise.all([
			fetchAgendaEvents(userId, addDays(parisToday(), -PAST_DAYS)),
			getCampusName(),
		]);

		return new Response(
			buildCalendar(events, { name: `Gadzby ${campusName}`.trim(), now: new Date() }),
			{
				headers: {
					"Content-Type": "text/calendar; charset=utf-8",
					"Content-Disposition": 'inline; filename="gadzby.ics"',
					"Cache-Control": "private, max-age=300",
				},
			},
		);
	} catch (error) {
		return handleRouteError(error, "GET /api/calendar");
	}
}
