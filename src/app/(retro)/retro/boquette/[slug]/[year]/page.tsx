import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { retroYearSchema } from "@/features/retro/schemas";
import { getShopRecap } from "@/features/retro/shop-queries";
import { checkTeamMemberAccess } from "@/features/shops/actions";

import { RetroScroller } from "../../../../_components/retro-scroller";
import { buildShopSections } from "./_components/sections";

interface PageProps {
	params: Promise<{ slug: string; year: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { year } = await params;
	return { title: `Récap boquette ${year} | Gadzby` };
}

export default async function ShopRecapPage({ params }: PageProps) {
	const { slug, year } = await params;

	// Le récap affiche le chiffre d'affaires : même accès que les statistiques.
	const access = await checkTeamMemberAccess(slug, "VIEW_STATS");
	if (!access.authorized || !access.shop) redirect(`/shops/${slug}`);

	const parsed = retroYearSchema.safeParse({ year });
	if (!parsed.success) notFound();

	const recap = await getShopRecap(access.shop.id, parsed.data.year);
	if (!recap) notFound();

	return <RetroScroller sections={buildShopSections(recap, access.shop)} />;
}
