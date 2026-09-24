import type { RetroPayload } from "@/features/retro/types";

import type { RetroShade } from "./palette";
import { PersonaSection } from "./section-persona";
import {
	OpeningSection,
	TotalSection,
	VolumeSection,
} from "./sections-identity";
import {
	BestDaySection,
	CalendarSection,
	HoursSection,
} from "./sections-rhythm";
import {
	EventsSection,
	FamsSection,
	RankSection,
	StaffSection,
	TransfersSection,
} from "./sections-social";
import {
	ShopsSection,
	SignatureSection,
	TopProductsSection,
	VariantSection,
} from "./sections-taste";
import { SharePanel } from "./share-panel";

export interface SectionSpec {
	key: string;
	label: string;
	shade: RetroShade;
	node: React.ReactNode;
}

/**
 * Construit le récit : ouverture, identité, habitudes, mémoire, social, verdict.
 *
 * Les conditions d’affichage sont décidées ici plutôt que dans chaque section,
 * pour que la numérotation « 03 / 14 » reste juste : une section qui se
 * retirerait elle-même laisserait un trou dans le compte.
 */
export function buildSections(payload: RetroPayload): SectionSpec[] {
	const candidates: (SectionSpec | null)[] = [
		{ key: "opening", label: "Ouverture", shade: "ink", node: <OpeningSection payload={payload} /> },
		{ key: "total", label: "Le total", shade: "amber", node: <TotalSection payload={payload} /> },
	];

	if (payload.isSparse) {
		// Trop peu de données pour un récit : on garde l’essentiel et on assume
		// la brièveté plutôt que d’afficher des cases vides.
		candidates.push(
			payload.topProducts.length > 0
				? { key: "signature", label: "Ton produit", shade: "plum", node: <SignatureSection payload={payload} /> }
				: null,
			{ key: "persona", label: "Ton énergie", shade: "ink", node: <PersonaSection payload={payload} /> },
			{ key: "share", label: "Partage", shade: "cream", node: <SharePanel year={payload.year} /> },
		);

		return candidates.filter((section): section is SectionSpec => section !== null);
	}

	candidates.push(
		{ key: "volume", label: "Le volume", shade: "ink", node: <VolumeSection payload={payload} /> },
		payload.topProducts.length > 0
			? { key: "signature", label: "Ton produit signature", shade: "plum", node: <SignatureSection payload={payload} /> }
			: null,
		payload.signatureVariant
			? { key: "variant", label: "Ton format", shade: "ink", node: <VariantSection payload={payload} /> }
			: null,
		payload.topProducts.length >= 2
			? { key: "top", label: "Ton top 5", shade: "cream", node: <TopProductsSection payload={payload} /> }
			: null,
		payload.shops.length > 0
			? { key: "shops", label: "Tes boquettes", shade: "forest", node: <ShopsSection payload={payload} /> }
			: null,
		{ key: "hours", label: "Ton heure", shade: "ink", node: <HoursSection payload={payload} /> },
		{ key: "calendar", label: "L’année en cases", shade: "plum", node: <CalendarSection payload={payload} /> },
		payload.calendar.bestDay
			? { key: "bestday", label: "Le jour record", shade: "brique", node: <BestDaySection payload={payload} /> }
			: null,
		payload.events.count > 0
			? { key: "events", label: "Les manips", shade: "forest", node: <EventsSection payload={payload} /> }
			: null,
		payload.social.transferCount > 0
			? { key: "transfers", label: "Les virements", shade: "ink", node: <TransfersSection payload={payload} /> }
			: null,
		payload.fams && payload.fams.famsTotalCents > 0
			? { key: "fams", label: "La fam’ss", shade: "plum", node: <FamsSection payload={payload} /> }
			: null,
		payload.rank && payload.rank.cohortSize >= 5
			? { key: "rank", label: "Ton rang", shade: "amber", node: <RankSection payload={payload} /> }
			: null,
		payload.staff
			? { key: "staff", label: "Derrière le bar", shade: "brique", node: <StaffSection payload={payload} /> }
			: null,
		{ key: "persona", label: "Ton énergie", shade: "ink", node: <PersonaSection payload={payload} /> },
		{ key: "share", label: "Partage", shade: "cream", node: <SharePanel year={payload.year} /> },
	);

	return candidates.filter((section): section is SectionSpec => section !== null);
}
