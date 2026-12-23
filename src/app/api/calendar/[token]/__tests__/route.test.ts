import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchAgendaEvents } from "@/features/events/agenda-data";
import { findFeedUserId } from "@/features/events/calendar-feed";
import { rateLimit } from "@/lib/api-auth";

import { GET } from "../route";

vi.mock("@/features/events/agenda-data", () => ({ fetchAgendaEvents: vi.fn() }));
vi.mock("@/features/events/calendar-feed", () => ({ findFeedUserId: vi.fn() }));
vi.mock("@/features/settings/queries", () => ({ getCampusName: vi.fn().mockResolvedValue("Siber") }));
vi.mock("@/lib/api-auth", () => ({ rateLimit: vi.fn() }));

const TOKEN = "a".repeat(43);
const call = (token: string) =>
	GET(new NextRequest(`http://localhost/api/calendar/${token}`), {
		params: Promise.resolve({ token }),
	});

describe("GET /api/calendar/[token]", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(rateLimit).mockResolvedValue({ success: true });
		vi.mocked(fetchAgendaEvents).mockResolvedValue([]);
	});

	it("sert le calendrier de l'utilisateur du lien", async () => {
		vi.mocked(findFeedUserId).mockResolvedValue("u1");
		const response = await call(`${TOKEN}.ics`);
		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
		expect(response.headers.get("Cache-Control")).toContain("private");
		expect(findFeedUserId).toHaveBeenCalledWith(TOKEN);
		expect(vi.mocked(fetchAgendaEvents).mock.calls[0][0]).toBe("u1");
		expect(await response.text()).toContain("X-WR-CALNAME:Gadzby Siber");
	});

	it("répond 404 pour un lien inconnu", async () => {
		vi.mocked(findFeedUserId).mockResolvedValue(null);
		expect((await call(`${TOKEN}.ics`)).status).toBe(404);
		expect(fetchAgendaEvents).not.toHaveBeenCalled();
	});

	it("répond 404 sans toucher la base pour un lien mal formé", async () => {
		expect((await call("nope.ics")).status).toBe(404);
		expect(findFeedUserId).not.toHaveBeenCalled();
	});

	it("respecte le quota", async () => {
		vi.mocked(findFeedUserId).mockResolvedValue("u1");
		vi.mocked(rateLimit).mockResolvedValue({ success: false, error: "Too Many Requests", status: 429 });
		expect((await call(`${TOKEN}.ics`)).status).toBe(429);
	});
});
