import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { systemSettings } from "@/db/schema";

/** Réservé au serveur : ne pas ajouter "use server" à ce module. */
export async function getPennylaneConfig() {
	try {
		const setting = await db.query.systemSettings.findFirst({
			where: eq(systemSettings.key, "pennylane_config"),
		});

		const config = setting?.value as
			| { enabled: boolean; apiKey: string; enableImport?: boolean }
			| undefined;

		if (!config || !config.enabled || !config.apiKey) {
			return null;
		}
		return config;
	} catch (e) {
		console.error("Error fetching Pennylane config:", e);
		return null;
	}
}
