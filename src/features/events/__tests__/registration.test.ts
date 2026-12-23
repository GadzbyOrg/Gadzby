import { beforeEach, describe, expect, it, vi } from "vitest";

import { eventParticipants } from "@/db/schema/event-participants";
import { transactions } from "@/db/schema/transactions";
import { users } from "@/db/schema/users";

import { importRegistrations, registerParticipant, unregisterParticipant } from "../registration";

const state = vi.hoisted(() => ({
	event: {} as Record<string, unknown>,
	total: 0,
	net: null as string | null,
	/** Lignes renvoyées par le prochain `returning()` de chaque table. */
	returning: new Map<unknown, unknown[]>(),
	forUpdate: vi.fn(),
	insert: vi.fn(),
	update: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => {
	const rows = (table: unknown) => async () => state.returning.get(table) ?? [];
	const tx = {
		select: (fields?: Record<string, unknown>) => ({
			from: () => ({
				where: () => {
					if (fields) return Promise.resolve([{ count: state.total, net: state.net }]);
					return { for: async (mode: string) => (state.forUpdate(mode), [state.event]) };
				},
			}),
		}),
		insert: (table: unknown) => ({
			values: (values: unknown) => {
				state.insert(table, values);
				return { onConflictDoNothing: () => ({ returning: rows(table) }) };
			},
		}),
		update: (table: unknown) => ({
			set: () => ({ where: () => (state.update(table), { returning: rows(table) }) }),
		}),
		delete: (table: unknown) => ({ where: () => ({ returning: rows(table) }) }),
	};
	return { db: { transaction: (run: (t: typeof tx) => unknown) => run(tx) } };
});

const who = { eventId: "e1", userId: "u1", issuerId: "u1" };
const ledger = () => state.insert.mock.calls.filter(([table]) => table === transactions).map(([, v]) => v);

describe("inscriptions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		Object.assign(state, {
			event: { id: "e1", shopId: "s1", name: "Ski", status: "OPEN", acompte: 1000, maxParticipants: 2 },
			total: 1,
			net: null,
			returning: new Map<unknown, unknown[]>([
				[eventParticipants, [{ userId: "u1" }]],
				[users, [{ isAsleep: false }]],
			]),
		});
	});

	it("verrouille l'événement puis débite l'acompte une fois", async () => {
		expect(await registerParticipant(who, "OPEN")).toBe(true);
		expect(state.forUpdate).toHaveBeenCalledWith("update");
		expect(ledger()).toEqual([expect.objectContaining({ amount: -1000, type: "PURCHASE" })]);
	});

	it("refuse au-delà de la limite, sans débit", async () => {
		state.total = 3;
		await expect(registerParticipant(who, "OPEN")).rejects.toThrow("complet");
		expect(state.update).not.toHaveBeenCalled();
	});

	it("ne débite pas quelqu'un de déjà inscrit", async () => {
		state.returning.set(eventParticipants, []);
		expect(await registerParticipant(who, "OPEN")).toBe(false);
		expect(state.update).not.toHaveBeenCalled();
	});

	it("refuse si le solde ne suffit pas ou si le statut a changé", async () => {
		state.returning.set(users, []);
		await expect(registerParticipant(who, "OPEN")).rejects.toThrow("Solde insuffisant");
		await expect(registerParticipant(who, "DRAFT")).rejects.toThrow("vient de changer");
		expect(ledger()).toEqual([]);
	});

	it("rembourse ce qui reste dû", async () => {
		state.net = "-1000";
		expect(await unregisterParticipant(who)).toBe(true);
		expect(ledger()).toEqual([expect.objectContaining({ amount: 1000, type: "REFUND" })]);
	});

	it("ne rembourse pas une personne non inscrite ou déjà remboursée", async () => {
		state.net = "0";
		expect(await unregisterParticipant(who)).toBe(true);
		state.net = "-1000";
		state.returning.set(eventParticipants, []);
		expect(await unregisterParticipant(who)).toBe(false);
		expect(ledger()).toEqual([]);
	});

	it("refuse une désinscription une fois l'événement commencé", async () => {
		state.event = { ...state.event, status: "STARTED" };
		await expect(unregisterParticipant(who)).rejects.toThrow("a commencé");
	});

	it("annule un import qui dépasse la limite", async () => {
		state.total = 3;
		await expect(importRegistrations("e1", [{ userId: "u2", weight: 1 }])).rejects.toThrow("limite de 2");
	});
});
