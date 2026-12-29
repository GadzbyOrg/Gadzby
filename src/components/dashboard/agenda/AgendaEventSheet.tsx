"use client";

import { IconCalendar, IconLoader2, IconTicket, IconWallet } from "@tabler/icons-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/components/ui/use-toast";
import { joinEvent, leaveEvent } from "@/features/events/actions";
import {
	type AgendaEvent,
	type DayKey,
	formatSchedule,
	getCoverUrl,
	getRegistrationState,
} from "@/features/events/agenda";
import { formatPrice } from "@/lib/utils";

import { SHEET_BUTTON_CLASS } from "./sheet-button";

interface AgendaEventSheetProps {
	/** null ferme la feuille. */
	event: AgendaEvent | null;
	today: DayKey;
	onClose: () => void;
}

export function AgendaEventSheet({ event, today, onClose }: AgendaEventSheetProps) {
	// Garde le contenu affiché pendant l'animation de fermeture.
	const [lastEvent, setLastEvent] = useState(event);
	if (event && event !== lastEvent) setLastEvent(event);
	if (!lastEvent) return null;

	return (
		<ResponsiveSheet
			isOpen={event !== null}
			onClose={onClose}
			title={lastEvent.name}
			subtitle={lastEvent.shopName}
			footer={<RegistrationAction event={lastEvent} today={today} onDone={onClose} />}
		>
			<EventDetails event={lastEvent} />
		</ResponsiveSheet>
	);
}

function getPlacesLabel({ participantsCount, maxParticipants }: AgendaEvent): string {
	if (maxParticipants) return `${participantsCount} / ${maxParticipants} places prises`;
	return `${participantsCount} inscrit${participantsCount > 1 ? "s" : ""}`;
}

function EventDetails({ event }: { event: AgendaEvent }) {
	return (
		<>
			<ul className="space-y-3 text-sm text-fg">
				<li className="flex items-start gap-3">
					<IconCalendar size={20} className="shrink-0 text-fg-subtle" />
					<span className="first-letter:uppercase">{formatSchedule(event)}</span>
				</li>
				{event.type === "SHARED_COST" && (
					<li className="flex items-start gap-3">
						<IconTicket size={20} className="shrink-0 text-fg-subtle" />
						{getPlacesLabel(event)}
					</li>
				)}
				{event.acompte > 0 && (
					<li className="flex items-start gap-3">
						<IconWallet size={20} className="shrink-0 text-fg-subtle" />
						Acompte de {formatPrice(event.acompte)}
					</li>
				)}
			</ul>
			{event.coverImage && (
				<a
					href={getCoverUrl(event.coverImage)}
					target="_blank"
					rel="noopener"
					aria-label="Voir le visuel en grand"
					className="relative mt-5 block h-[45dvh] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 md:h-[60dvh]"
				>
					{/* Affiche entière : son texte va souvent jusqu'aux bords. */}
					<Image
						src={getCoverUrl(event.coverImage)}
						alt=""
						fill
						sizes="(min-width: 768px) 410px, 100vw"
						className="object-contain"
					/>
				</a>
			)}
			{event.description && (
				<p className="mt-5 whitespace-pre-line break-words rounded-xl border border-border bg-surface-900 p-3 text-sm text-fg">
					{event.description}
				</p>
			)}
		</>
	);
}

function getInfoMessage(event: AgendaEvent, today: DayKey): string {
	if (event.endDay < today) return "Cet événement est passé.";
	if (event.status === "STARTED") return "Événement en cours, les inscriptions sont closes.";
	if (event.type === "COMMERCIAL") return "Pas d'inscription nécessaire.";
	return "Les inscriptions sont gérées par la boquette.";
}

interface RegistrationActionProps {
	event: AgendaEvent;
	today: DayKey;
	onDone: () => void;
}

function RegistrationAction({ event, today, onDone }: RegistrationActionProps) {
	const router = useRouter();
	const { toast } = useToast();
	const [isPending, startTransition] = useTransition();
	const state = getRegistrationState(event, today);

	const submit = (action: typeof joinEvent | typeof leaveEvent, successMessage: string) => {
		startTransition(async () => {
			try {
				const result = await action({ eventId: event.id });
				if (result?.error) {
					toast({ title: "Erreur", description: result.error, variant: "destructive" });
					return;
				}
				toast({ title: "Succès", description: successMessage, variant: "default" });
				router.refresh();
				onDone();
			} catch (error) {
				console.error("Agenda registration failed:", error);
				toast({
					title: "Erreur",
					description: "Une erreur est survenue, réessayez.",
					variant: "destructive",
				});
			}
		});
	};

	const handleLeave = () => {
		if (!confirm(`Se désinscrire de « ${event.name} » ?`)) return;
		submit(leaveEvent, "Désinscription effectuée");
	};

	if (state === "joinable") {
		return (
			<div className="space-y-3">
				{event.acompte > 0 && (
					<p className="text-sm text-fg-muted">
						{formatPrice(event.acompte)} seront débités immédiatement de votre solde.
					</p>
				)}
				<button
					type="button"
					disabled={isPending}
					onClick={() => submit(joinEvent, "Inscription confirmée")}
					className={`${SHEET_BUTTON_CLASS} bg-accent-600 text-fg hover:bg-accent-500`}
				>
					{isPending && <IconLoader2 size={18} className="animate-spin" />}
					{event.acompte > 0
						? `S'inscrire et payer ${formatPrice(event.acompte)}`
						: "S'inscrire"}
				</button>
			</div>
		);
	}

	if (state === "joined") {
		return (
			<button
				type="button"
				disabled={isPending}
				onClick={handleLeave}
				className={`${SHEET_BUTTON_CLASS} border border-red-500/40 text-red-500 hover:bg-red-500/10`}
			>
				{isPending && <IconLoader2 size={18} className="animate-spin" />}
				Se désinscrire
			</button>
		);
	}

	if (state === "full") {
		return (
			<button type="button" disabled className={`${SHEET_BUTTON_CLASS} bg-elevated text-fg-muted`}>
				Complet
			</button>
		);
	}

	return (
		<p className="text-sm text-fg-muted">
			{state === "joined-started"
				? "Vous êtes inscrit. Événement en cours, impossible de se désinscrire."
				: getInfoMessage(event, today)}
		</p>
	);
}
