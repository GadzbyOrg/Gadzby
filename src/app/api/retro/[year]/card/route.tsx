import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { RETRO_COLORS } from "@/features/retro/colors";
import { hourLabel } from "@/features/retro/format";
import { retroYearSchema } from "@/features/retro/schemas";
import { getOrCreateRetro } from "@/features/retro/snapshot";
import { verifySession } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

// Lecture des polices depuis le disque : satori a besoin des octets du fichier.
export const runtime = "nodejs";

const WIDTH = 1080;
const HEIGHT = 1920;
/** Instagram recouvre le haut et le bas d'une story avec son interface. */
const STORY_SAFE_AREA = 250;
const MAX_HEADLINE_SIZE = 260;

async function loadFont(file: string): Promise<ArrayBuffer> {
	const buffer = await readFile(path.join(process.cwd(), "public", "fonts", file));
	return Uint8Array.from(buffer).buffer;
}

async function loadLogo(): Promise<string> {
	const svg = await readFile(path.join(process.cwd(), "public", "Gadzby_logo.svg"));
	return `data:image/svg+xml;base64,${svg.toString("base64")}`;
}

/**
 * Carte de partage au format story.
 *
 * Elle lit le même instantané que la page : l’image correspond donc toujours
 * exactement à ce que l’utilisateur a vu défiler. L’année est le seul
 * paramètre accepté — la rétro servie est toujours celle de la session.
 */
export async function GET(
	_request: Request,
	{ params }: { params: Promise<{ year: string }> },
) {
	const session = await verifySession();
	if (!session) return new Response("Non autorisé", { status: 401 });

	const parsed = retroYearSchema.safeParse(await params);
	if (!parsed.success) return new Response("Année invalide", { status: 400 });

	const payload = await getOrCreateRetro(session.userId, parsed.data.year);

	const { persona, shops, time, topProducts, totals, user, year } = payload;
	const spent = formatPrice(totals.spentCents);

	const facts = [
		topProducts[0] && { label: "Produit", value: topProducts[0].name },
		shops[0] && { label: "Boquette", value: shops[0].name },
		{ label: "Heure", value: hourLabel(time.peakHour) },
		{ label: "Profil", value: persona.title },
	].filter((fact) => fact !== undefined);

	const [bold, medium, logo] = await Promise.all([
		loadFont("roboto-condensed-800.ttf"),
		loadFont("roboto-condensed-500.ttf"),
		loadLogo(),
	]);

	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					flexDirection: "column",
					justifyContent: "flex-end",
					backgroundColor: RETRO_COLORS.navy,
					color: RETRO_COLORS.paper,
					padding: `${STORY_SAFE_AREA}px 80px`,
					fontFamily: "Roboto Condensed",
					fontWeight: 500,
				}}
			>
				{/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- rendu par satori */}
				<img src={logo} width={1000} height={1000} style={{ position: "absolute", top: -180, right: -330 }} />

				<div style={{ display: "flex", fontSize: 60 }}>
					{user.bucque || user.prenom}, {year}
				</div>
				<div
					style={{
						display: "flex",
						fontSize: Math.min((WIDTH - 160) / (spent.length * 0.47), MAX_HEADLINE_SIZE),
						fontWeight: 800,
						lineHeight: 1,
						color: RETRO_COLORS.orange,
					}}
				>
					{spent}
				</div>
				<div style={{ display: "flex", fontSize: 60, marginBottom: 70 }}>dépensés en boquette</div>

				{facts.map((fact) => (
					<div key={fact.label} style={{ display: "flex", fontSize: 50, marginTop: 18 }}>
						<span style={{ width: 240, flexShrink: 0 }}>{fact.label}</span>
						<span style={{ flex: 1, fontWeight: 800 }}>{fact.value}</span>
					</div>
				))}
			</div>
		),
		{
			width: WIDTH,
			height: HEIGHT,
			fonts: [
				{ name: "Roboto Condensed", data: bold, style: "normal", weight: 800 },
				{ name: "Roboto Condensed", data: medium, style: "normal", weight: 500 },
			],
			headers: {
				// Données personnelles : jamais mises en cache par un intermédiaire.
				"Cache-Control": "private, no-store",
			},
		},
	);
}
