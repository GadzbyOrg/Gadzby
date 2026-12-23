import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { checkShopPermission } from "@/features/shops/utils";

import { joinEvent, leaveEvent } from "../actions/participation";
import { registerParticipant, unregisterParticipant } from "../registration";

vi.mock("../registration", () => ({
	registerParticipant: vi.fn().mockResolvedValue(true),
	unregisterParticipant: vi.fn(),
	importRegistrations: vi.fn(),
}));
vi.mock("@/db", () => ({
	db: { query: { events: { findFirst: vi.fn() } } },
}));
vi.mock("@/features/shops/utils", () => ({ checkShopPermission: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logAction: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({
	verifySession: vi.fn().mockResolvedValue({ userId: "u1", permissions: [] }),
}));

const mockEvent = (status: string) =>
	vi.mocked(db.query.events.findFirst).mockResolvedValue({
		id: "e1",
		shopId: "s1",
		type: "SHARED_COST",
		status,
		acompte: 0,
		allowSelfRegistration: true,
		maxParticipants: null,
	} as any);

describe("joinEvent : statut de l'événement", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(checkShopPermission).mockResolvedValue(false);
	});

	it.each(["DRAFT", "STARTED", "CLOSED", "ARCHIVED"])(
		"refuse l'auto-inscription si l'événement est %s",
		async (status) => {
			mockEvent(status);
			const result = await joinEvent({ eventId: "e1" });
			expect(result.error).toBe("Les inscriptions ne sont pas ouvertes.");
			expect(registerParticipant).not.toHaveBeenCalled();
		},
	);

	it("accepte l'auto-inscription si l'événement est OPEN", async () => {
		mockEvent("OPEN");
		const result = await joinEvent({ eventId: "e1" });
		expect(result.success).toBeDefined();
		expect(registerParticipant).toHaveBeenCalledOnce();
	});

	it("laisse un gestionnaire s'inscrire à un événement démarré", async () => {
		mockEvent("STARTED");
		vi.mocked(checkShopPermission).mockResolvedValue(true);
		const result = await joinEvent({ eventId: "e1" });
		expect(result.success).toBeDefined();
	});
});

describe("leaveEvent", () => {
	it("signale une désinscription déjà faite", async () => {
		mockEvent("OPEN");
		vi.mocked(unregisterParticipant).mockResolvedValue(false);
		expect((await leaveEvent({ eventId: "e1" })).error).toMatch(/pas inscrit/);
	});
});
