import { describe, expect, it } from "vitest";

import { derivePersona, PERSONA_THRESHOLDS, type PersonaInput } from "./persona";

/** Utilisateur neutre : ne déclenche aucun archétype, donc « Le Discret ». */
function baseInput(overrides: Partial<PersonaInput> = {}): PersonaInput {
	return {
		totals: {
			spentCents: 5000,
			spentFamsCents: 0,
			toppedUpCents: 5000,
			refundedCents: 0,
			lineCount: 40,
			orderCount: 20,
			activeDays: 15,
		},
		time: { byHour: new Array(24).fill(0), byWeekday: new Array(7).fill(0), peakHour: 13, peakWeekday: 2, latest: null },
		calendar: { days: [], longestStreak: 2, longestStreakStart: null, longestGap: 5, bestDay: null },
		events: { count: 0, spentCents: 0, list: [] },
		social: { sentCents: 0, receivedCents: 0, transferCount: 0, topRecipient: null, topSender: null },
		shops: [],
		staff: null,
		rank: null,
		...overrides,
	};
}

const shop = (id: string) => ({ shopId: id, name: id, cents: 100, orders: 1, firstVisit: "2026-01-01" });

describe("derivePersona", () => {
	it("falls back to Le Discret when nothing stands out", () => {
		expect(derivePersona(baseInput()).key).toBe("discret");
	});

	it("never returns null", () => {
		expect(derivePersona(baseInput())).toHaveProperty("title");
	});

	describe("Le Pilier", () => {
		it("matches at the sales threshold", () => {
			const staff = { salesCount: PERSONA_THRESHOLDS.staffSales, servedUsers: 30, volumeCents: 10000, busiestHour: 22 };
			expect(derivePersona(baseInput({ staff })).key).toBe("pilier");
		});

		it("does not match one sale below the threshold", () => {
			const staff = { salesCount: PERSONA_THRESHOLDS.staffSales - 1, servedUsers: 30, volumeCents: 10000, busiestHour: 22 };
			expect(derivePersona(baseInput({ staff })).key).not.toBe("pilier");
		});
	});

	describe("Le Noctambule", () => {
		it("matches a late-evening peak", () => {
			const time = { ...baseInput().time, peakHour: PERSONA_THRESHOLDS.nightFromHour };
			expect(derivePersona(baseInput({ time })).key).toBe("noctambule");
		});

		it("matches an after-midnight peak", () => {
			const time = { ...baseInput().time, peakHour: 2 };
			expect(derivePersona(baseInput({ time })).key).toBe("noctambule");
		});

		it("does not match an early-evening peak", () => {
			const time = { ...baseInput().time, peakHour: 21 };
			expect(derivePersona(baseInput({ time })).key).not.toBe("noctambule");
		});
	});

	describe("Le Régulier", () => {
		it("matches at the streak threshold", () => {
			const calendar = { ...baseInput().calendar, longestStreak: PERSONA_THRESHOLDS.streakDays };
			expect(derivePersona(baseInput({ calendar })).key).toBe("regulier");
		});
	});

	describe("Le Mondain", () => {
		it("matches at the events threshold", () => {
			const events = { count: PERSONA_THRESHOLDS.events, spentCents: 9000, list: [] };
			expect(derivePersona(baseInput({ events })).key).toBe("mondain");
		});
	});

	describe("Le Généreux", () => {
		it("matches someone who sends far more than they receive", () => {
			const social = { sentCents: 10000, receivedCents: 1000, transferCount: 8, topRecipient: null, topSender: null };
			expect(derivePersona(baseInput({ social })).key).toBe("genereux");
		});

		it("does not match a large but reciprocal flow", () => {
			const social = { sentCents: 10000, receivedCents: 9000, transferCount: 8, topRecipient: null, topSender: null };
			expect(derivePersona(baseInput({ social })).key).not.toBe("genereux");
		});

		it("does not match a tiny one-off transfer, however lopsided", () => {
			const social = { sentCents: 500, receivedCents: 0, transferCount: 1, topRecipient: null, topSender: null };
			expect(derivePersona(baseInput({ social })).key).not.toBe("genereux");
		});
	});

	describe("Le Sprinteur", () => {
		it("matches the top of the promo", () => {
			expect(derivePersona(baseInput({ rank: { percentile: 95 } })).key).toBe("sprinteur");
		});

		it("does not match the middle of the promo", () => {
			expect(derivePersona(baseInput({ rank: { percentile: 50 } })).key).not.toBe("sprinteur");
		});
	});

	describe("Le Nomade", () => {
		it("matches someone spread across many boquettes", () => {
			const shops = ["a", "b", "c", "d"].map(shop);
			expect(derivePersona(baseInput({ shops })).key).toBe("nomade");
		});

		it("does not match a three-boquette regular", () => {
			const shops = ["a", "b", "c"].map(shop);
			expect(derivePersona(baseInput({ shops })).key).not.toBe("nomade");
		});
	});

	describe("tie-break order", () => {
		it("prefers Le Pilier over Le Noctambule for a late-shift barman", () => {
			const staff = { salesCount: 200, servedUsers: 90, volumeCents: 50000, busiestHour: 23 };
			const time = { ...baseInput().time, peakHour: 23 };
			expect(derivePersona(baseInput({ staff, time })).key).toBe("pilier");
		});

		it("prefers Le Noctambule over Le Régulier for a nightly regular", () => {
			const time = { ...baseInput().time, peakHour: 23 };
			const calendar = { ...baseInput().calendar, longestStreak: 30 };
			expect(derivePersona(baseInput({ time, calendar })).key).toBe("noctambule");
		});

		it("is deterministic for an input matching every rule at once", () => {
			const everything = baseInput({
				staff: { salesCount: 500, servedUsers: 200, volumeCents: 90000, busiestHour: 23 },
				time: { ...baseInput().time, peakHour: 23 },
				calendar: { ...baseInput().calendar, longestStreak: 40 },
				events: { count: 20, spentCents: 50000, list: [] },
				social: { sentCents: 50000, receivedCents: 0, transferCount: 30, topRecipient: null, topSender: null },
				rank: { percentile: 99 },
				shops: ["a", "b", "c", "d", "e"].map(shop),
			});
			expect(derivePersona(everything).key).toBe("pilier");
		});
	});
});
