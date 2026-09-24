import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { colorKeyFromToken, RETRO_COLORS, RETRO_INK_ON } from "@/features/retro/colors";
import { hourLabel, timesLabel } from "@/features/retro/format";
import { retroYearSchema } from "@/features/retro/schemas";
import { getOrCreateRetro } from "@/features/retro/snapshot";
import { verifySession } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

// Lecture des polices depuis le disque : satori a besoin des octets du fichier.
export const runtime = "nodejs";

const WIDTH = 1080;
const HEIGHT = 1920;

async function loadFont(file: string): Promise<ArrayBuffer> {
	const buffer = await readFile(path.join(process.cwd(), "public", "fonts", file));
	return Uint8Array.from(buffer).buffer;
}

/**
 * Carte de partage au format story.
 *
 * Elle lit le même instantané que la page : l’image correspond donc toujours
 * exactement à ce que l’utilisateur a vu défiler. L’année est le seul
 * paramètre accepté — la rétro servie est toujours celle de la session.
 */
export async function GET(
	request: Request,
	{ params }: { params: Promise<{ year: string }> },
) {
	const session = await verifySession();
	if (!session) return new Response("Non autorisé", { status: 401 });

	const parsed = retroYearSchema.safeParse(await params);
	if (!parsed.success) return new Response("Année invalide", { status: 400 });

	const hideAmounts = new URL(request.url).searchParams.get("hideAmounts") === "1";
	const payload = await getOrCreateRetro(session.userId, parsed.data.year);

	const shade = colorKeyFromToken(payload.persona.color);
	const background = RETRO_COLORS[shade];
	const ink = RETRO_INK_ON[shade];

	const topProduct = payload.topProducts[0];
	const favouriteShop = payload.shops[0];

	const facts: { label: string; value: string }[] = [
		...(hideAmounts
			? []
			: [{ label: "Dépensé", value: formatPrice(payload.totals.spentCents) }]),
		{ label: "Passages en caisse", value: String(payload.totals.orderCount) },
		...(topProduct
			? [
					{
						label: "Produit signature",
						value: `${topProduct.name} · ${timesLabel(topProduct.lines)}`,
					},
				]
			: []),
		...(favouriteShop ? [{ label: "Boquette", value: favouriteShop.name }] : []),
		{ label: "Heure de pointe", value: hourLabel(payload.time.peakHour) },
	];

	const [serif, sans] = await Promise.all([
		loadFont("playfair-display-italic-600.ttf"),
		loadFont("archivo-600.ttf"),
	]);

	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					backgroundColor: background,
					color: ink,
					padding: 96,
					fontFamily: "Archivo",
				}}
			>
				<div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, letterSpacing: 8 }}>
					<span>GADZBY</span>
					<span>RÉTRO {payload.year}</span>
				</div>

				<div style={{ display: "flex", flexDirection: "column" }}>
					<span style={{ fontSize: 40, letterSpacing: 8, opacity: 0.65 }}>TON ÉNERGIE</span>
					<span
						style={{
							fontFamily: "Playfair Display",
							fontStyle: "italic",
							fontSize: 150,
							lineHeight: 1,
							marginTop: 24,
						}}
					>
						{payload.persona.title}
					</span>
					<span style={{ fontSize: 40, lineHeight: 1.35, marginTop: 32, opacity: 0.85 }}>
						{payload.persona.tagline}
					</span>
				</div>

				<div style={{ display: "flex", flexDirection: "column" }}>
					{facts.map((fact) => (
						<div
							key={fact.label}
							style={{
								display: "flex",
								justifyContent: "space-between",
								alignItems: "flex-end",
								borderTop: `2px solid ${ink}`,
								opacity: 0.92,
								paddingTop: 20,
								paddingBottom: 20,
							}}
						>
							<span style={{ fontSize: 30, letterSpacing: 4, opacity: 0.7 }}>
								{fact.label.toUpperCase()}
							</span>
							<span style={{ fontSize: 44 }}>{fact.value}</span>
						</div>
					))}
				</div>

				<div style={{ display: "flex", fontSize: 34, opacity: 0.75 }}>
					{payload.user.bucque || payload.user.prenom} · proms {payload.user.promss}
				</div>
			</div>
		),
		{
			width: WIDTH,
			height: HEIGHT,
			fonts: [
				{ name: "Playfair Display", data: serif, style: "italic", weight: 600 },
				{ name: "Archivo", data: sans, style: "normal", weight: 600 },
			],
			headers: {
				// Données personnelles : jamais mises en cache par un intermédiaire.
				"Cache-Control": "private, no-store",
			},
		},
	);
}
