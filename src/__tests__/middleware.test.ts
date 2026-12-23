import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

import { config } from "../middleware";

const isProtected = (url: string) =>
	unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });

describe("middleware matcher", () => {
	it.each([
		"/",
		"/topup",
		"/shops/foyer/manage/sell",
		"/shops/a.png/manage/sell",
		"/shops/a.png/manage/expenses",
		"/shops/a.png",
		"/icons/a.png/x",
		"/famss/x.ico",
		"/admin/users/x.svg",
	])("protège %s", (url) => {
		expect(isProtected(url)).toBe(true);
	});

	it.each([
		"/Gadzby_logo.svg",
		"/apple-touch-icon.png",
		"/favicon.ico",
		"/christmas/tree.svg",
		"/icons/web-app-manifest-192x192.png",
		"/manifest.webmanifest",
		"/robots.txt",
		"/_next/static/chunks/a.js",
		"/api/health",
	])("laisse passer le fichier statique %s", (url) => {
		expect(isProtected(url)).toBe(false);
	});
});
