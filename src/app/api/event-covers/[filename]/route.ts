import { readFile } from "fs/promises";
import type { NextRequest } from "next/server";

import { getCoverPath } from "@/features/events/cover-storage";
import { handleRouteError, jsonError } from "@/lib/api-http";

export async function GET(
	_req: NextRequest,
	{ params }: { params: Promise<{ filename: string }> },
) {
	const path = getCoverPath((await params).filename);
	if (!path) return jsonError(404, "Not Found");

	try {
		return new Response(new Uint8Array(await readFile(path)), {
			headers: {
				"Content-Type": "image/webp",
				"X-Content-Type-Options": "nosniff",
				// Un nouveau visuel a toujours un nouveau nom.
				"Cache-Control": "public, max-age=31536000, immutable",
			},
		});
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return jsonError(404, "Not Found");
		return handleRouteError(error, "GET /api/event-covers");
	}
}
