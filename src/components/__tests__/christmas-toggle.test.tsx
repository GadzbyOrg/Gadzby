import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChristmasToggle } from "../christmas-toggle";
import { refreshTheme } from "../theme-state";

describe("ChristmasToggle", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers({ toFake: ["Date"] });
	});

	afterEach(() => {
		vi.useRealTimers();
		document.documentElement.removeAttribute("data-theme");
	});

	it("is hidden outside the season", () => {
		vi.setSystemTime(new Date(2026, 5, 15));
		render(<ChristmasToggle />);
		expect(screen.queryByRole("switch")).toBeNull();
	});

	it("turns the theme off and on again", async () => {
		vi.setSystemTime(new Date(2026, 11, 10));
		refreshTheme();
		render(<ChristmasToggle />);
		const toggle = screen.getByRole("switch", { name: "Thème de Noël" });
		expect(toggle.getAttribute("aria-checked")).toBe("true");

		await act(async () => {
			fireEvent.click(toggle);
		});
		expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
		expect(toggle.getAttribute("aria-checked")).toBe("false");

		await act(async () => {
			fireEvent.click(toggle);
		});
		expect(document.documentElement.getAttribute("data-theme")).toBe("noel");
	});
});
