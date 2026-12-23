"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { products } from "@/db/schema/products";
import {
	checkShopPermission,
} from "@/features/shops/utils";
import { authenticatedAction } from "@/lib/actions";

import { requireManagedEvent } from "../authorization";
import {
	linkProductsSchema,
	shopIdSchema,
	unlinkProductSchema,
	updateEventProductPriceSchema,
} from "../schemas";

export const getAvailableProductsAction = authenticatedAction(
	shopIdSchema,
	async (data, { session }) => {
		const authorized = await checkShopPermission(
			session.userId,
			session.permissions,
			data.shopId,
			"MANAGE_EVENTS"
		);
		if (!authorized) return { error: "Unauthorized" };

		const available = await db.query.products.findMany({
			where: and(
				eq(products.shopId, data.shopId),
				isNull(products.eventId),
				eq(products.isArchived, false)
			),
		});

		return { success: "Products retrieved", data: available };
	},
	{ name: "getAvailableProductsAction" },
);

export const linkProductsToEvent = authenticatedAction(
	linkProductsSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const linked = await db
			.update(products)
			.set({ eventId: event.id })
			.where(and(inArray(products.id, data.productIds), eq(products.shopId, event.shopId)))
			.returning({ id: products.id });
		if (linked.length === 0) return { error: "Produits introuvables" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Products linked" };
	},
	{ name: "linkProductsToEvent" },
);

export const unlinkProductFromEvent = authenticatedAction(
	unlinkProductSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const unlinked = await db
			.update(products)
			.set({ eventId: null, eventPrice: null })
			.where(and(eq(products.id, data.productId), eq(products.eventId, event.id)))
			.returning({ id: products.id });
		if (unlinked.length === 0) return { error: "Produit introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Product unlinked" };
	},
	{ name: "unlinkProductFromEvent" },
);

export const setEventProductPrice = authenticatedAction(
	updateEventProductPriceSchema,
	async (data, { session }) => {
		const event = await requireManagedEvent(data.eventId, session);

		const priced = await db
			.update(products)
			.set({ eventPrice: data.eventPrice })
			.where(and(eq(products.id, data.productId), eq(products.eventId, event.id)))
			.returning({ id: products.id });
		if (priced.length === 0) return { error: "Produit introuvable" };

		revalidatePath(`/admin/shops/${event.shopId}/events/${data.eventId}`);
		return { success: "Product price updated" };
	},
	{ name: "setEventProductPrice" },
);
