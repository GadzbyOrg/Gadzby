import Link from "next/link";

import { GadzbyMark } from "@/components/gadzby-mark";
import { formatDayLong, hourLabel, timesLabel, weekdayName } from "@/features/retro/format";
import type { ShopRecap } from "@/features/retro/shop-queries";
import { formatPrice } from "@/lib/utils";

import { Bars } from "../../../../../_components/bars";
import { Facts } from "../../../../../_components/facts";
import { Figure } from "../../../../../_components/figure";
import { HourBars } from "../../../../../_components/hour-bars";
import { YearHeatmap } from "../../../../../_components/year-heatmap";

interface SectionProps {
	recap: ShopRecap;
}

const NUMBER = new Intl.NumberFormat("fr-FR");

export function OpeningSection({ shop, year }: { shop: { name: string; slug: string }; year: number }) {
	return (
		<>
			<Link href={`/shops/${shop.slug}/manage/statistics`} className="retro-close">
				Retour aux statistiques
			</Link>
			<GadzbyMark className="retro-logo" />
			<div className="retro-opening-text">
				<h1 className="retro-title">
					{shop.name}, l’année {year}
				</h1>
			</div>
		</>
	);
}

export function TotalSection({ recap }: SectionProps) {
	const { days, totals } = recap;

	return (
		<>
			<h2 className="retro-title">Vous avez vendu pour</h2>
			<Figure>{formatPrice(totals.cents)}</Figure>
			<Facts
				facts={[
					{ label: "Articles vendus", value: NUMBER.format(totals.lines) },
					{ label: "Passages en caisse", value: NUMBER.format(totals.orders) },
					{ label: "Clients différents", value: NUMBER.format(totals.customers) },
					{ label: "Jours avec une vente", value: NUMBER.format(days.length) },
				]}
			/>
		</>
	);
}

export function ProductsSection({ recap }: SectionProps) {
	const [first, second] = recap.topProducts;
	const isTied = first.lines === second?.lines;

	return (
		<>
			<h2 className="retro-title">
				{isTied ? "Vos produits les plus vendus" : `${first.name}, votre produit le plus vendu`}
			</h2>
			<Bars
				rows={recap.topProducts.map(({ id, lines, name }) => ({
					key: id,
					name,
					value: lines,
					label: timesLabel(lines),
				}))}
			/>
		</>
	);
}

export function HoursSection({ recap }: SectionProps) {
	const { byHour, peakHour, peakWeekday } = recap.time;

	return (
		<>
			<h2 className="retro-title">
				Surtout le {weekdayName(peakWeekday)}, surtout vers {hourLabel(peakHour)}
			</h2>
			<HourBars byHour={byHour} peakHour={peakHour} />
		</>
	);
}

export function CalendarSection({ recap }: SectionProps) {
	const { bestDay, days, year } = recap;
	if (!bestDay) return null;

	return (
		<>
			<h2 className="retro-title">
				Le {formatDayLong(bestDay.date)}, votre plus grosse journée : {formatPrice(bestDay.cents)}
			</h2>
			{bestDay.products.length > 0 && <p className="retro-note">{bestDay.products.join(", ")}.</p>}
			<YearHeatmap year={year} days={days} bestDate={bestDay.date} />
		</>
	);
}

/** Chaque prom'ss occupe une hauteur proportionnelle à son nombre de clients. */
export function PromssSection({ recap }: SectionProps) {
	return (
		<>
			<h2 className="retro-title">Vos clients par prom’ss</h2>
			<ol className="retro-shops">
				{recap.promss.map(({ customers, name }) => (
					<li key={name} style={{ flex: `${customers} 0 0` }}>
						<span className="retro-name">{name}</span>
						<span>{customers}</span>
					</li>
				))}
			</ol>
		</>
	);
}

export function SellersSection({ recap }: SectionProps) {
	return (
		<>
			<h2 className="retro-title">L’équipe derrière la caisse</h2>
			<p className="retro-note">Articles vendus par personne, hors libre-service.</p>
			<Bars
				rows={recap.sellers.map(({ id, lines, name }) => ({
					key: id,
					name,
					value: lines,
					label: NUMBER.format(lines),
				}))}
			/>
		</>
	);
}
