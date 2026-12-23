import { describe, expect, it } from "vitest";

import { createEventSchema, updateEventSchema } from "../schemas";

const base = {
	shopId: "s1",
	name: "Soirée",
	startDate: new Date("2026-12-24T00:00:00Z"),
	type: "COMMERCIAL",
	allowSelfRegistration: false,
};
const isValid = (times: object) => createEventSchema.safeParse({ ...base, ...times }).success;

describe("horaires d'un événement", () => {
	it("sont optionnels", () => {
		expect(isValid({})).toBe(true);
		expect(isValid({ startTime: null, endTime: null })).toBe(true);
		expect(isValid({ startTime: "20:00" })).toBe(true);
	});

	it("acceptent une fin après minuit", () => {
		expect(isValid({ startTime: "21:00", endTime: "02:00" })).toBe(true);
	});

	it.each(["24:00", "8:00", "20:60", "soir"])("refusent %s", (startTime) => {
		expect(isValid({ startTime })).toBe(false);
	});

	it("refusent une fin sans début, à la création comme à la modification", () => {
		expect(isValid({ endTime: "23:00" })).toBe(false);
		expect(
			updateEventSchema.safeParse({ shopId: "s1", eventId: "e1", startTime: null, endTime: "23:00" }).success,
		).toBe(false);
	});
});
