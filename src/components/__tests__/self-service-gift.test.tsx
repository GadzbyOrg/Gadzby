import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SelfServiceView } from "@/app/(dashboard)/shops/[slug]/_components/self-service-view";
import { processSelfServicePurchase } from "@/features/shops/actions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/features/auth/actions", () => ({ logoutAction: vi.fn() }));
vi.mock("@/features/shops/actions", () => ({
	getUserFamss: vi.fn(),
	processSelfServicePurchase: vi.fn(),
}));
vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/app/(dashboard)/shops/[slug]/_components/product-grid", () => ({
	ProductGrid: ({ products, onAddToCart }: any) => (
		<button onClick={() => onAddToCart(products[0], 1)}>Ajouter</button>
	),
}));
vi.mock("@/app/(dashboard)/shops/[slug]/_components/cart-summary", () => ({
	CartSummary: ({ onValidate }: any) => <button onClick={onValidate}>Payer</button>,
}));

const product = {
	id: "p1", name: "Snickers", description: null, price: 100, stock: 5, image: null,
	category: null, categoryId: "c1", allowSelfService: true, isArchived: false,
};

function buy() {
	fireEvent.click(screen.getAllByText("Ajouter")[0]);
	fireEvent.click(screen.getAllByText("Payer")[0]);
}

describe("self-service gift", () => {
	beforeEach(() => {
		render(
			<SelfServiceView
				shopSlug="foyer" products={[product]} categories={[]}
				disconnectAfterCheckout={false} famssEnabled={false}
			/>,
		);
	});

	it("plays again after each successful purchase", async () => {
		vi.mocked(processSelfServicePurchase).mockResolvedValue({ success: "ok" } as any);
		buy();
		const first = await screen.findByTestId("gift-animation");
		buy();
		await vi.waitFor(() => expect(screen.getByTestId("gift-animation")).not.toBe(first));
	});

	it("does not play when the purchase fails", async () => {
		vi.mocked(processSelfServicePurchase).mockResolvedValue({ error: "Solde insuffisant" } as any);
		buy();
		await vi.waitFor(() => expect(processSelfServicePurchase).toHaveBeenCalled());
		expect(screen.queryByTestId("gift-animation")).toBeNull();
	});
});
