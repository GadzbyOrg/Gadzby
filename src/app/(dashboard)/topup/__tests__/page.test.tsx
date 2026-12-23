import { expect, it, vi } from "vitest";

import { db } from "@/db";

import TopUpPage from "../page";

vi.mock("@/lib/session", () => ({
	verifySession: vi.fn().mockResolvedValue({ userId: "u1", permissions: [] }),
}));
vi.mock("../_components/topup-form", () => ({ TopUpForm: () => null }));
vi.mock("@/db", () => ({
	db: {
		update: vi.fn(() => ({ set: () => ({ where: vi.fn() }) })),
		query: {
			users: { findFirst: vi.fn() },
			paymentMethods: { findMany: vi.fn().mockResolvedValue([]) },
		},
	},
}));

it("ne charge jamais la configuration secrète des moyens de paiement", async () => {
	await TopUpPage();
	expect(vi.mocked(db.query.paymentMethods.findMany).mock.calls[0][0]!.columns).toEqual({
		id: true,
		slug: true,
		name: true,
		fees: true,
	});
});
