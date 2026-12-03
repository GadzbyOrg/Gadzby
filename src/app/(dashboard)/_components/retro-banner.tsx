import Link from "next/link";

import { ChristmasTree } from "@/components/christmas-decor";
import { GadzbyMark } from "@/components/gadzby-mark";
import { yearLabel } from "@/features/retro/display";

const DECEMBER = 11;

/**
 * La bannière s'affiche en décembre et disparaît le 1er janvier. Le récap reste
 * accessible toute l'année depuis l'historique.
 */
export function isRetroSeason(now: Date): boolean {
	return now.getMonth() === DECEMBER;
}

interface RetroBannerProps {
	campusName: string;
	now?: Date;
}

export function RetroBanner({ campusName, now = new Date() }: RetroBannerProps) {
	if (!isRetroSeason(now)) return null;

	const year = now.getFullYear();

	return (
		<Link
			href={`/retro/${year}`}
			className="relative flex min-h-44 flex-col items-start justify-between gap-6 overflow-hidden rounded-xl bg-(--recap-accent) p-5 text-(--recap-accent-ink) transition-[filter] hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent-500 sm:p-6"
		>
			<GadzbyMark className="pointer-events-none absolute -right-16 -top-8 size-64 opacity-15" />
			<ChristmasTree className="christmas-tree-banner" />
			<span className="relative max-w-[13ch] text-3xl font-extrabold leading-none tracking-tight sm:max-w-none sm:text-4xl">
				Ton {yearLabel(year, campusName)}
			</span>
			<span className="relative flex min-h-11 items-center rounded-md bg-(--recap-accent-ink) px-5 font-bold text-(--recap-accent)">
				Voir mon récap
			</span>
		</Link>
	);
}
