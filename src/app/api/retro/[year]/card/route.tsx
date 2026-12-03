import { renderRecapCard } from "@/features/retro/card-image";
import { hourLabel } from "@/features/retro/format";
import { retroYearSchema } from "@/features/retro/schemas";
import { getOrCreateRetro } from "@/features/retro/snapshot";
import { verifySession } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

// Les polices et le logo sont lus depuis le disque.
export const runtime = "nodejs";

/**
 * Elle lit le même instantané que la page. Les paramètres choisissent l’année
 * et les couleurs, jamais la personne : le récap est toujours celui de la session.
 */
export async function GET(
	request: Request,
	{ params }: { params: Promise<{ year: string }> },
) {
	const session = await verifySession();
	if (!session) return new Response("Non autorisé", { status: 401 });

	const parsed = retroYearSchema.safeParse(await params);
	if (!parsed.success) return new Response("Année invalide", { status: 400 });

	const { persona, shops, time, topProducts, totals, user, year } = await getOrCreateRetro(
		session.userId,
		parsed.data.year,
	);

	return renderRecapCard(request, {
		title: `${user.bucque || user.prenom}, ${year}`,
		headline: formatPrice(totals.spentCents),
		caption: "dépensés en boquette",
		facts: [
			...(topProducts[0] ? [{ label: "Produit", value: topProducts[0].name }] : []),
			...(shops[0] ? [{ label: "Boquette", value: shops[0].name }] : []),
			{ label: "Heure", value: hourLabel(time.peakHour) },
			{ label: "Profil", value: persona.title },
		],
	});
}
