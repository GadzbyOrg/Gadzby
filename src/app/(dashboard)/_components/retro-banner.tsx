import { IconArrowRight, IconSparkles } from "@tabler/icons-react";
import Link from "next/link";

/**
 * Fenêtre d’affichage : du 1er décembre au 15 janvier. La rétro reste
 * accessible toute l’année depuis le menu ; cette bannière n’est là que pour
 * la mettre en avant au moment où elle a du sens.
 */
const BANNER_FROM_MONTH = 11; // décembre
const BANNER_UNTIL_MONTH = 0; // janvier
const BANNER_UNTIL_DAY = 15;

export function isRetroSeason(now: Date): boolean {
	const month = now.getMonth();
	if (month === BANNER_FROM_MONTH) return true;
	return month === BANNER_UNTIL_MONTH && now.getDate() <= BANNER_UNTIL_DAY;
}

/** L’année couverte : en janvier, on parle encore de l’année écoulée. */
export function retroYearFor(now: Date): number {
	return now.getMonth() === BANNER_UNTIL_MONTH ? now.getFullYear() - 1 : now.getFullYear();
}

export function RetroBanner({ now = new Date() }: { now?: Date }) {
	if (!isRetroSeason(now)) return null;

	const year = retroYearFor(now);

	return (
		<Link
			href={`/retro/${year}`}
			className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-accent-500/40 bg-surface-900 px-5 py-5 transition-colors hover:border-accent-500"
		>
			<span
				aria-hidden
				className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-accent-500/10 blur-3xl"
			/>
			<span className="flex items-center gap-4">
				<IconSparkles size={28} className="shrink-0 text-accent-500" />
				<span>
					<span
						className="block text-xl text-fg"
						style={{ fontFamily: "'Playfair Display', serif", fontStyle: "italic" }}
					>
						Ta rétro {year} est prête
					</span>
					<span className="block text-sm text-fg-muted">
						Ton année à la boquette, à la pinte près.
					</span>
				</span>
			</span>
			<IconArrowRight
				size={22}
				className="shrink-0 text-accent-500 transition-transform duration-200 ease-out group-hover:translate-x-1"
			/>
		</Link>
	);
}
