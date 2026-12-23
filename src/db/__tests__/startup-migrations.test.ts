import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

const execute = vi.fn();

vi.mock("@/db", () => ({
	db: {
		transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn({ execute })),
	},
}));

import { runStartupMigrations } from "../startup-migrations";

const dialect = new PgDialect();
const executedSql = () => execute.mock.calls.map(([query]) => dialect.sqlToQuery(query as SQL).sql);

describe("runStartupMigrations", () => {
	beforeEach(() => {
		execute.mockReset();
		vi.spyOn(console, "info").mockImplementation(() => {});
	});

	test("creates the rate-limit unique index after clearing duplicates when missing", async () => {
		// Arrange
		execute.mockImplementation(async (query: SQL) =>
			dialect.sqlToQuery(query).sql.includes("to_regclass") ? [{ exists: false }] : [],
		);

		// Act
		await runStartupMigrations();

		// Assert
		const statements = executedSql();
		expect(statements[0]).toContain("pg_advisory_xact_lock");
		expect(statements[2]).toBe("TRUNCATE api_rate_limits");
		expect(statements[3]).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "uq_api_rate_limits_ip_or_key"');
	});

	test("does nothing (no truncate) when the index already exists", async () => {
		// Arrange
		execute.mockImplementation(async (query: SQL) =>
			dialect.sqlToQuery(query).sql.includes("to_regclass") ? [{ exists: true }] : [],
		);

		// Act
		await runStartupMigrations();

		// Assert
		const statements = executedSql();
		expect(statements.some((s) => /TRUNCATE|CREATE/.test(s))).toBe(false);
	});

	test("creates only the missing recap objects, table first", async () => {
		// Arrange: everything exists except the recap table and its unique index
		const missing = ["public.retro_snapshots", "public.idx_retro_user_year"];
		execute.mockImplementation(async (query: SQL) => {
			const { sql, params } = dialect.sqlToQuery(query);
			return sql.includes("to_regclass") ? [{ exists: !missing.includes(params[0] as string) }] : [];
		});

		// Act
		await runStartupMigrations();

		// Assert
		const created = executedSql().filter((s) => s.includes("CREATE"));
		expect(created).toHaveLength(2);
		expect(created[0]).toContain('CREATE TABLE IF NOT EXISTS "retro_snapshots"');
		expect(created[1]).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "idx_retro_user_year"');
	});

	test("adds only the missing event time columns", async () => {
		// Arrange: every table and index exists, only end_time is missing
		execute.mockImplementation(async (query: SQL) => {
			const { sql, params } = dialect.sqlToQuery(query);
			if (sql.includes("to_regclass")) return [{ exists: true }];
			return sql.includes("information_schema") ? [{ exists: !params.includes("end_time") }] : [];
		});

		// Act
		await runStartupMigrations();

		// Assert
		expect(executedSql().filter((s) => s.includes("ALTER TABLE"))).toEqual([
			'ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "end_time" time',
		]);
	});

	test("creates the calendar feed table when missing", async () => {
		execute.mockImplementation(async (query: SQL) => {
			const { sql, params } = dialect.sqlToQuery(query);
			return sql.includes("SELECT") ? [{ exists: params[0] !== "public.calendar_feeds" }] : [];
		});

		await runStartupMigrations();

		const created = executedSql().filter((s) => s.includes("CREATE"));
		expect(created).toHaveLength(1);
		expect(created[0]).toContain('CREATE TABLE IF NOT EXISTS "calendar_feeds"');
	});

	test("adds the deposit columns, then the loan table before its indexes", async () => {
		const missing = ["deposit_amount", "public.product_loans", "public.idx_loans_shop_status"];
		execute.mockImplementation(async (query: SQL) => {
			const { sql, params } = dialect.sqlToQuery(query);
			return sql.includes("SELECT") ? [{ exists: !missing.includes(params[0] as string) }] : [];
		});

		await runStartupMigrations();

		const changes = executedSql().filter((s) => /ALTER|CREATE/.test(s));
		expect(changes).toHaveLength(3);
		expect(changes[0]).toBe('ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "deposit_amount" integer');
		expect(changes[1]).toContain('CREATE TABLE IF NOT EXISTS "product_loans"');
		expect(changes[2]).toContain('CREATE INDEX IF NOT EXISTS "idx_loans_shop_status"');
	});

	test("propagates database errors to the caller", async () => {
		// Arrange
		execute.mockRejectedValue(new Error("connection refused"));

		// Act + Assert
		await expect(runStartupMigrations()).rejects.toThrow("connection refused");
	});
});
