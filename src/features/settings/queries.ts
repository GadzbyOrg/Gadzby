import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { systemSettings } from "@/db/schema/settings";

/**
 * Public query to get the campus name from system settings.
 * Falls back to the CAMPUS_NAME environment variable.
 * Does NOT require authentication — safe for use on the login page.
 * Cached per request: the root layout reads it for the title of every page.
 */
export const getCampusName = cache(async (): Promise<string> => {
	try {
		const setting = await db.query.systemSettings.findFirst({
			where: eq(systemSettings.key, "campus_name"),
		});

		const value = setting?.value as { name: string } | null;
		return value?.name ?? process.env.CAMPUS_NAME ?? "";
	} catch (error) {
		console.error("Failed to fetch campus name:", error);
		return process.env.CAMPUS_NAME ?? "";
	}
});

/**
 * Public query to get the login page MOTD from system settings.
 * Does NOT require authentication — safe for use on the login page.
 * Returns null if no MOTD has been configured.
 */
export async function getLoginMotd(): Promise<string | null> {
	try {
		const setting = await db.query.systemSettings.findFirst({
			where: eq(systemSettings.key, "login_motd"),
		});

		const value = setting?.value as { text: string } | null;
		return value?.text ?? null;
	} catch (error) {
		console.error("Failed to fetch login MOTD:", error);
		return null;
	}
}

/**
 * Public query to know whether user details (name, first name and profile
 * photo) should be hidden in the login page search field, showing only the
 * username. Does NOT require authentication — safe for use on the login page.
 * Returns false (details shown) by default.
 */
export async function getLoginHideUserDetails(): Promise<boolean> {
	try {
		const setting = await db.query.systemSettings.findFirst({
			where: eq(systemSettings.key, "login_hide_user_details"),
		});

		const value = setting?.value as { enabled: boolean } | null;
		return value?.enabled ?? false;
	} catch (error) {
		console.error("Failed to fetch login privacy setting:", error);
		return false;
	}
}
