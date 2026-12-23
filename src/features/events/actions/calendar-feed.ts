"use server";

import { authenticatedActionNoInput } from "@/lib/actions";

import { getOrCreateFeedPath, resetFeedPath } from "../calendar-feed";

export const getCalendarFeed = authenticatedActionNoInput(
	async ({ session }) => ({
		success: "Lien d'abonnement prêt",
		data: { path: await getOrCreateFeedPath(session.userId) },
	}),
	{ name: "getCalendarFeed" },
);

export const resetCalendarFeed = authenticatedActionNoInput(
	async ({ session }) => ({
		success: "Lien d'abonnement réinitialisé",
		data: { path: await resetFeedPath(session.userId) },
	}),
	{ name: "resetCalendarFeed" },
);
