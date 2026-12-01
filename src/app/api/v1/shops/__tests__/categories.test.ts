import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../[shopId]/categories/route";
import * as apiAuth from "@/lib/api-auth";
import { db } from "@/db";
import { PgDialect } from "drizzle-orm/pg-core";

vi.mock("@/lib/api-auth", () => ({
	validateApiKey: vi.fn(),
	rateLimit: vi.fn(),
}));

vi.mock("@/db", () => ({
	db: {
		query: {
			productCategories: {
				findMany: vi.fn(),
			},
		},
	},
}));

const makeParams = (shopId: string) =>
	({ params: Promise.resolve({ shopId }) }) as any;

describe("GET /api/v1/shops/[shopId]/categories", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("should return 401 if API key is invalid", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: false, error: "Invalid Key", status: 401 });

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		const res = await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));
		const json = await res.json();

		expect(res.status).toBe(401);
		expect(json.error).toBe("Invalid Key");
	});

	it("should return 429 if rate limit exceeded", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: true, keyRecord: { id: "key-1" } as any });
		vi.mocked(apiAuth.rateLimit).mockResolvedValue({ success: false, error: "Too Many Requests", status: 429 });

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		const res = await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));

		expect(res.status).toBe(429);
	});

	it("should return empty array if shop has no categories", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: true, keyRecord: { id: "key-1" } as any });
		vi.mocked(apiAuth.rateLimit).mockResolvedValue({ success: true });
		(db.query.productCategories.findMany as any).mockResolvedValue([]);

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		const res = await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));
		const json = await res.json();

		expect(res.status).toBe(200);
		expect(json.success).toBe(true);
		expect(json.categories).toEqual([]);
	});

	it("should return categories for a shop", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: true, keyRecord: { id: "key-1" } as any });
		vi.mocked(apiAuth.rateLimit).mockResolvedValue({ success: true });

		const mockCategories = [
			{ id: "66666666-6666-4666-8666-666666666661", name: "Boissons", shopId: "11111111-1111-4111-8111-111111111111" },
			{ id: "66666666-6666-4666-8666-666666666662", name: "Snacks", shopId: "11111111-1111-4111-8111-111111111111" },
		];
		(db.query.productCategories.findMany as any).mockResolvedValue(mockCategories);

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		const res = await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));
		const json = await res.json();

		expect(res.status).toBe(200);
		expect(json.success).toBe(true);
		expect(json.categories).toEqual(mockCategories);
		expect(db.query.productCategories.findMany).toHaveBeenCalled();
	});

	it("should exclude the system archive category from the query", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: true, keyRecord: { id: "key-1" } as any });
		vi.mocked(apiAuth.rateLimit).mockResolvedValue({ success: true });
		(db.query.productCategories.findMany as any).mockResolvedValue([]);

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));

		const { where } = (db.query.productCategories.findMany as any).mock.calls[0][0];
		const params = new PgDialect().sqlToQuery(where).params;
		expect(params).toContain("__system_archived");
	});

	it("should return 500 on unexpected error", async () => {
		vi.mocked(apiAuth.validateApiKey).mockResolvedValue({ success: true, keyRecord: { id: "key-1" } as any });
		vi.mocked(apiAuth.rateLimit).mockResolvedValue({ success: true });
		(db.query.productCategories.findMany as any).mockRejectedValue(new Error("DB error"));

		const req = new NextRequest("http://localhost/api/v1/shops/11111111-1111-4111-8111-111111111111/categories");
		const res = await GET(req, makeParams("11111111-1111-4111-8111-111111111111"));
		const json = await res.json();

		expect(res.status).toBe(500);
		expect(json.error).toBe("Internal Server Error");
	});
});
