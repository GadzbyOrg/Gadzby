import "server-only";

import { and, desc, eq, gt, isNotNull, lt, notInArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
	eventParticipants,
	events,
	famsMembers,
	famss,
	shops,
	transactions,
	users,
} from "@/db/schema";

import { withinYear } from "./queries";

const validStatus = notInArray(transactions.status, ["CANCELLED", "FAILED"]);

export interface RawEvents {
	spentCents: number;
	list: { eventId: string; name: string; shopName: string | null; startDate: string }[];
}

/** Les manips auxquelles l'utilisateur a réellement participé sur l'année. */
export async function fetchEvents(userId: string, year: number): Promise<RawEvents> {
	const [list, spent] = await Promise.all([
		db
			.select({
				eventId: events.id,
				name: events.name,
				shopName: shops.name,
				startDate: events.startDate,
			})
			.from(eventParticipants)
			.innerJoin(events, eq(eventParticipants.eventId, events.id))
			.leftJoin(shops, eq(events.shopId, shops.id))
			.where(
				and(
					eq(eventParticipants.userId, userId),
					eq(eventParticipants.status, "APPROVED"),
					withinYear(events.startDate, year),
				),
			)
			.orderBy(events.startDate),

		db
			.select({ cents: sql<number>`coalesce(sum(abs(${transactions.amount})), 0)` })
			.from(transactions)
			.where(
				and(
					eq(transactions.targetUserId, userId),
					eq(transactions.type, "PURCHASE"),
					isNotNull(transactions.eventId),
					validStatus,
					withinYear(transactions.createdAt, year),
				),
			),
	]);

	return {
		spentCents: Number(spent[0]?.cents ?? 0),
		list: list.map((e) => ({
			eventId: e.eventId,
			name: e.name,
			shopName: e.shopName,
			startDate: new Date(e.startDate).toISOString(),
		})),
	};
}

export interface RawSocial {
	sentCents: number;
	receivedCents: number;
	transferCount: number;
	topRecipient: { userId: string; name: string; cents: number } | null;
	topSender: { userId: string; name: string; cents: number } | null;
}

/**
 * Un virement P2P écrit deux lignes (débit et crédit), toutes deux émises par
 * l'expéditeur. Filtrer sur `targetUserId = moi` isole naturellement la bonne
 * moitié de l'écriture : le signe du montant dit ensuite le sens.
 *
 * Attention, sur la ligne de crédit `receiverUserId` vaut le destinataire —
 * c'est-à-dire moi. Le contact recherché est alors `issuerId`.
 */
export async function fetchSocial(userId: string, year: number): Promise<RawSocial> {
	const scope = and(
		eq(transactions.targetUserId, userId),
		eq(transactions.type, "TRANSFER"),
		validStatus,
		withinYear(transactions.createdAt, year),
	);

	const fullName = sql<string>`${users.prenom} || ' ' || ${users.nom}`;

	const [sentRows, receivedRows] = await Promise.all([
		db
			.select({
				userId: users.id,
				name: fullName,
				cents: sql<number>`sum(abs(${transactions.amount}))`,
				count: sql<number>`count(*)`,
			})
			.from(transactions)
			.innerJoin(users, eq(users.id, transactions.receiverUserId))
			.where(and(scope, lt(transactions.amount, 0)))
			.groupBy(users.id, users.prenom, users.nom)
			.orderBy(desc(sql`sum(abs(${transactions.amount}))`)),

		db
			.select({
				userId: users.id,
				name: fullName,
				cents: sql<number>`sum(abs(${transactions.amount}))`,
				count: sql<number>`count(*)`,
			})
			.from(transactions)
			.innerJoin(users, eq(users.id, transactions.issuerId))
			.where(and(scope, gt(transactions.amount, 0)))
			.groupBy(users.id, users.prenom, users.nom)
			.orderBy(desc(sql`sum(abs(${transactions.amount}))`)),
	]);

	const sum = (rows: { cents: number }[]) =>
		rows.reduce((acc, r) => acc + Number(r.cents), 0);
	const count = (rows: { count: number }[]) =>
		rows.reduce((acc, r) => acc + Number(r.count), 0);
	const top = (rows: { userId: string; name: string; cents: number }[]) =>
		rows.length > 0
			? { userId: rows[0].userId, name: rows[0].name, cents: Number(rows[0].cents) }
			: null;

	return {
		sentCents: sum(sentRows),
		receivedCents: sum(receivedRows),
		transferCount: count(sentRows) + count(receivedRows),
		topRecipient: top(sentRows),
		topSender: top(receivedRows),
	};
}

