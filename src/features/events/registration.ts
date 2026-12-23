import "server-only";

import { and, count, eq, gte, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { eventParticipants } from "@/db/schema/event-participants";
import { events } from "@/db/schema/events";
import { transactions } from "@/db/schema/transactions";
import { users } from "@/db/schema/users";
import { AppError } from "@/lib/errors";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Registration = { eventId: string; userId: string; issuerId: string };
type NewParticipant = { userId: string; weight: number };

/** Verrouille l'événement : ses inscriptions et désinscriptions passent une par une. */
async function lockEvent(tx: Tx, eventId: string) {
	const [event] = await tx.select().from(events).where(eq(events.id, eventId)).for("update");
	if (!event) throw new AppError("Événement introuvable", { status: 404 });
	return event;
}

async function countParticipants(tx: Tx, eventId: string) {
	const [result] = await tx
		.select({ count: count() })
		.from(eventParticipants)
		.where(eq(eventParticipants.eventId, eventId));
	return result.count;
}

/** Débite seulement si le solde suffit, dans la même requête. */
async function debitDeposit(tx: Tx, userId: string, deposit: number) {
	const [debited] = await tx
		.update(users)
		.set({ balance: sql`${users.balance} - ${deposit}` })
		.where(and(eq(users.id, userId), gte(users.balance, deposit)))
		.returning({ isAsleep: users.isAsleep });
	if (!debited) throw new AppError("Solde insuffisant pour l'acompte");
	if (debited.isAsleep) throw new AppError("Compte désactivé");
}

/** Inscrit et débite l'acompte éventuel. Renvoie `false` si déjà inscrit. */
export async function registerParticipant(
	{ eventId, userId, issuerId }: Registration,
	expectedStatus: string,
) {
	return db.transaction(async (tx) => {
		const event = await lockEvent(tx, eventId);
		// Les droits ont été vérifiés pour ce statut : il ne doit pas avoir changé.
		if (event.status !== expectedStatus) {
			throw new AppError("L'événement vient de changer, réessayez.");
		}

		const [added] = await tx
			.insert(eventParticipants)
			.values({ eventId, userId, status: "APPROVED", weight: 1 })
			.onConflictDoNothing()
			.returning({ userId: eventParticipants.userId });
		if (!added) return false;

		if (event.maxParticipants && (await countParticipants(tx, eventId)) > event.maxParticipants) {
			throw new AppError("L'événement est complet");
		}

		const deposit = event.acompte || 0;
		if (deposit > 0 && event.status === "OPEN") {
			await debitDeposit(tx, userId, deposit);
			await tx.insert(transactions).values({
				amount: -deposit,
				type: "PURCHASE",
				walletSource: "PERSONAL",
				issuerId,
				targetUserId: userId,
				shopId: event.shopId,
				eventId,
				description: `Acompte événement: ${event.name}`,
				status: "COMPLETED",
			});
		}
		return true;
	});
}

/** Acompte encore dû à l'utilisateur : payé moins déjà remboursé, hors achats de produits. */
async function getRefundableDeposit(tx: Tx, eventId: string, userId: string) {
	const [result] = await tx
		.select({ net: sql<string | null>`sum(${transactions.amount})` })
		.from(transactions)
		.where(
			and(
				eq(transactions.eventId, eventId),
				eq(transactions.targetUserId, userId),
				inArray(transactions.type, ["PURCHASE", "REFUND"]),
				eq(transactions.status, "COMPLETED"),
				isNull(transactions.productId),
			),
		);
	return Math.max(0, -Number(result?.net ?? 0));
}

/** Désinscrit et rembourse l'acompte. Renvoie `false` si l'utilisateur n'était pas inscrit. */
export async function unregisterParticipant({ eventId, userId, issuerId }: Registration) {
	return db.transaction(async (tx) => {
		const event = await lockEvent(tx, eventId);
		if (event.status !== "DRAFT" && event.status !== "OPEN") {
			throw new AppError("L'événement a commencé ou est terminé, impossible de se désinscrire.");
		}

		const [removed] = await tx
			.delete(eventParticipants)
			.where(and(eq(eventParticipants.eventId, eventId), eq(eventParticipants.userId, userId)))
			.returning({ userId: eventParticipants.userId });
		if (!removed) return false;

		const refund = await getRefundableDeposit(tx, eventId, userId);
		if (refund > 0) {
			await tx
				.update(users)
				.set({ balance: sql`${users.balance} + ${refund}` })
				.where(eq(users.id, userId));
			await tx.insert(transactions).values({
				amount: refund,
				type: "REFUND",
				walletSource: "PERSONAL",
				issuerId,
				targetUserId: userId,
				shopId: event.shopId,
				eventId,
				description: `Remboursement acompte: ${event.name}`,
				status: "COMPLETED",
			});
		}
		return true;
	});
}

/** Import groupé : tout ou rien si la limite de participants est dépassée. */
export async function importRegistrations(eventId: string, participants: NewParticipant[]) {
	if (participants.length === 0) return;
	await db.transaction(async (tx) => {
		const event = await lockEvent(tx, eventId);
		await tx
			.insert(eventParticipants)
			.values(participants.map((p) => ({ eventId, status: "APPROVED" as const, ...p })))
			.onConflictDoNothing();

		if (!event.maxParticipants) return;
		const total = await countParticipants(tx, eventId);
		if (total > event.maxParticipants) {
			throw new AppError(
				`Impossible d'importer : ${total} participants pour une limite de ${event.maxParticipants}.`,
			);
		}
	});
}
