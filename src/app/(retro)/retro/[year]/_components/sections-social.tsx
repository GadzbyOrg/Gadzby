import { formatDayLong, hourLabel } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";
import { formatPrice } from "@/lib/utils";

import { CountUp } from "./count-up";
import { Reveal } from "./reveal";

export function EventsSection({ payload }: { payload: RetroPayload }) {
	const { events } = payload;
	if (events.count === 0) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-display">
					<CountUp value={events.count} /> manips
				</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="max-w-prose text-lg opacity-75">
					Tu y as laissé <strong>{formatPrice(events.spentCents)}</strong>. Aucun regret,
					manifestement.
				</p>
			</Reveal>
			<ul className="m-0 list-none space-y-3 p-0">
				{events.list.slice(0, 5).map((event, i) => (
					<li key={event.eventId}>
						<Reveal delay={260 + i * 80}>
							<div className="flex items-baseline justify-between gap-4 border-b border-current/20 pb-3">
								<span className="text-lg font-semibold">{event.name}</span>
								<span className="retro-label shrink-0">
									{formatDayLong(event.startDate.slice(0, 10))}
								</span>
							</div>
						</Reveal>
					</li>
				))}
			</ul>
		</div>
	);
}

export function TransfersSection({ payload }: { payload: RetroPayload }) {
	const { social } = payload;
	if (social.transferCount === 0) return null;

	const binome = social.topRecipient ?? social.topSender;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">Ton binôme financier</p>
			</Reveal>
			{binome && (
				<Reveal delay={120}>
					<p className="retro-display">{binome.name}</p>
				</Reveal>
			)}
			<Reveal delay={260}>
				<p className="max-w-prose text-lg opacity-75">
					Tu as envoyé <strong>{formatPrice(social.sentCents)}</strong> et reçu{" "}
					<strong>{formatPrice(social.receivedCents)}</strong> sur{" "}
					<strong>{social.transferCount}</strong> virements.
				</p>
			</Reveal>
		</div>
	);
}

export function FamsSection({ payload }: { payload: RetroPayload }) {
	const fams = payload.fams;
	if (!fams || fams.famsTotalCents === 0) return null;

	const share = Math.round((fams.myShareCents / fams.famsTotalCents) * 100);

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">Ta fam’ss</p>
			</Reveal>
			<Reveal delay={120}>
				<p className="retro-display">{fams.name}</p>
			</Reveal>
			<Reveal delay={260}>
				<p className="max-w-prose text-lg opacity-75">
					Tu représentes <strong>{share} %</strong> de ce que la fam’ss a consommé cette année, à{" "}
					<strong>{fams.memberCount}</strong> membres.
				</p>
			</Reveal>
		</div>
	);
}

export function RankSection({ payload }: { payload: RetroPayload }) {
	const rank = payload.rank;
	if (!rank || rank.cohortSize < 5) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-display">
					#<CountUp value={rank.position} />
				</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="retro-headline">de ta proms {rank.promss}</p>
			</Reveal>
			<Reveal delay={280}>
				<p className="max-w-prose text-lg opacity-75">
					Sur <strong>{rank.cohortSize}</strong> camarades actifs cette année. Tu dépenses plus que{" "}
					<strong>{rank.percentile} %</strong> d’entre eux.
				</p>
			</Reveal>
		</div>
	);
}

export function StaffSection({ payload }: { payload: RetroPayload }) {
	const staff = payload.staff;
	if (!staff) return null;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-label">De l’autre côté du comptoir</p>
			</Reveal>
			<Reveal delay={120}>
				<p className="retro-display">
					<CountUp value={staff.salesCount} /> ventes
				</p>
			</Reveal>
			<Reveal delay={260}>
				<p className="max-w-prose text-lg opacity-75">
					Tu as servi <strong>{staff.servedUsers}</strong> personnes différentes, pour{" "}
					<strong>{formatPrice(staff.volumeCents)}</strong> encaissés. Ton coup de feu :{" "}
					<strong>{hourLabel(staff.busiestHour)}</strong>.
				</p>
			</Reveal>
		</div>
	);
}
