import "server-only";

import { AppError } from "@/lib/errors";

import { buildCalendar, buildShops, buildTime, computeRank } from "./derive";
import { derivePersona } from "./persona";
import {
	fetchLatestPurchase,
	fetchOrderPulses,
	fetchProductsOnDay,
	fetchPromoRanking,
	fetchTopProducts,
	fetchTopVariant,
	fetchTotals,
} from "./queries";
import { fetchEvents, fetchFams, fetchRetroUser, fetchSocial, fetchStaff } from "./queries-social";
import {
	RETRO_PAYLOAD_VERSION,
	type RetroPayload,
	SPARSE_THRESHOLD,
} from "./types";

/**
 * Assemble la rétro complète d'un utilisateur pour une année civile.
 *
 * Coûteux par nature (une année entière de transactions) : cette fonction est
 * appelée une seule fois par utilisateur et par année, puis le résultat est
 * figé dans `retro_snapshots`. Ne pas l'appeler depuis le rendu.
 */
export async function computeRetro(userId: string, year: number): Promise<RetroPayload> {
	const user = await fetchRetroUser(userId);
	if (!user) throw new AppError("Utilisateur introuvable");

	const [pulses, totals, topProducts, signatureVariant, latest, events, social, fams, staff, ranking] =
		await Promise.all([
			fetchOrderPulses(userId, year),
			fetchTotals(userId, year),
			fetchTopProducts(userId, year),
			fetchTopVariant(userId, year),
			fetchLatestPurchase(userId, year),
			fetchEvents(userId, year),
			fetchSocial(userId, year),
			fetchFams(userId, year),
			fetchStaff(userId, year),
			fetchPromoRanking(user.promss, year),
		]);

	const time = buildTime(pulses);
	const shops = buildShops(pulses);
	const calendar = buildCalendar(pulses);

	// Le jour record n'est connu qu'après agrégation : on ne peut aller
	// chercher son contenu qu'ensuite.
	const bestDay = calendar.bestDay
		? {
				...calendar.bestDay,
				topProducts: await fetchProductsOnDay(userId, calendar.bestDay.date),
			}
		: null;

	const rank = computeRank(ranking, userId);

	const base = {
		totals: {
			...totals,
			orderCount: pulses.length,
			activeDays: calendar.days.length,
		},
		time: {
			...time,
			latest: latest
				? {
						hour: latest.hour,
						minute: latest.minute,
						date: latest.day,
						productName: latest.productName,
						shopName: latest.shopName,
					}
				: null,
		},
		calendar: { ...calendar, bestDay },
		events: { count: events.list.length, spentCents: events.spentCents, list: events.list },
		social,
		fams,
		shops,
		staff,
		rank: rank ? { ...rank, promss: user.promss } : null,
	};

	return {
		version: RETRO_PAYLOAD_VERSION,
		year,
		user: {
			prenom: user.prenom,
			bucque: user.bucque,
			promss: user.promss,
			tabagnss: user.tabagnss,
		},
		isSparse: base.totals.lineCount < SPARSE_THRESHOLD,
		topProducts,
		signatureVariant,
		persona: derivePersona({ ...base, rank: rank ? { percentile: rank.percentile } : null }),
		...base,
	};
}
