import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

/**
 * Lien d'abonnement iCal personnel. Table séparée de `users` : plusieurs
 * requêtes chargent des utilisateurs entiers, le jeton ne doit pas en sortir.
 */
export const calendarFeeds = pgTable("calendar_feeds", {
	userId: uuid("user_id")
		.primaryKey()
		.references(() => users.id, { onDelete: "cascade" }),
	token: text("token").notNull().unique(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});
