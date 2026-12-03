import type { RetroPayload } from "@/features/retro/types";

import type { SectionSpec } from "../../../_components/retro-scroller";
import { SharePanel } from "../../../_components/share-panel";
import { PersonaHeading } from "./section-persona";
import { OpeningSection, TotalSection } from "./sections-identity";
import { CalendarSection, HoursSection } from "./sections-rhythm";
import {
	EventsSection,
	FamsSection,
	RankSection,
	StaffSection,
	TransfersSection,
} from "./sections-social";
import { ShopsSection, TopProductsSection } from "./sections-taste";

/** En dessous, un classement désignerait presque nommément les autres. */
const MIN_COHORT = 5;

/**
 * Choisit les pages à afficher. Une page sans matière n'existe pas, et une
 * année trop courte se limite à l'essentiel.
 */
export function buildSections(payload: RetroPayload, campusName: string): SectionSpec[] {
	const { calendar, events, fams, rank, shops, social, staff, topProducts } = payload;
	const isFull = !payload.isSparse;
	// Un classement où tout est à « 1 fois » ne classe rien.
	const hasRepeatPurchase = (topProducts[0]?.lines ?? 0) > 1;

	const candidates: (SectionSpec & { isShown: boolean })[] = [
		{ key: "opening", isShown: true, node: <OpeningSection payload={payload} campusName={campusName} /> },
		{ key: "total", isShown: true, node: <TotalSection payload={payload} /> },
		{ key: "products", isShown: hasRepeatPurchase, node: <TopProductsSection payload={payload} /> },
		{ key: "shops", isShown: isFull && shops.length > 1, node: <ShopsSection payload={payload} /> },
		{ key: "hours", isShown: isFull, node: <HoursSection payload={payload} /> },
		{ key: "calendar", isShown: isFull && calendar.days.length > 0, node: <CalendarSection payload={payload} /> },
		{ key: "events", isShown: isFull && events.count > 0, node: <EventsSection payload={payload} /> },
		{ key: "transfers", isShown: isFull && social.transferCount > 0, node: <TransfersSection payload={payload} /> },
		{ key: "fams", isShown: isFull && fams !== null && fams.famsTotalCents > 0, node: <FamsSection payload={payload} /> },
		{ key: "rank", isShown: isFull && rank !== null && rank.cohortSize >= MIN_COHORT, node: <RankSection payload={payload} /> },
		{ key: "staff", isShown: isFull && staff !== null, node: <StaffSection payload={payload} /> },
		{ key: "share", isShown: true, node: (
			<SharePanel
				cardPath={`/api/retro/${payload.year}/card`}
				fileName={`gadzby-retro-${payload.year}.png`}
				alt={`Ton récap ${payload.year} en image`}
				back={{ href: "/", label: "Retour à l’accueil" }}
			>
				<PersonaHeading persona={payload.persona} />
			</SharePanel>
		) },
	];

	return candidates.filter((c) => c.isShown).map(({ key, node }) => ({ key, node }));
}
