import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { cardColors } from "./colors";

const WIDTH = 1080;
const HEIGHT = 1920;
/** Instagram recouvre le haut et le bas d'une story avec son interface. */
const STORY_SAFE_AREA = 250;
const MAX_HEADLINE_SIZE = 260;

async function loadFont(file: string): Promise<ArrayBuffer> {
	const buffer = await readFile(path.join(process.cwd(), "public", "fonts", file));
	return Uint8Array.from(buffer).buffer;
}

/** Couleur d'origine du logo, remplacée par celle du thème. */
const LOGO_COLOR = /#d97706/g;

async function loadLogo(color: string): Promise<string> {
	const svg = await readFile(path.join(process.cwd(), "public", "Gadzby_logo.svg"), "utf8");
	const themed = svg.replace(LOGO_COLOR, color);
	return `data:image/svg+xml;base64,${Buffer.from(themed).toString("base64")}`;
}

interface RecapCard {
	title: string;
	/** Le montant, en très grand. */
	headline: string;
	caption: string;
	facts: { label: string; value: string }[];
}

/** Image au format story. Le thème vient de l'URL : seul le navigateur le connaît. */
export async function renderRecapCard(
	request: Request,
	{ caption, facts, headline, title }: RecapCard,
): Promise<ImageResponse> {
	const query = new URL(request.url).searchParams;
	const colors = cardColors(query.get("theme"), query.get("mode"));

	const [bold, medium, logo] = await Promise.all([
		loadFont("roboto-condensed-800.ttf"),
		loadFont("roboto-condensed-500.ttf"),
		loadLogo(colors.logo),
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
					backgroundColor: colors.background,
					color: colors.ink,
					padding: `${STORY_SAFE_AREA}px 80px`,
					fontFamily: "Roboto Condensed",
					fontWeight: 500,
				}}
			>
				{/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- rendu par satori */}
				<img src={logo} width={1000} height={1000} style={{ position: "absolute", top: -180, right: -330 }} />

				<div style={{ display: "flex", fontSize: 60 }}>
					{title}
				</div>
				<div
					style={{
						display: "flex",
						fontSize: Math.min((WIDTH - 160) / (headline.length * 0.47), MAX_HEADLINE_SIZE),
						fontWeight: 800,
						lineHeight: 1,
						color: colors.headline,
					}}
				>
					{headline}
				</div>
				<div style={{ display: "flex", fontSize: 60, marginBottom: 70 }}>{caption}</div>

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
				// Montants privés : jamais mises en cache par un intermédiaire.
				"Cache-Control": "private, no-store",
			},
		},
	);
}
