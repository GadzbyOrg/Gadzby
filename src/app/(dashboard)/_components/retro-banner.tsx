import Image from "next/image";
import Link from "next/link";

import { yearLabel } from "@/features/retro/display";

/**
 * Fenêtre d’affichage : du 1er décembre au 15 janvier. La rétro reste
 * accessible toute l’année depuis l’historique ; cette bannière n’est là que pour
 * la mettre en avant au moment où elle a du sens.
 */
const BANNER_FROM_MONTH = 11; // décembre
const BANNER_UNTIL_MONTH = 0; // janvier
const BANNER_UNTIL_DAY = 15;

const LOGO_SIZE = 503;

export function isRetroSeason(now: Date): boolean {
	const month = now.getMonth();
	if (month === BANNER_FROM_MONTH) return true;
	return month === BANNER_UNTIL_MONTH && now.getDate() <= BANNER_UNTIL_DAY;
}

/** L’année couverte : en janvier, on parle encore de l’année écoulée. */
export function retroYearFor(now: Date): number {
	return now.getMonth() === BANNER_UNTIL_MONTH ? now.getFullYear() - 1 : now.getFullYear();
}

interface RetroBannerProps {
	campusName: string;
	now?: Date;
}

export function RetroBanner({ campusName, now = new Date() }: RetroBannerProps) {
	if (!isRetroSeason(now)) return null;

	const year = retroYearFor(now);

	return (
		<Link
			href={`/retro/${year}`}
			className="relative flex min-h-44 flex-col items-start justify-between gap-6 overflow-hidden rounded-xl bg-[#f08c1a] p-5 text-[#0f172a] transition-colors hover:bg-[#f79a30] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent-500 sm:p-6"
		>
			<Image
				src="/Gadzby_logo.svg"
				alt=""
				width={LOGO_SIZE}
				height={LOGO_SIZE}
				unoptimized
				className="pointer-events-none absolute -right-16 -top-8 size-64 max-w-none"
			/>
			<span className="relative max-w-[13ch] text-3xl font-extrabold leading-none tracking-tight sm:max-w-none sm:text-4xl">
				Ton {yearLabel(year, campusName)}
			</span>
			<span className="relative flex min-h-11 items-center rounded-md bg-[#0f172a] px-5 font-bold text-white">
				Voir mon récap
			</span>
		</Link>
	);
}
