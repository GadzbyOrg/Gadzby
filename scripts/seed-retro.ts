// Run with: npx tsx scripts/seed-retro.ts [username] [year]
//
// Additif : relancer le script ajoute une seconde année de données par-dessus
// la première. Repartir de `npm run db:reset` pour un jeu propre.
//
// Génère une année de transactions réaliste pour un utilisateur, de façon
// déterministe, afin que chaque carte de la rétro ait de quoi s'afficher :
// série de jours consécutifs, disette, manips, virements, achats fam'ss,
// activité derrière le bar, et un achat annulé + remboursé pour vérifier que
// la correction n'est pas comptée deux fois.

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { eventParticipants, events, famsMembers, transactions } from "@/db/schema";

const USERNAME = process.argv[2] ?? "arya";
const YEAR = Number(process.argv[3]) || new Date().getFullYear();

/** PRNG déterministe : deux exécutions produisent la même année. */
function mulberry32(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const random = mulberry32(20261222);

const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));

/**
 * Construit un instant dont les composantes UTC valent l'heure murale voulue.
 *
 * `created_at` est un `timestamp without time zone`, et le driver sérialise un
 * `Date` par ses composantes UTC : passer `new Date(y, 0, 1, 22)` stockerait
 * 20 h dans un fuseau à UTC+2. En passant par `Date.UTC`, ce qui est écrit en
 * base est exactement l'heure demandée.
 */
function at(year: number, dayOfYear: number, hour: number, minute: number): Date {
	return new Date(Date.UTC(year, 0, 1 + dayOfYear, hour, minute, between(0, 59), 0));
}

