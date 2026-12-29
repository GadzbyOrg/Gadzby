interface CartVariant {
	id: string;
	quantity: number;
	price: number | null;
}

export interface CartProduct {
	id: string;
	price: number;
	depositAmount?: number | null;
	variants?: CartVariant[];
}

/** Clé : `productId` ou `productId:variantId`. Valeur : quantité. */
export type Cart = Record<string, number>;

export interface CartTotals {
	/** Prix des articles, acquis à la boquette. */
	items: number;
	/** Cautions, rendues au retour. */
	deposits: number;
	/** Montant débité. */
	total: number;
}

function getUnitPrice(product: CartProduct, variantId?: string): number {
	if (!variantId) return product.price;
	const variant = product.variants?.find((v) => v.id === variantId);
	return variant?.price ?? Math.round(product.price * (variant?.quantity ?? 0));
}

/** Totaux du panier en centimes. Les produits inconnus sont ignorés. */
export function getCartTotals(cart: Cart, products: readonly CartProduct[]): CartTotals {
	return Object.entries(cart).reduce<CartTotals>(
		(totals, [key, quantity]) => {
			const [productId, variantId] = key.split(":");
			const product = products.find((p) => p.id === productId);
			if (!product) return totals;

			const items = totals.items + getUnitPrice(product, variantId) * quantity;
			const deposits = totals.deposits + (product.depositAmount ?? 0) * quantity;
			return { items, deposits, total: items + deposits };
		},
		{ items: 0, deposits: 0, total: 0 },
	);
}
