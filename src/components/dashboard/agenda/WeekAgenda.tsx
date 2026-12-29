"use client";

import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import {
	addDays,
	type AgendaEvent,
	type DayKey,
	formatDay,
	getEventsForDay,
	getWeekDays,
	resolveWeekStart,
} from "@/features/events/agenda";
import { cn } from "@/lib/utils";

import { AgendaEventCard } from "./AgendaEventCard";
import { AgendaEventSheet } from "./AgendaEventSheet";
import { CalendarSubscribe } from "./CalendarSubscribe";

interface WeekAgendaProps {
	events: AgendaEvent[];
	weekStart: DayKey;
	today: DayKey;
}

const NAV_LINK_CLASS =
	"flex h-11 items-center justify-center rounded-lg border border-border text-sm text-fg-muted transition-colors hover:border-accent-500/60 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500";

const weekHref = (weekStart: DayKey) => `/?semaine=${weekStart}`;

export function WeekAgenda({ events, weekStart, today }: WeekAgendaProps) {
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const closeSheet = useCallback(() => setSelectedId(null), []);

	const days = getWeekDays(weekStart);
	const isCurrentWeek = resolveWeekStart(today, today) === weekStart;
	const selectedEvent = events.find((event) => event.id === selectedId) ?? null;

	return (
		<section
			aria-labelledby="agenda-heading"
			className="overflow-hidden rounded-2xl border border-border bg-surface-900"
		>
			<header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
				<div>
					<h3 id="agenda-heading" className="text-lg font-semibold text-fg">
						Manips
					</h3>
					<p className="text-sm text-fg-muted">
						{formatDay(days[0], { day: "numeric", month: "long" })} au{" "}
						{formatDay(days[6], { day: "numeric", month: "long", year: "numeric" })}
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<CalendarSubscribe className={NAV_LINK_CLASS} />
					<nav aria-label="Changer de semaine" className="flex items-center gap-2">
						{!isCurrentWeek && (
							<Link href="/" scroll={false} className={cn(NAV_LINK_CLASS, "px-3")}>
								Cette semaine
							</Link>
						)}
						<Link
							href={weekHref(addDays(weekStart, -7))}
							scroll={false}
							aria-label="Semaine précédente"
							className={cn(NAV_LINK_CLASS, "w-11")}
						>
							<IconChevronLeft size={18} />
						</Link>
						<Link
							href={weekHref(addDays(weekStart, 7))}
							scroll={false}
							aria-label="Semaine suivante"
							className={cn(NAV_LINK_CLASS, "w-11")}
						>
							<IconChevronRight size={18} />
						</Link>
					</nav>
				</div>
			</header>

			<ol className="grid grid-cols-1 divide-y divide-border border-t border-border lg:grid-cols-7 lg:divide-x lg:divide-y-0">
				{days.map((day) => (
					<AgendaDay
						key={day}
						day={day}
						today={today}
						events={getEventsForDay(events, day)}
						onSelect={setSelectedId}
					/>
				))}
			</ol>

			{events.length === 0 && (
				<p className="border-t border-border p-4 text-center text-sm text-fg-muted">
					{isCurrentWeek
						? "Aucun événement prévu cette semaine."
						: "Aucun événement prévu cette semaine-là."}
				</p>
			)}

			<AgendaEventSheet event={selectedEvent} today={today} onClose={closeSheet} />
		</section>
	);
}

interface AgendaDayProps {
	day: DayKey;
	today: DayKey;
	events: AgendaEvent[];
	onSelect: (eventId: string) => void;
}

function AgendaDay({ day, today, events, onSelect }: AgendaDayProps) {
	const isToday = day === today;
	const isEmpty = events.length === 0;

	return (
		<li
			aria-current={isToday ? "date" : undefined}
			className={cn(
				"flex min-w-0 gap-3 px-4 lg:min-h-44 lg:flex-col lg:gap-2 lg:px-2 lg:py-3",
				isEmpty ? "py-1.5" : "py-3",
				isToday && "bg-accent-500/10",
			)}
		>
			<div
				className={cn(
					"flex w-16 shrink-0 items-baseline gap-1.5 text-sm lg:w-auto lg:px-1",
					isToday ? "font-bold text-fg" : "text-fg-muted",
				)}
			>
				<span className="capitalize">{formatDay(day, { weekday: "short" })}</span>
				<span className={cn("tabular-nums", isToday && "text-lg leading-none")}>
					{formatDay(day, { day: "numeric" })}
				</span>
			</div>
			{!isEmpty && (
				<ul className="min-w-0 flex-1 space-y-2">
					{events.map((event) => (
						<li key={event.id}>
							<AgendaEventCard
								event={event}
								day={day}
								today={today}
								onSelect={() => onSelect(event.id)}
							/>
						</li>
					))}
				</ul>
			)}
		</li>
	);
}
