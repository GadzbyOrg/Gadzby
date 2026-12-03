import { beforeEach, describe, expect, it } from "vitest";

import {
	isChristmasSeason,
	refreshTheme,
	selectTheme,
	setChristmasTheme,
	THEME_SCRIPT,
} from "../theme-state";

const JUNE = new Date(2026, 5, 15);
const DECEMBER = new Date(2026, 11, 10);
const NEXT_DECEMBER = new Date(2027, 11, 1);

const activeTheme = () => document.documentElement.getAttribute("data-theme");

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute("data-theme");
	document.documentElement.setAttribute("data-mode", "dark");
});

describe("isChristmasSeason", () => {
	it("runs from 1 to 24 December inclusive, every year", () => {
		expect(isChristmasSeason(new Date(2026, 10, 30, 23, 59))).toBe(false);
		expect(isChristmasSeason(new Date(2026, 11, 1))).toBe(true);
		expect(isChristmasSeason(new Date(2031, 11, 24, 23, 59))).toBe(true);
		expect(isChristmasSeason(new Date(2026, 11, 25))).toBe(false);
	});
});

describe("refreshTheme", () => {
	it("applies the saved theme outside the season", () => {
		localStorage.setItem("gadzby-theme", "ocean");
		refreshTheme(JUNE);
		expect(activeTheme()).toBe("ocean");
	});

	it("ignores an unrecognised theme key", () => {
		localStorage.setItem("gadzby-theme", "hacked-theme");
		refreshTheme(JUNE);
		expect(activeTheme()).toBeNull();
	});

	it("restores light mode", () => {
		localStorage.setItem("gadzby-mode", "light");
		refreshTheme(JUNE);
		expect(document.documentElement.hasAttribute("data-mode")).toBe(false);
	});

	it("shows the Christmas theme in season and gives the saved theme back afterwards", () => {
		localStorage.setItem("gadzby-theme", "ocean");
		refreshTheme(DECEMBER);
		expect(activeTheme()).toBe("noel");
		refreshTheme(new Date(2026, 11, 25));
		expect(activeTheme()).toBe("ocean");
	});
});

describe("opting out", () => {
	it("lasts until the next season", () => {
		setChristmasTheme(false, DECEMBER);
		expect(activeTheme()).toBeNull();
		refreshTheme(NEXT_DECEMBER);
		expect(activeTheme()).toBe("noel");
	});

	it("can be undone", () => {
		setChristmasTheme(false, DECEMBER);
		setChristmasTheme(true, DECEMBER);
		expect(activeTheme()).toBe("noel");
	});

	it("happens when another theme is picked in season", () => {
		selectTheme("rose", DECEMBER);
		expect(activeTheme()).toBe("rose");
	});
});

describe("THEME_SCRIPT", () => {
	it("runs on its own, without the module's scope", () => {
		localStorage.setItem("gadzby-noel-off", String(new Date().getFullYear()));
		localStorage.setItem("gadzby-theme", "forest");
		new Function(THEME_SCRIPT)();
		expect(activeTheme()).toBe("forest");
	});
});