async function main() {
	console.log(`🌱 Seeding rétro data for "${USERNAME}" (${YEAR})...`);

	const user = await db.query.users.findFirst({ where: (u, { eq: is }) => is(u.username, USERNAME) });
	if (!user) {
		console.log(`⚠️  User "${USERNAME}" not found. Run the base seeds first.`);
		return;
	}

	const others = (await db.query.users.findMany({ limit: 6 })).filter((u) => u.id !== user.id);
	const allShops = await db.query.shops.findMany({ with: { products: true } });
	const usableShops = allShops.filter((s) => s.products.length > 0);

	if (usableShops.length === 0) {
		console.log("⚠️  No shop with products. Run `npx tsx scripts/seed-products.ts` first.");
		return;
	}

	const membership = await db.query.famsMembers.findFirst({
		where: eq(famsMembers.userId, user.id),
	});

	const rows: (typeof transactions.$inferInsert)[] = [];

	const addBasket = (day: number, hour: number, options: { fams?: boolean; servedBy?: string } = {}) => {
		const shop = pick(usableShops);
		const minute = between(0, 59);
		// Toutes les lignes d'un même panier partagent l'instant : c'est ce qui
		// permet de les regrouper ensuite.
		const createdAt = at(YEAR, day, hour, minute);
		const lines = between(1, 3);

		for (let i = 0; i < lines; i += 1) {
			const product = pick(shop.products);
			const quantity = product.unit === "liter" ? pick([0.25, 0.5, 1]) : between(1, 2);

			rows.push({
				amount: -Math.round(product.price * (typeof quantity === "number" ? quantity : 1)),
				type: "PURCHASE",
				status: "COMPLETED",
				walletSource: options.fams && membership ? "FAMILY" : "PERSONAL",
				famsId: options.fams && membership ? membership.famsId : null,
				issuerId: options.servedBy ?? user.id,
				targetUserId: user.id,
				shopId: shop.id,
				productId: product.id,
				quantity,
				createdAt,
				description: `Achat ${shop.name}: ${product.name}`,
			});
		}
	};

	// --- Rythme de fond : ~3 passages par semaine, en soirée ---
	for (let day = 0; day < 330; day += 1) {
		// Disette volontaire : un mois complet sans rien (vacances d'été).
		if (day >= 190 && day < 225) continue;
		if (random() > 0.42) continue;

		addBasket(day, pick([12, 18, 20, 21, 22, 22, 23, 0]));
	}

	// --- Série de 14 jours consécutifs (période de gala) ---
	for (let day = 95; day < 109; day += 1) {
		addBasket(day, pick([21, 22, 23]));
	}

	// --- Jour record ---
	for (let i = 0; i < 6; i += 1) addBasket(142, 20 + (i % 4));

	// --- Achats sur le portefeuille fam'ss ---
	if (membership) {
		for (let i = 0; i < 12; i += 1) addBasket(between(10, 300), pick([19, 20, 21]), { fams: true });
	}

	// --- Servi par quelqu'un d'autre (self-service vs bar) ---
	if (others.length > 0) {
		for (let i = 0; i < 25; i += 1) {
			addBasket(between(10, 300), pick([21, 22, 23]), { servedBy: pick(others).id });
		}
	}

	// --- Rechargements ---
	for (let i = 0; i < 9; i += 1) {
		rows.push({
			amount: pick([2000, 3000, 5000]),
			type: "TOPUP",
			status: "COMPLETED",
			walletSource: "PERSONAL",
			issuerId: user.id,
			targetUserId: user.id,
			createdAt: at(YEAR, between(0, 320), between(9, 20), between(0, 59)),
			description: "Rechargement Lydia",
		});
	}

	// --- Virements P2P : deux lignes par virement, comme le service réel ---
	for (const peer of others.slice(0, 3)) {
		for (let i = 0; i < between(2, 4); i += 1) {
			const amount = pick([500, 1000, 1500, 2000]);
			const createdAt = at(YEAR, between(0, 320), between(12, 23), between(0, 59));

			rows.push({
				amount: -amount,
				type: "TRANSFER",
				status: "COMPLETED",
				walletSource: "PERSONAL",
				issuerId: user.id,
				targetUserId: user.id,
				receiverUserId: peer.id,
				createdAt,
				description: `Virement vers ${peer.prenom} ${peer.nom}`,
			});
			rows.push({
				amount,
				type: "TRANSFER",
				status: "COMPLETED",
				walletSource: "PERSONAL",
				issuerId: user.id,
				targetUserId: peer.id,
				receiverUserId: peer.id,
				createdAt,
				description: `Virement de ${user.username}`,
			});
		}
	}

	// Un virement reçu, pour que « ton binôme » ait les deux sens.
	if (others[0]) {
		const createdAt = at(YEAR, 210, 18, 30);
		rows.push({
			amount: -2500,
			type: "TRANSFER",
			status: "COMPLETED",
			walletSource: "PERSONAL",
			issuerId: others[0].id,
			targetUserId: others[0].id,
			receiverUserId: user.id,
			createdAt,
			description: `Virement vers ${user.prenom} ${user.nom}`,
		});
		rows.push({
			amount: 2500,
			type: "TRANSFER",
			status: "COMPLETED",
			walletSource: "PERSONAL",
			issuerId: others[0].id,
			targetUserId: user.id,
			receiverUserId: user.id,
			createdAt,
			description: `Virement de ${others[0].username}`,
		});
	}

	// --- Activité derrière le bar : ventes encaissées pour les autres ---
	if (others.length > 0) {
		const barShop = usableShops[0];
		for (let i = 0; i < 120; i += 1) {
			const product = pick(barShop.products);
			rows.push({
				amount: -product.price,
				type: "PURCHASE",
				status: "COMPLETED",
				walletSource: "PERSONAL",
				issuerId: user.id,
				targetUserId: pick(others).id,
				shopId: barShop.id,
				productId: product.id,
				quantity: 1,
				createdAt: at(YEAR, between(20, 300), pick([21, 22, 22, 23]), between(0, 59)),
				description: `Achat ${barShop.name}: ${product.name}`,
			});
		}
	}

	// --- Achat annulé + remboursement compensatoire ---
	const refundShop = usableShops[0];
	const refundProduct = refundShop.products[0];
	const refundAt = at(YEAR, 160, 19, 15);

	rows.push({
		amount: -refundProduct.price,
		type: "PURCHASE",
		status: "CANCELLED",
		walletSource: "PERSONAL",
		issuerId: user.id,
		targetUserId: user.id,
		shopId: refundShop.id,
		productId: refundProduct.id,
		quantity: 1,
		createdAt: refundAt,
		description: `Achat annulé: ${refundProduct.name}`,
	});
	rows.push({
		amount: refundProduct.price,
		type: "REFUND",
		status: "COMPLETED",
		walletSource: "PERSONAL",
		issuerId: user.id,
		targetUserId: user.id,
		shopId: refundShop.id,
		productId: refundProduct.id,
		quantity: 1,
		createdAt: new Date(refundAt.getTime() + 60_000),
		description: `Remboursement: ${refundProduct.name}`,
	});

	await db.insert(transactions).values(rows);
	console.log(`  + ${rows.length} transactions`);

	// --- Manips ---
	const eventShop = usableShops[0];
	const created = await db
		.insert(events)
		.values(
			["Gala", "Week-end d’intégration", "Tournoi inter-promos", "Soirée Tabagn’ss", "Barbecue de fin d’année"].map(
				(name, i) => ({
					shopId: eventShop.id,
					name,
					type: "SHARED_COST" as const,
					status: "CLOSED" as const,
					startDate: at(YEAR, 40 + i * 55, 20, 0),
					isActive: true,
				}),
			),
		)
		.returning();

	await db.insert(eventParticipants).values(
		created.map((event) => ({ eventId: event.id, userId: user.id, status: "APPROVED" as const })),
	);
	console.log(`  + ${created.length} manips`);

	// Quelques achats rattachés aux manips.
	await db.insert(transactions).values(
		created.flatMap((event) => {
			const product = pick(eventShop.products);
			return [
				{
					amount: -product.price * 2,
					type: "PURCHASE" as const,
					status: "COMPLETED" as const,
					walletSource: "PERSONAL" as const,
					issuerId: user.id,
					targetUserId: user.id,
					shopId: eventShop.id,
					eventId: event.id,
					productId: product.id,
					quantity: 2,
					createdAt: at(YEAR, 40 + created.indexOf(event) * 55, 21, 0),
					description: `Achat ${event.name}: ${product.name}`,
				},
			];
		}),
	);

	console.log("✅ Done. Open /retro/" + YEAR);
}

main()
	.catch((error) => {
		console.error(error);
		process.exit(1);
	})
	.finally(() => process.exit(0));
