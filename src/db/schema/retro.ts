import { relations } from "drizzle-orm";
import { integer, jsonb, pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

/**
 * Instantané figé de la rétro annuelle d'un utilisateur.
 *
 * La rétro agrège une année entière de `transactions` : la recalculer à chaque
 * visite coûterait cher pour un résultat qui, par définition, ne bouge plus une
 * fois l'année terminée. On calcule une fois, on sert ensuite le JSON.
 *
 * L'image de partage lit la même ligne que la page : le PNG correspond donc
 * toujours exactement à ce que l'utilisateur a vu à l'écran.
 */
export const retroSnapshots = pgTable("retro_snapshots", {
	id: uuid("id").defaultRandom().primaryKey(),
	userId: uuid("user_id").references(() => users.id).notNull(),
	year: integer("year").notNull(),

	/** `RetroPayload` — voir src/features/retro/types.ts */
	payload: jsonb("payload").notNull(),

	generatedAt: timestamp("generated_at").defaultNow().notNull(),
}, (t) => [
	uniqueIndex("idx_retro_user_year").on(t.userId, t.year),
]);

export const retroSnapshotsRelations = relations(retroSnapshots, ({ one }) => ({
	user: one(users, { fields: [retroSnapshots.userId], references: [users.id] }),
}));
