import "server-only";

import { sql } from "drizzle-orm";

import { db } from "@/db";

/**
 * Migrations idempotentes appliquées au démarrage du serveur (via
 * `instrumentation.ts`), pour que chaque instance se mette à jour seule lors
 * d'un déploiement Coolify, sans intervention psql.
 *
 * Le verrou consultatif sérialise les instances qui partagent une même base.
 */
const MIGRATION_LOCK_KEY = 482_017_001;

const RATE_LIMIT_INDEX = "uq_api_rate_limits_ip_or_key";

/**
 * 1.8.0 : index unique requis par l'upsert de `rateLimit` (`ON CONFLICT`).
 * L'ancien code pouvait créer des doublons ; la table ne contient que des
 * compteurs éphémères, on la vide donc avant de créer l'index.
 */
async function ensureRateLimitUniqueIndex(): Promise<boolean> {
	return db.transaction(async (tx) => {
		await tx.execute(sql`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK_KEY})`);

		const rows = await tx.execute<{ exists: boolean }>(
			sql`SELECT to_regclass(${`public.${RATE_LIMIT_INDEX}`}) IS NOT NULL AS "exists"`,
		);
		if (rows[0]?.exists) return false;

		await tx.execute(sql`TRUNCATE api_rate_limits`);
		await tx.execute(
			sql.raw(
				`CREATE UNIQUE INDEX IF NOT EXISTS "${RATE_LIMIT_INDEX}" ON "api_rate_limits" USING btree ("ip_or_key")`,
			),
		);
		return true;
	});
}

/**
 * Récap annuel : table des instantanés annuels, et index des lectures par période. Les noms
 * et définitions sont ceux de `src/db/schema`, pour que `drizzle-kit push` n'y
 * voie aucune différence. L'ordre compte : la table avant son index.
 */
const RECAP_OBJECTS = [
	{
		name: "retro_snapshots",
		ddl: `CREATE TABLE IF NOT EXISTS "retro_snapshots" (
			"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
			"user_id" uuid NOT NULL,
			"year" integer NOT NULL,
			"payload" jsonb NOT NULL,
			"generated_at" timestamp DEFAULT now() NOT NULL,
			CONSTRAINT "retro_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id")
		)`,
	},
	{
		name: "idx_retro_user_year",
		ddl: `CREATE UNIQUE INDEX IF NOT EXISTS "idx_retro_user_year" ON "retro_snapshots" USING btree ("user_id", "year")`,
	},
	{
		name: "idx_tx_target_created",
		ddl: `CREATE INDEX IF NOT EXISTS "idx_tx_target_created" ON "transactions" USING btree ("target_user_id", "created_at")`,
	},
	{
		name: "idx_tx_shop_created",
		ddl: `CREATE INDEX IF NOT EXISTS "idx_tx_shop_created" ON "transactions" USING btree ("shop_id", "created_at")`,
	},
] as const;

/**
 * L'existence est vérifiée avant chaque création : `CREATE INDEX IF NOT EXISTS`
 * verrouille la table même quand l'index est déjà là.
 */
async function ensureRecapSchema(): Promise<string[]> {
	return db.transaction(async (tx) => {
		await tx.execute(sql`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK_KEY})`);

		const created: string[] = [];
		for (const { name, ddl } of RECAP_OBJECTS) {
			const rows = await tx.execute<{ exists: boolean }>(
				sql`SELECT to_regclass(${`public.${name}`}) IS NOT NULL AS "exists"`,
			);
			if (rows[0]?.exists) continue;

			await tx.execute(sql.raw(ddl));
			created.push(name);
		}
		return created;
	});
}

/** Horaires et visuel optionnels des événements, et liens d'abonnement iCal. */
const EVENT_COLUMNS = [
	{ name: "start_time", type: "time" },
	{ name: "end_time", type: "time" },
	{ name: "cover_image", type: "text" },
] as const;
const CALENDAR_FEEDS_TABLE = "calendar_feeds";
const CALENDAR_FEEDS_DDL = `CREATE TABLE IF NOT EXISTS "calendar_feeds" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_feeds_token_unique" UNIQUE("token"),
	CONSTRAINT "calendar_feeds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade
)`;

/** Même principe que `ensureRecapSchema` : `ALTER TABLE` n'est lancé que si besoin. */
async function ensureAgendaSchema(): Promise<string[]> {
	return db.transaction(async (tx) => {
		await tx.execute(sql`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK_KEY})`);

		const created: string[] = [];
		for (const { name, type } of EVENT_COLUMNS) {
			const rows = await tx.execute<{ exists: boolean }>(
				sql`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'events' AND column_name = ${name}) AS "exists"`,
			);
			if (rows[0]?.exists) continue;

			await tx.execute(
				sql.raw(`ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "${name}" ${type}`),
			);
			created.push(`events.${name}`);
		}

		const tables = await tx.execute<{ exists: boolean }>(
			sql`SELECT to_regclass(${`public.${CALENDAR_FEEDS_TABLE}`}) IS NOT NULL AS "exists"`,
		);
		if (!tables[0]?.exists) {
			await tx.execute(sql.raw(CALENDAR_FEEDS_DDL));
			created.push(CALENDAR_FEEDS_TABLE);
		}
		return created;
	});
}

export async function runStartupMigrations(): Promise<void> {
	const isIndexCreated = await ensureRateLimitUniqueIndex();
	if (isIndexCreated) {
		console.info(`[startup-migrations] index ${RATE_LIMIT_INDEX} créé`);
	}

	const recapObjects = await ensureRecapSchema();
	if (recapObjects.length > 0) {
		console.info(`[startup-migrations] récap : ${recapObjects.join(", ")} créé(s)`);
	}

	const agendaObjects = await ensureAgendaSchema();
	if (agendaObjects.length > 0) {
		console.info(`[startup-migrations] agenda : ${agendaObjects.join(", ")} créé(s)`);
	}
}
