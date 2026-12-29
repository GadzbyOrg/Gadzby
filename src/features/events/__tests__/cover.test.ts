// @vitest-environment node
import { existsSync } from "fs";
import { mkdtemp, readdir, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { checkShopPermission } from "@/features/shops/utils";

import { removeEventCover, uploadEventCover } from "../actions/cover";
import { getCoverPath } from "../cover-storage";
import { MAX_COVER_BYTES } from "../schemas";

const set = vi.hoisted(() => vi.fn(() => ({ where: vi.fn() })));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
	db: { query: { events: { findFirst: vi.fn() } }, update: vi.fn(() => ({ set })) },
}));
vi.mock("@/features/shops/utils", () => ({ checkShopPermission: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logAction: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({
	verifySession: vi.fn().mockResolvedValue({ userId: "u1", permissions: [] }),
}));

const poster = (width = 2400, height = 3000) =>
	sharp({ create: { width, height, channels: 3, background: "#112233" } })
		.withExif({ IFD0: { Copyright: "secret" } })
		.jpeg()
		.toBuffer();

const formWith = (content: Buffer | string, type = "image/jpeg") => {
	const data = new FormData();
	data.append("eventId", "e1");
	const part = typeof content === "string" ? content : new Uint8Array(content);
	data.append("file", new File([part], "affiche.jpg", { type }));
	return data;
};
const savedCover = () => (set.mock.calls.at(-1) as unknown as [{ coverImage: string }])[0].coverImage;

describe("visuel d'un événement", () => {
	let dir: string;

	beforeEach(async () => {
		vi.clearAllMocks();
		dir = await mkdtemp(join(tmpdir(), "covers-"));
		vi.spyOn(process, "cwd").mockReturnValue(dir);
		vi.spyOn(console, "error").mockImplementation(() => {});
		vi.mocked(checkShopPermission).mockResolvedValue(true);
		vi.mocked(db.query.events.findFirst).mockResolvedValue({
			id: "e1",
			shopId: "s1",
			coverImage: null,
		} as any);
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await rm(dir, { recursive: true });
	});

	it("réduit l'image en WebP, sans la rogner ni garder ses métadonnées", async () => {
		const result = await uploadEventCover(formWith(await poster()));
		expect(result.error).toBeUndefined();
		const metadata = await sharp(getCoverPath(savedCover())!).metadata();
		expect(metadata).toMatchObject({ format: "webp", width: 1280, height: 1600 });
		expect(metadata.exif).toBeUndefined();
	});

	it("n'agrandit pas une petite image", async () => {
		await uploadEventCover(formWith(await poster(400, 500)));
		const metadata = await sharp(getCoverPath(savedCover())!).metadata();
		expect(metadata).toMatchObject({ width: 400, height: 500 });
	});

	it("refuse un fichier qui n'est pas une image, même déguisé", async () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
		for (const content of ["bonjour", svg]) {
			const result = await uploadEventCover(formWith(content));
			expect(result.error).toBe("Image illisible. Formats acceptés : JPG, PNG, WebP.");
		}
		expect(set).not.toHaveBeenCalled();
	});

	it("refuse un fichier trop lourd", async () => {
		const result = await uploadEventCover(formWith(Buffer.alloc(MAX_COVER_BYTES + 1)));
		expect(result.fieldErrors.file[0]).toContain("10 Mo");
	});

	it("vérifie le droit sur la boquette de l'événement", async () => {
		vi.mocked(checkShopPermission).mockResolvedValue(false);
		const result = await uploadEventCover(formWith(await poster(40, 50)));
		expect(result.error).toBe("Non autorisé");
		expect(vi.mocked(checkShopPermission).mock.calls[0][2]).toBe("s1");
		expect(set).not.toHaveBeenCalled();
	});

	it("supprime l'ancien fichier au remplacement puis au retrait", async () => {
		await uploadEventCover(formWith(await poster(40, 50)));
		const first = savedCover();
		vi.mocked(db.query.events.findFirst).mockResolvedValue({ id: "e1", shopId: "s1", coverImage: first } as any);
		await uploadEventCover(formWith(await poster(40, 50)));
		const second = savedCover();
		expect(await readdir(join(dir, "uploads", "event-covers"))).toEqual([second]);

		vi.mocked(db.query.events.findFirst).mockResolvedValue({ id: "e1", shopId: "s1", coverImage: second } as any);
		await removeEventCover({ eventId: "e1" });
		expect(savedCover()).toBeNull();
		expect(existsSync(getCoverPath(second)!)).toBe(false);
	});

	it.each(["../../.env.local", "a.webp", "..%2Fx.webp", ""])("refuse le nom de fichier %j", (name) => {
		expect(getCoverPath(name)).toBeNull();
	});
});
