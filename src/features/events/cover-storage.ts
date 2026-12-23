import "server-only";

import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { join } from "path";
import sharp from "sharp";

import { AppError } from "@/lib/errors";

const MAX_DIMENSION = 1600;
const MAX_INPUT_PIXELS = 50_000_000;
const WEBP_QUALITY = 82;
/** Formats réellement décodés : le type annoncé par le navigateur ne prouve rien. */
const ALLOWED_FORMATS = ["jpeg", "png", "webp"];
const FILENAME_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/;

const getCoverDir = () => join(process.cwd(), "uploads", "event-covers");

/** Chemin d'un visuel, ou null si le nom n'est pas un nom que nous avons généré. */
export function getCoverPath(filename: string): string | null {
	return FILENAME_PATTERN.test(filename) ? join(getCoverDir(), filename) : null;
}

async function encodeCover(input: Buffer): Promise<Buffer> {
	try {
		const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });
		const { format } = await image.metadata();
		if (!ALLOWED_FORMATS.includes(format)) throw new AppError(`Format refusé : ${format}`);

		// `rotate()` applique l'orientation de la photo avant de retirer l'EXIF.
		return await image
			.rotate()
			.resize({
				width: MAX_DIMENSION,
				height: MAX_DIMENSION,
				fit: "inside",
				withoutEnlargement: true,
			})
			.webp({ quality: WEBP_QUALITY })
			.toBuffer();
	} catch (error) {
		console.error("Event cover rejected:", error);
		throw new AppError("Image illisible. Formats acceptés : JPG, PNG, WebP.");
	}
}

/** Enregistre un visuel réduit et renvoie son nom de fichier. */
export async function saveCover(file: File): Promise<string> {
	const cover = await encodeCover(Buffer.from(await file.arrayBuffer()));
	const filename = `${randomUUID()}.webp`;
	await mkdir(getCoverDir(), { recursive: true });
	await writeFile(join(getCoverDir(), filename), cover);
	return filename;
}

/** Un échec laisse un fichier orphelin, sans conséquence pour l'utilisateur. */
export async function deleteCover(filename: string | null): Promise<void> {
	const path = filename ? getCoverPath(filename) : null;
	if (!path) return;
	try {
		await unlink(path);
	} catch (error) {
		console.error("Failed to delete event cover:", error);
	}
}
