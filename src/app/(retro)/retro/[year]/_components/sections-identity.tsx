import Image from "next/image";
import Link from "next/link";

import { yearLabel } from "@/features/retro/display";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { type Fact, Facts } from "./facts";
import { Figure } from "./figure";

const LOGO_SIZE = 503;

interface OpeningSectionProps {
	payload: RetroPayload;
	campusName: string;
}

export function OpeningSection({ payload, campusName }: OpeningSectionProps) {
	const { user, year } = payload;

	return (
		<>
			<Link href="/" className="retro-close">
				Retour à l’accueil
			</Link>
			<Image
				src="/Gadzby_logo.svg"
				alt=""
				width={LOGO_SIZE}
				height={LOGO_SIZE}
				priority
				unoptimized
				className="retro-logo"
			/>
			<div className="retro-opening-text">
				<h1 className="retro-title">
					{user.bucque || user.prenom}, ton {yearLabel(year, campusName)}
				</h1>
			</div>
		</>
	);
}

export function TotalSection({ payload }: { payload: RetroPayload }) {
	const { shops, totals } = payload;

	const facts: Fact[] = [
		{ label: "Passages en caisse", value: String(totals.orderCount) },
		{ label: "Articles achetés", value: String(totals.lineCount) },
		{ label: "Jours avec un achat", value: String(totals.activeDays) },
		{ label: "Boquettes différentes", value: String(shops.length) },
		...(totals.spentFamsCents > 0
			? [{ label: "En plus, sur le compte fam’ss", value: formatPrice(totals.spentFamsCents) }]
			: []),
		...(totals.refundedCents > 0
			? [{ label: "Remboursé", value: formatPrice(totals.refundedCents) }]
			: []),
	];

	return (
		<>
			<h2 className="retro-title">Tu as dépensé</h2>
			<Figure>{formatPrice(totals.spentCents)}</Figure>
			<Facts facts={facts} />
		</>
	);
}
