import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WeekAgenda } from "@/components/dashboard/agenda/WeekAgenda";
import { joinEvent, leaveEvent } from "@/features/events/actions";
import { getCalendarFeed, resetCalendarFeed } from "@/features/events/actions/calendar-feed";
import type { AgendaEvent } from "@/features/events/agenda";

const refresh = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/features/events/actions", () => ({ joinEvent: vi.fn(), leaveEvent: vi.fn() }));
vi.mock("@/features/events/actions/calendar-feed", () => ({
	getCalendarFeed: vi.fn(),
	resetCalendarFeed: vi.fn(),
}));
vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast }) }));

const baseEvent: AgendaEvent = {
	id: "e1",
	name: "Barbecue",
	description: "Au bord du lac",
	shopName: "Foyer",
	coverImage: null,
	type: "SHARED_COST",
	status: "OPEN",
	startDay: "2026-12-24",
	endDay: "2026-12-24",
	startTime: "20:00",
	endTime: "02:00",
	acompte: 1000,
	allowSelfRegistration: true,
	maxParticipants: 8,
	participantsCount: 3,
	isJoined: false,
};

function openEvent(overrides: Partial<AgendaEvent> = {}) {
	render(
		<WeekAgenda
			events={[{ ...baseEvent, ...overrides }]}
			weekStart="2026-12-21"
			today="2026-12-23"
		/>,
	);
	fireEvent.click(screen.getByRole("button", { name: /Barbecue/ }));
}

describe("WeekAgenda", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("matchMedia", () => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}));
	});

	it("propose les semaines voisines et le retour à la semaine courante", () => {
		render(<WeekAgenda events={[]} weekStart="2026-12-28" today="2026-12-23" />);
		const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
		expect(href("Semaine précédente")).toBe("/?semaine=2026-12-21");
		expect(href("Semaine suivante")).toBe("/?semaine=2027-01-04");
		expect(href("Cette semaine")).toBe("/");
		expect(screen.getByText("Aucun événement prévu cette semaine-là.")).toBeDefined();
	});

	it("annonce le débit puis inscrit l'utilisateur", async () => {
		vi.mocked(joinEvent).mockResolvedValue({ success: "ok" } as any);
		openEvent();
		expect(screen.getByText(/débités immédiatement/)).toBeDefined();
		fireEvent.click(screen.getByRole("button", { name: /S'inscrire et payer 10,00/ }));
		await waitFor(() => expect(refresh).toHaveBeenCalled());
		expect(joinEvent).toHaveBeenCalledWith({ eventId: "e1" });
	});

	it("affiche l'erreur sans rafraîchir", async () => {
		vi.mocked(joinEvent).mockResolvedValue({ error: "Solde insuffisant" } as any);
		openEvent();
		fireEvent.click(screen.getByRole("button", { name: /S'inscrire/ }));
		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith(
				expect.objectContaining({ description: "Solde insuffisant" }),
			),
		);
		expect(refresh).not.toHaveBeenCalled();
	});

	it("ne désinscrit qu'après confirmation", async () => {
		vi.mocked(leaveEvent).mockResolvedValue({ success: "ok" } as any);
		const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
		openEvent({ isJoined: true });
		const leave = screen.getByRole("button", { name: "Se désinscrire" });
		fireEvent.click(leave);
		expect(leaveEvent).not.toHaveBeenCalled();
		fireEvent.click(leave);
		await waitFor(() => expect(leaveEvent).toHaveBeenCalledWith({ eventId: "e1" }));
		confirm.mockRestore();
	});

	it("désactive l'inscription quand c'est complet", () => {
		openEvent({ participantsCount: 8 });
		expect(screen.getByRole("button", { name: "Complet" })).toHaveProperty("disabled", true);
	});

	it("n'offre aucune action pour un événement commercial", () => {
		openEvent({ type: "COMMERCIAL" });
		expect(screen.queryByRole("button", { name: /inscrire/ })).toBeNull();
	});

	it("ouvre un vrai dialogue accessible, fermé par Échap", async () => {
		openEvent();
		const dialog = screen.getByRole("dialog", { name: "Barbecue" });
		expect(dialog.textContent).toContain("jeudi 24 décembre 2026, de 20h à 2h");
		expect(screen.getByRole("button", { name: "Fermer" })).toBeDefined();
		await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
		fireEvent.keyDown(dialog, { key: "Escape" });
		await waitFor(() => expect(dialog.getAttribute("data-state")).not.toBe("open"));
	});

	it("affiche l'horaire sur la carte", () => {
		render(<WeekAgenda events={[baseEvent]} weekStart="2026-12-21" today="2026-12-23" />);
		expect(screen.getByRole("button", { name: /20h – 2h/ })).toBeDefined();
	});

	it.each<[Partial<AgendaEvent>, RegExp]>([
		[{}, /S'inscrire.*10,00/],
		[{ acompte: 0 }, /S'inscrire/],
		[{ isJoined: true }, /Inscrit/],
		[{ participantsCount: 8 }, /Complet/],
		[{ type: "COMMERCIAL" }, /Voir le détail/],
	])("annonce l'action sur la carte pour %j", (overrides, label) => {
		render(
			<WeekAgenda events={[{ ...baseEvent, ...overrides }]} weekStart="2026-12-21" today="2026-12-23" />,
		);
		expect(screen.getByRole("button", { name: /Barbecue/ }).textContent).toMatch(label);
	});

	it("affiche le visuel sur la carte et en entier dans le détail", () => {
		openEvent({ coverImage: "affiche.webp" });
		const link = screen.getByRole("link", { name: "Voir le visuel en grand" });
		expect(link.getAttribute("href")).toBe("/api/event-covers/affiche.webp");
		expect(link.querySelector("img")?.className).toContain("object-contain");
		expect(document.querySelectorAll("img")).toHaveLength(2);
	});

	it("fournit le lien d'abonnement et permet de le réinitialiser", async () => {
		vi.mocked(getCalendarFeed).mockResolvedValue({ success: "ok", data: { path: "/api/calendar/abc.ics" } });
		vi.mocked(resetCalendarFeed).mockResolvedValue({ success: "ok", data: { path: "/api/calendar/new.ics" } });
		const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
		render(<WeekAgenda events={[]} weekStart="2026-12-21" today="2026-12-23" />);

		fireEvent.click(screen.getByRole("button", { name: "S'abonner" }));
		const link = await screen.findByRole("link", { name: "Ouvrir dans mon agenda" });
		expect(link.getAttribute("href")).toBe(`webcal://${window.location.host}/api/calendar/abc.ics`);

		const reset = screen.getByRole("button", { name: "Réinitialiser le lien" });
		await waitFor(() => expect(reset).toHaveProperty("disabled", false));
		fireEvent.click(reset);
		await waitFor(() => expect(screen.getByRole("textbox")).toHaveProperty(
			"value",
			`${window.location.origin}/api/calendar/new.ics`,
		));
		confirm.mockRestore();
	});
});
