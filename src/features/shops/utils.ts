import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { shops, shopUsers } from "@/db/schema";
import { AppError } from "@/lib/errors";


export function hasShopPermission(
	userPermissions: string[] | undefined | null,
	requiredPermission: string
): boolean {
	if (!userPermissions) return false;
	return userPermissions.includes(requiredPermission);
}

export async function getUserShopPermissions(
	userId: string,
	shopId: string
): Promise<string[]> {
	const member = await db.query.shopUsers.findFirst({
		where: and(eq(shopUsers.userId, userId), eq(shopUsers.shopId, shopId)),
		with: {
			shopRole: true,
		},
	});

	if (!member) return [];

	if (member.shopRole) {
		return member.shopRole.permissions;
	}

	return [];
}

export async function checkShopPermission(
	userId: string,
	userGlobalPermissions: string[],
	shopId: string,
	requiredPermission: string
): Promise<boolean> {
	// 1. Global Admin / Manager Override
	if (
		userGlobalPermissions.includes("ADMIN_ACCESS") ||
		userGlobalPermissions.includes("MANAGE_SHOPS")
	) {
		return true;
	}

	// 2. Shop Specific Permission
	const shopPermissions = await getUserShopPermissions(userId, shopId);
	return hasShopPermission(shopPermissions, requiredPermission);
}

/** Vrai si l'utilisateur tient la caisse d'au moins une boquette. */
export async function canSellInAnyShop(
	userId: string,
	userGlobalPermissions: string[]
): Promise<boolean> {
	if (
		userGlobalPermissions.includes("ADMIN_ACCESS") ||
		userGlobalPermissions.includes("MANAGE_SHOPS")
	) {
		return true;
	}

	const memberships = await db.query.shopUsers.findMany({
		where: eq(shopUsers.userId, userId),
		with: { shopRole: true },
	});
	return memberships.some((m) => hasShopPermission(m.shopRole?.permissions, "SELL"));
}

export async function getShopOrThrow(
    slug: string,
    userId: string,
    userGlobalPermissions: string[] = [],
    requiredPermission?: string
) {
    const shop = await db.query.shops.findFirst({
        where: eq(shops.slug, slug),
    });

    if (!shop) throw new AppError("Shop introuvable");

    if (requiredPermission) {
        const authorized = await checkShopPermission(
            userId,
            userGlobalPermissions,
            shop.id,
            requiredPermission
        );
        if (!authorized) throw new AppError("Non autorisé", { status: 403 });
    }

    return shop;
}
