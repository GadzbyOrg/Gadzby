import { cadenceLabel } from "@/features/retro/format";
import type { RetroPayload } from "@/features/retro/types";

import { CountUp } from "./count-up";
import { Reveal } from "./reveal";

export function OpeningSection({ payload }: { payload: RetroPayload }) {
	const { user, year } = payload;

	return (
		<div className="space-y-6">
			<Reveal>
				<p className="retro-headline">Salut {user.bucque || user.prenom},</p>
			</Reveal>
			<Reveal delay={120}>
				<p className="retro-display">{year}</p>
			</Reveal>
			<Reveal delay={240}>
				<p className="max-w-prose text-lg opacity-75">
					Voilà ton année à la boquette. Tout est là, à la pinte près.
				</p>
			</Reveal>
		</div>
	);
}

export function TotalSection({ payload }: { payload: RetroPayload }) {
	const { totals } = payload;
	const hasFams = totals.spentFamsCents > 0;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-display">
					<CountUp value={totals.spentCents} format="money" />
				</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="max-w-prose text-lg opacity-75">
					{hasFams ? (
						<>
							C’est ce qui est parti de ton compte perso. Ta fam’ss a couvert{" "}
							<CountUp value={totals.spentFamsCents} format="money" className="font-semibold" /> de plus.
						</>
					) : (
						<>C’est ce qui est parti de ton compte cette année.</>
					)}
				</p>
			</Reveal>
			{totals.refundedCents > 0 && (
				<Reveal delay={260}>
					<p className="retro-label">
						Dont <CountUp value={totals.refundedCents} format="money" /> remboursés
					</p>
				</Reveal>
			)}
		</div>
	);
}

export function VolumeSection({ payload }: { payload: RetroPayload }) {
	const { totals } = payload;
	const cadence = cadenceLabel(totals.orderCount);

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-display">
					<CountUp value={totals.orderCount} />
				</p>
			</Reveal>
			<Reveal delay={150}>
				<p className="retro-headline">
					passages en caisse{cadence ? <>, soit {cadence}</> : null}.
				</p>
			</Reveal>
			<Reveal delay={260}>
				<p className="max-w-prose text-lg opacity-75">
					Répartis sur <strong>{totals.activeDays}</strong> jours différents, pour un total de{" "}
					<strong>{totals.lineCount}</strong> articles.
				</p>
			</Reveal>
		</div>
	);
}
