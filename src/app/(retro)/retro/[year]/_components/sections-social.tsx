import { ordinalLabel } from "@/features/retro/display";
import { formatDayLong, hourLabel } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { type Fact, Facts } from "../../../_components/facts";
import { Figure } from "../../../_components/figure";

const NUMBER = new Intl.NumberFormat("fr-FR");
const EVENTS_SHOWN = 6;

export function EventsSection({ payload }: { payload: RetroPayload }) {
	const { events } = payload;

	return (
		<>
			<h2 className="retro-title">
				{events.count} manip{events.count > 1 ? "s" : ""}, {formatPrice(events.spentCents)}
			</h2>
			<Facts
				facts={events.list.slice(0, EVENTS_SHOWN).map((event) => ({
					label: event.name,
					value: formatDayLong(event.startDate.slice(0, 10)),
				}))}
			/>
		</>
	);
}

export function TransfersSection({ payload }: { payload: RetroPayload }) {
	const { receivedCents, sentCents, topRecipient, topSender, transferCount } = payload.social;

	const facts: Fact[] = [
		{ label: "Envoyé", value: formatPrice(sentCents) },
		{ label: "Reçu", value: formatPrice(receivedCents) },
		...(topRecipient
			? [{ label: `Surtout à ${topRecipient.name}`, value: formatPrice(topRecipient.cents) }]
			: []),
		...(topSender
			? [{ label: `Surtout de ${topSender.name}`, value: formatPrice(topSender.cents) }]
			: []),
	];

	return (
		<>
			<h2 className="retro-title">
				{transferCount} virement{transferCount > 1 ? "s" : ""} avec les autres
			</h2>
			<Facts facts={facts} />
		</>
	);
}

export function FamsSection({ payload }: { payload: RetroPayload }) {
	const { fams } = payload;
	if (!fams) return null;

	const share = Math.round((fams.myShareCents / fams.famsTotalCents) * 100);

	return (
		<>
			<h2 className="retro-title">Ta part dans les achats de {fams.name}</h2>
			<Figure>{`${share} %`}</Figure>
			<p className="retro-note">
				{formatPrice(fams.myShareCents)} sur {formatPrice(fams.famsTotalCents)}, à {fams.memberCount}{" "}
				membres.
			</p>
		</>
	);
}

export function RankSection({ payload }: { payload: RetroPayload }) {
	const { rank } = payload;
	if (!rank) return null;

	return (
		<>
			<h2 className="retro-title">
				{ordinalLabel(rank.position)} sur {rank.cohortSize} en {rank.promss}
			</h2>
			<p className="retro-note">Classement des dépenses de ta prom’ss.</p>
			<div className="retro-crowd" aria-hidden>
				{Array.from({ length: rank.cohortSize }, (_, i) => (
					<i key={i} data-me={i + 1 === rank.position} />
				))}
			</div>
		</>
	);
}

export function StaffSection({ payload }: { payload: RetroPayload }) {
	const { staff } = payload;
	if (!staff) return null;

	return (
		<>
			<h2 className="retro-title">Ventes passées derrière le bar</h2>
			<Figure>{NUMBER.format(staff.salesCount)}</Figure>
			<Facts
				facts={[
					{ label: "Personnes servies", value: NUMBER.format(staff.servedUsers) },
					{ label: "Encaissé", value: formatPrice(staff.volumeCents) },
					{ label: "Heure la plus chargée", value: hourLabel(staff.busiestHour) },
				]}
			/>
		</>
	);
}
