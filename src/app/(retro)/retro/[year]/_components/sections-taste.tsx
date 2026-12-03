import { groupShops } from "@/features/retro/display";
import { timesLabel, volumeLabel } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";

import { Bars } from "../../../_components/bars";

const SHOPS_SHOWN = 4;

export function TopProductsSection({ payload }: { payload: RetroPayload }) {
	const { signatureVariant, topProducts } = payload;
	const [first] = topProducts;
	if (!first) return null;

	const isTied = topProducts[1]?.lines === first.lines;
	const volume = isTied ? null : volumeLabel(first.quantity, first.unit);

	return (
		<>
			<h2 className="retro-title">
				{isTied ? "Tes achats les plus fréquents" : `${first.name}, ton achat le plus fréquent`}
			</h2>
			{volume && <p className="retro-note">{volume} sur l’année.</p>}
			<Bars
				rows={topProducts.map(({ lines, name, productId }) => ({
					key: productId,
					name,
					value: lines,
					label: timesLabel(lines),
				}))}
			/>
			{signatureVariant && (
				<p className="retro-note">
					Format le plus commandé : {signatureVariant.name}, {timesLabel(signatureVariant.lines)}.
				</p>
			)}
		</>
	);
}

/** Chaque boquette occupe une hauteur proportionnelle au nombre de passages. */
export function ShopsSection({ payload }: { payload: RetroPayload }) {
	const { rest, top } = groupShops(payload.shops, SHOPS_SHOWN);
	const [favourite] = top;
	if (!favourite) return null;

	return (
		<>
			<h2 className="retro-title">Tes passages par boquette</h2>
			<ol className="retro-shops">
				{top.map((shop) => (
					<li key={shop.shopId} style={{ flex: `${shop.orders} 0 0` }}>
						<span className="retro-name">{shop.name}</span>
						<span>{shop.orders}</span>
					</li>
				))}
				{rest && (
					<li style={{ flex: `${rest.orders} 0 0` }}>
						<span className="retro-name">{rest.count} autres</span>
						<span>{rest.orders}</span>
					</li>
				)}
			</ol>
		</>
	);
}
