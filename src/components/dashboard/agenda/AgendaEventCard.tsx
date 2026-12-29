import { IconChevronRight } from "@tabler/icons-react";
import Image from "next/image";

import {
	type AgendaEvent,
	type DayKey,
	getCoverUrl,
	getRegistrationState,
	getTimeLabel,
	type RegistrationState,
} from "@/features/events/agenda";
import { cn, formatPrice } from "@/lib/utils";

interface AgendaEventCardProps {
	event: AgendaEvent;
	/** Jour de la colonne : l'horaire affiché en dépend. */
	day: DayKey;
	today: DayKey;
	onSelect: () => void;
}

function getActionLabel(event: AgendaEvent, state: RegistrationState): string {
	if (state === "joinable") return "S'inscrire";
	if (state === "joined") return "Inscrit";
	if (state === "joined-started") return "Inscrit · En cours";
	if (state === "full") return "Complet";
	return event.status === "STARTED" ? "En cours" : "Voir le détail";
}

export function AgendaEventCard({ event, day, today, onSelect }: AgendaEventCardProps) {
	const state = getRegistrationState(event, today);
	const timeLabel = getTimeLabel(event, day);

	return (
		<button
			type="button"
			onClick={onSelect}
			aria-haspopup="dialog"
			className={cn(
				"group flex w-full min-w-0 cursor-pointer overflow-hidden rounded-lg border text-left shadow-sm transition hover:shadow-md active:scale-[0.98] motion-reduce:transform-none lg:flex-col",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
				event.isJoined
					? "border-accent-500 bg-accent-500/15 hover:bg-accent-500/25"
					: "border-border bg-elevated hover:border-accent-500",
			)}
		>
			{event.coverImage && (
				<span className="relative my-2 ml-2 block aspect-[4/5] w-16 shrink-0 self-start overflow-hidden rounded lg:m-0 lg:w-full lg:rounded-none">
					{/* Décoratif : le nom de l'événement suit juste après. */}
					<Image
						src={getCoverUrl(event.coverImage)}
						alt=""
						fill
						sizes="(min-width: 1024px) 160px, 64px"
						className="object-cover"
					/>
				</span>
			)}
			<span className="block min-w-0 flex-1 px-3 py-2 lg:px-2">
				{timeLabel && (
					<span className="mb-0.5 block text-xs font-medium tabular-nums text-fg-muted">
						{timeLabel}
					</span>
				)}
				<span className="line-clamp-3 break-words text-sm font-semibold leading-snug text-fg">
					{event.name}
				</span>
				<span className="mt-0.5 block truncate text-xs text-fg-muted">{event.shopName}</span>
				<span
					className={cn(
						"mt-2 flex items-center justify-between gap-1 text-xs font-semibold text-fg",
						state === "joinable" &&
							"rounded-md bg-accent-600 px-2 py-1.5 transition-colors lg:max-xl:-mx-1 lg:max-xl:px-1 group-hover:bg-accent-500",
					)}
				>
					<span className="flex min-w-0 flex-wrap gap-x-1.5">
						<span>{getActionLabel(event, state)}</span>
						{state === "joinable" && event.acompte > 0 && (
							<span className="whitespace-nowrap">{formatPrice(event.acompte)}</span>
						)}
					</span>
					<IconChevronRight
						size={14}
						aria-hidden
						className={cn(
						"shrink-0 transition-transform lg:max-xl:hidden group-hover:translate-x-0.5 motion-reduce:transform-none",
						event.coverImage && "max-[400px]:hidden",
					)}
					/>
				</span>
			</span>
		</button>
	);
}
