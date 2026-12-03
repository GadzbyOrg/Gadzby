import type { ShopRecap } from "@/features/retro/shop-queries";

import type { SectionSpec } from "../../../../../_components/retro-scroller";
import { SharePanel } from "../../../../../_components/share-panel";
import {
	CalendarSection,
	HoursSection,
	OpeningSection,
	ProductsSection,
	PromssSection,
	SellersSection,
	TotalSection,
} from "./shop-sections";

export function buildShopSections(
	recap: ShopRecap,
	shop: { name: string; slug: string },
): SectionSpec[] {
	const { isFull, year } = recap;

	const candidates: (SectionSpec & { isShown: boolean })[] = [
		{ key: "opening", isShown: true, node: <OpeningSection shop={shop} year={year} /> },
		{ key: "total", isShown: true, node: <TotalSection recap={recap} /> },
		{ key: "products", isShown: recap.topProducts.length > 1, node: <ProductsSection recap={recap} /> },
		{ key: "hours", isShown: isFull, node: <HoursSection recap={recap} /> },
		{ key: "calendar", isShown: isFull, node: <CalendarSection recap={recap} /> },
		{ key: "promss", isShown: isFull && recap.promss.length > 1, node: <PromssSection recap={recap} /> },
		{ key: "sellers", isShown: isFull && recap.sellers.length > 1, node: <SellersSection recap={recap} /> },
		{ key: "share", isShown: true, node: (
			<SharePanel
				cardPath={`/api/retro/boquette/${shop.slug}/${year}/card`}
				fileName={`gadzby-${shop.slug}-${year}.png`}
				alt={`Récap ${year} de ${shop.name} en image`}
				back={{ href: `/shops/${shop.slug}/manage/statistics`, label: "Retour aux statistiques" }}
			>
				<h2 className="retro-title">Votre année en image</h2>
			</SharePanel>
		) },
	];

	return candidates.filter((c) => c.isShown).map(({ key, node }) => ({ key, node }));
}
