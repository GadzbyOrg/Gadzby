import { renderRecapCard } from "@/features/retro/card-image";
import { formatDayLong, hourLabel } from "@/features/retro/format";
import { retroYearSchema } from "@/features/retro/schemas";
import { getShopRecap } from "@/features/retro/shop-queries";
import { checkTeamMemberAccess } from "@/features/shops/actions";
import { formatPrice } from "@/lib/utils";

// Les polices et le logo sont lus depuis le disque.
export const runtime = "nodejs";

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ slug: string; year: string }> },
) {
	const { slug, year } = await params;

	const access = await checkTeamMemberAccess(slug, "VIEW_STATS");
	if (!access.authorized || !access.shop) return new Response("Non autorisé", { status: 403 });

	const parsed = retroYearSchema.safeParse({ year });
	if (!parsed.success) return new Response("Année invalide", { status: 400 });

	const recap = await getShopRecap(access.shop.id, parsed.data.year);
	if (!recap) return new Response("Aucune vente cette année-là", { status: 404 });

	const { bestDay, isFull, time, topProducts, totals } = recap;

	return renderRecapCard(request, {
		title: `${access.shop.name}, ${recap.year}`,
		headline: formatPrice(totals.cents),
		caption: "de ventes",
		facts: [
			...(topProducts[0] ? [{ label: "Produit", value: topProducts[0].name }] : []),
			{ label: "Clients", value: String(totals.customers) },
			...(isFull ? [{ label: "Heure", value: hourLabel(time.peakHour) }] : []),
			...(isFull && bestDay ? [{ label: "Record", value: `le ${formatDayLong(bestDay.date)}` }] : []),
		],
	});
}
