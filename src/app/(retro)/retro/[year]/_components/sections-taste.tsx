import { timesLabel, volumeLabel } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { CountUp } from "./count-up";
import { Reveal } from "./reveal";

export function SignatureSection({ payload }: { payload: RetroPayload }) {
	const top = payload.topProducts[0];
	if (!top) return null;

	const volume = volumeLabel(top.quantity, top.unit);

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">Ton produit signature</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="retro-display">{top.name}</p>
			</Reveal>
			<Reveal delay={300}>
				<p className="max-w-prose text-lg opacity-75">
					{timesLabel(top.lines)} sur l’année
					{volume ? <> — soit {volume}</> : null}
					{top.shopName ? <>, à {top.shopName}</> : null}. Soit{" "}
					<strong>{formatPrice(top.cents)}</strong> de fidélité.
				</p>
			</Reveal>
		</div>
	);
}

export function VariantSection({ payload }: { payload: RetroPayload }) {
	const variant = payload.signatureVariant;
	if (!variant) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-headline">Tu es plutôt</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="retro-display">{variant.name}</p>
			</Reveal>
			<Reveal delay={300}>
				<p className="max-w-prose text-lg opacity-75">
					Commandé <strong>{variant.lines}</strong> fois. Les autres formats n’ont jamais vraiment
					eu leur chance.
				</p>
			</Reveal>
		</div>
	);
}

export function TopProductsSection({ payload }: { payload: RetroPayload }) {
	const products = payload.topProducts;
	if (products.length < 2) return null;

	return (
		<ol className="m-0 list-none space-y-6 p-0">
			{products.map((product, i) => (
				<li key={product.productId}>
					<Reveal delay={i * 90}>
						<div className="flex items-baseline gap-5 border-b border-current/20 pb-5">
							<span className="retro-headline w-14 shrink-0 opacity-45">
								{String(i + 1).padStart(2, "0")}
							</span>
							<span className="flex-1 text-xl font-semibold sm:text-2xl">{product.name}</span>
							<span className="retro-label shrink-0 text-right">
								{timesLabel(product.lines)}
							</span>
						</div>
					</Reveal>
				</li>
			))}
		</ol>
	);
}

export function ShopsSection({ payload }: { payload: RetroPayload }) {
	const shops = payload.shops;
	const favourite = shops[0];
	if (!favourite) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">Ta boquette</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="retro-display">{favourite.name}</p>
			</Reveal>
			<Reveal delay={300}>
				<p className="max-w-prose text-lg opacity-75">
					<CountUp value={favourite.orders} /> passages, {formatPrice(favourite.cents)} au total.
					{shops.length > 1 ? (
						<>
							{" "}
							Tu as aussi poussé la porte de <strong>{shops.length - 1}</strong> autre
							{shops.length > 2 ? "s" : ""} boquette{shops.length > 2 ? "s" : ""}.
						</>
					) : null}
				</p>
			</Reveal>
		</div>
	);
}
