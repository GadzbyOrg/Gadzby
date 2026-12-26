"use client";

import { IconLoader2, IconTrash, IconUsers, IconWallet } from "@tabler/icons-react";
import { useEffect } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type CartProduct, getCartTotals } from "@/features/shops/cart";

interface Product extends CartProduct {
    name: string;
}

interface CartSummaryProps {
    cart: Record<string, number>;
    products: Product[];
    selectedClient: any;
    paymentSource: "PERSONAL" | "FAMILY";
    setPaymentSource: (source: "PERSONAL" | "FAMILY") => void;
    clientFamss: any[];
    selectedFamsId: string;
    setSelectedFamsId: (id: string) => void;
    onValidate: () => void;
    isSubmitting: boolean;
    onUpdateCart: (product: any, delta: number, variantId?: string) => void;
    onClearCart?: () => void;
    error: string | null;
    success: string | null;
    isSelfService?: boolean;
    famssEnabled?: boolean;
    className?: string;
}

export function CartSummary({
    cart,
    products,
    selectedClient,
    paymentSource,
    setPaymentSource,
    clientFamss,
    selectedFamsId,
    setSelectedFamsId,
    onValidate,
    isSubmitting,
    onUpdateCart,
    onClearCart,
    error,
    success,
    isSelfService = false,
    famssEnabled = true,
    className
}: CartSummaryProps) {
    const cartItemsCount = Object.values(cart).reduce((a, b) => a + b, 0);

    // Force PERSONAL when fam'ss is globally disabled
    useEffect(() => {
        if (!famssEnabled && paymentSource === "FAMILY") {
            setPaymentSource("PERSONAL");
        }
    }, [famssEnabled, paymentSource, setPaymentSource]);

    const { items: itemsTotal, deposits: depositsTotal, total: cartTotal } = getCartTotals(cart, products);

    const selectedFams = clientFamss.find((f) => f.id === selectedFamsId);

    // In Self Service, we might not know the personal balance of the connected user easily here
    // unless passed. For now, we only show balance estimation if selectedClient is present.
    const currentBalance = selectedClient
        ? (paymentSource === "PERSONAL" ? selectedClient.balance : selectedFams?.balance || 0)
        : (selectedFams?.balance || 0); // specific fallback if needed

    const showPaymentOptions = selectedClient || isSelfService;

    return (
        <div className={`rounded-xl border border-border bg-surface-900 p-4 ${className}`}>

            {/* Header / Clear */}
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-fg">Panier ({cartItemsCount})</h3>
                {onClearCart && cartItemsCount > 0 && (
                    <button
                        onClick={onClearCart}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                    >
                        <IconTrash className="w-3 h-3" /> Vider
                    </button>
                )}
            </div>

            {/* Items List */}
            {cartItemsCount > 0 ? (
                <ul className="space-y-2 mb-4 text-sm text-fg-muted max-h-60 overflow-y-auto custom-scrollbar">
                    {Object.entries(cart).map(([key, qty]) => {
                        let product: any;
                        let variant: any;
                        let price: number = 0;
                        let variantId: string | undefined;

                        if (key.includes(':')) {
                            const [pId, vId] = key.split(':');
                            product = products.find(p => p.id === pId);
                            variantId = vId;
                            variant = product?.variants?.find((v: any) => v.id === vId);
                            price = variant?.price ?? (product ? Math.round(product.price * (variant?.quantity || 0)) : 0);
                        } else {
                            product = products.find(p => p.id === key);
                            price = product?.price || 0;
                        }

                        if (!product) return null;

                        return (
                            <li
                                key={key}
                                className="flex justify-between items-center bg-elevated p-2 rounded-lg"
                            >
                                <span className="flex-1">
                                    <div className="text-fg font-medium">{product.name} {variant && <span className="text-fg-muted text-xs font-normal">({variant.name})</span>}</div>
                                    <div className="text-xs text-fg-subtle">{(price / 100).toFixed(2)}€ x {qty}</div>
                                    {product.depositAmount > 0 && (
                                        <div className="text-xs text-amber-400">+ {(product.depositAmount / 100).toFixed(2)}€ de caution x {qty}</div>
                                    )}
                                </span>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-fg">
                                        {((price * qty) / 100).toFixed(2)}€
                                    </span>
                                    <div className="flex items-center gap-1 ml-2">
                                        <button
                                            onClick={() => onUpdateCart(product, -1, variantId)}
                                            className="h-6 w-6 border border-border hover:bg-red-500/20 hover:text-red-400 text-fg-muted rounded flex items-center justify-center transition-colors"
                                        >
                                            -
                                        </button>
                                        <button
                                            onClick={() => onUpdateCart(product, 1, variantId)}
                                            className="h-6 w-6 border border-border hover:bg-accent-500/20 hover:text-accent-400 text-fg-muted rounded flex items-center justify-center transition-colors"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <div className="text-fg-subtle text-sm mb-4 italic text-center py-4 border border-dashed border-border rounded-lg">
                    Panier vide
                </div>
            )}

            {depositsTotal > 0 && (
                <dl className="border-t border-border pt-3 mb-3 space-y-1 text-sm text-fg-muted">
                    <div className="flex justify-between">
                        <dt>Articles</dt>
                        <dd className="font-mono">{(itemsTotal / 100).toFixed(2)}€</dd>
                    </div>
                    <div className="flex justify-between text-amber-400">
                        <dt>Cautions (remboursées au retour)</dt>
                        <dd className="font-mono">{(depositsTotal / 100).toFixed(2)}€</dd>
                    </div>
                </dl>
            )}

            <div className="border-t border-border pt-3 flex items-center justify-between mb-4">
                <span className="font-semibold text-fg">Total</span>
                <div className="text-2xl font-bold font-mono text-fg">
                    {(cartTotal / 100).toFixed(2)}€
                </div>
            </div>

            {showPaymentOptions ? (
                <div className="space-y-3 mb-4">
                    {/* Payment Source Selector — only when fam'ss feature is on */}
                    {famssEnabled && (
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                onClick={() => setPaymentSource("PERSONAL")}
                                className={`flex items-center justify-center p-2 rounded-lg border text-sm transition-all ${paymentSource === "PERSONAL"
                                    ? "bg-elevated border-accent-500 text-fg"
                                    : "bg-surface-900 border-border text-fg-muted hover:bg-elevated"
                                    }`}
                            >
                                <IconWallet className="h-4 w-4 mr-1.5" />
                                Perso
                            </button>
                            <button
                                onClick={() => {
                                    setPaymentSource("FAMILY");
                                    if (clientFamss.length > 0 && !selectedFamsId) {
                                        setSelectedFamsId(clientFamss[0].id);
                                    }
                                }}
                                disabled={clientFamss.length === 0}
                                className={`flex items-center justify-center p-2 rounded-lg border text-sm transition-all ${paymentSource === "FAMILY"
                                    ? "bg-elevated border-accent-500 text-fg"
                                    : "bg-surface-900 border-border text-fg-muted hover:bg-elevated disabled:opacity-50"
                                    }`}
                            >
                                <IconUsers className="h-4 w-4 mr-1.5" />
                                Fam&apos;ss
                            </button>
                        </div>
                    )}

                    {paymentSource === "FAMILY" && clientFamss.length > 0 && (
                        <Select value={selectedFamsId} onValueChange={setSelectedFamsId}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {clientFamss.map((f: any) => (
                                    <SelectItem key={f.id} value={f.id}>
                                        {f.name} ({(f.balance / 100).toFixed(2)}€)
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}

                    {selectedClient && (
                        <div className="flex justify-between items-center text-sm px-2 py-1 rounded bg-surface-900 border border-border">
                            <span className="text-fg-muted">Nouveau solde estimé</span>
                            <span
                                className={
                                    currentBalance - cartTotal < 0
                                        ? "text-red-400"
                                        : "text-green-400"
                                }
                            >
                                {((currentBalance - cartTotal) / 100).toFixed(2)}€
                            </span>
                        </div>
                    )}
                </div>
            ) : (
                <div className="p-3 bg-yellow-400/10 border border-yellow-400/20 rounded-lg text-yellow-400 text-sm mb-4">
                    Veuillez sélectionner un client pour encaisser.
                </div>
            )}

            {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-4 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
                    {success}
                </div>
            )}

            <button
                onClick={onValidate}
                disabled={
                    !showPaymentOptions ||
                    cartItemsCount === 0 ||
                    isSubmitting ||
                    (paymentSource === "FAMILY" && !selectedFamsId) ||
                    (selectedClient && (currentBalance - cartTotal < 0))
                }
                className="w-full rounded-lg bg-green-600 px-4 py-3 text-sm font-bold text-white hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
                {isSubmitting && <IconLoader2 className="h-4 w-4 animate-spin" />}
                {isSelfService ? "PAYER" : "ENCAISSER"} {cartTotal > 0 && `- ${(cartTotal / 100).toFixed(2)}€`}
            </button>
        </div>
    );
}