export interface RawFams {
	famsId: string;
	name: string;
	myShareCents: number;
	famsTotalCents: number;
	memberCount: number;
}

/**
 * Dépenses imputées au portefeuille de la fam'ss. On retient la fam'ss sur
 * laquelle l'utilisateur a le plus consommé dans l'année.
 */
export async function fetchFams(userId: string, year: number): Promise<RawFams | null> {
	const [mine] = await db
		.select({
			famsId: famss.id,
			name: famss.name,
			cents: sql<number>`sum(abs(${transactions.amount}))`,
		})
		.from(transactions)
		.innerJoin(famss, eq(famss.id, transactions.famsId))
		.where(
			and(
				eq(transactions.targetUserId, userId),
				eq(transactions.walletSource, "FAMILY"),
				eq(transactions.type, "PURCHASE"),
				validStatus,
				withinYear(transactions.createdAt, year),
			),
		)
		.groupBy(famss.id, famss.name)
		.orderBy(desc(sql`sum(abs(${transactions.amount}))`))
		.limit(1);

	if (!mine) return null;

	const [totals, members] = await Promise.all([
		db
			.select({ cents: sql<number>`coalesce(sum(abs(${transactions.amount})), 0)` })
			.from(transactions)
			.where(
				and(
					eq(transactions.famsId, mine.famsId),
					eq(transactions.walletSource, "FAMILY"),
					eq(transactions.type, "PURCHASE"),
					validStatus,
					withinYear(transactions.createdAt, year),
				),
			),
		db
			.select({ count: sql<number>`count(*)` })
			.from(famsMembers)
			.where(eq(famsMembers.famsId, mine.famsId)),
	]);

	return {
		famsId: mine.famsId,
		name: mine.name,
		myShareCents: Number(mine.cents),
		famsTotalCents: Number(totals[0]?.cents ?? 0),
		memberCount: Number(members[0]?.count ?? 0),
	};
}

export interface RawStaff {
	salesCount: number;
	servedUsers: number;
	volumeCents: number;
	busiestHour: number;
}

/**
 * Activité derrière le bar : les ventes encaissées *pour quelqu'un d'autre*.
 * La comparaison `issuerId <> targetUserId` est la convention déjà retenue
 * dans les stats boquette pour écarter le self-service.
 */
export async function fetchStaff(userId: string, year: number): Promise<RawStaff | null> {
	const hour = sql<number>`extract(hour from ${transactions.createdAt})`;

	const scope = and(
		eq(transactions.issuerId, userId),
		sql`${transactions.issuerId} <> ${transactions.targetUserId}`,
		eq(transactions.type, "PURCHASE"),
		validStatus,
		withinYear(transactions.createdAt, year),
	);

	const [[totals], hours] = await Promise.all([
		db
			.select({
				salesCount: sql<number>`count(*)`,
				servedUsers: sql<number>`count(distinct ${transactions.targetUserId})`,
				volumeCents: sql<number>`coalesce(sum(abs(${transactions.amount})), 0)`,
			})
			.from(transactions)
			.where(scope),
		db
			.select({ hour, lines: sql<number>`count(*)` })
			.from(transactions)
			.where(scope)
			.groupBy(hour)
			.orderBy(desc(sql`count(*)`))
			.limit(1),
	]);

	const salesCount = Number(totals?.salesCount ?? 0);
	if (salesCount === 0) return null;

	return {
		salesCount,
		servedUsers: Number(totals?.servedUsers ?? 0),
		volumeCents: Number(totals?.volumeCents ?? 0),
		busiestHour: Number(hours[0]?.hour ?? 0),
	};
}

/** Identité affichée en ouverture de la rétro. */
export async function fetchRetroUser(userId: string) {
	return db.query.users.findFirst({
		where: eq(users.id, userId),
		columns: { prenom: true, bucque: true, promss: true, tabagnss: true },
	});
}
