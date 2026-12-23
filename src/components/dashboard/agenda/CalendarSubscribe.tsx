"use client";

import { IconCalendarPlus, IconCopy, IconLoader2 } from "@tabler/icons-react";
import { useState, useTransition } from "react";

import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/components/ui/use-toast";
import { getCalendarFeed, resetCalendarFeed } from "@/features/events/actions/calendar-feed";
import { cn } from "@/lib/utils";

import { SHEET_BUTTON_CLASS } from "./sheet-button";

export function CalendarSubscribe({ className }: { className?: string }) {
	const { toast } = useToast();
	const [isOpen, setIsOpen] = useState(false);
	const [url, setUrl] = useState<string | null>(null);
	const [isPending, startTransition] = useTransition();

	const showError = (description: string) =>
		toast({ title: "Erreur", description, variant: "destructive" });

	const loadFeed = (action: typeof getCalendarFeed, successMessage?: string) => {
		startTransition(async () => {
			try {
				const result = await action();
				if (result.error) {
					showError(result.error);
					return;
				}
				setUrl(`${window.location.origin}${result.data.path}`);
				if (successMessage) {
					toast({ title: "Succès", description: successMessage, variant: "default" });
				}
			} catch (error) {
				console.error("Calendar feed failed:", error);
				showError("Impossible de récupérer le lien, réessayez.");
			}
		});
	};

	const handleOpen = () => {
		setIsOpen(true);
		if (!url) loadFeed(getCalendarFeed);
	};

	const handleCopy = async (link: string) => {
		try {
			await navigator.clipboard.writeText(link);
			toast({ title: "Succès", description: "Lien copié", variant: "default" });
		} catch (error) {
			console.error("Clipboard write failed:", error);
			showError("Copie impossible, sélectionnez le lien pour le copier.");
		}
	};

	const handleReset = () => {
		if (!confirm("L'ancien lien cessera de fonctionner sur tous vos appareils. Continuer ?")) return;
		loadFeed(resetCalendarFeed, "Nouveau lien créé");
	};

	return (
		<>
			<button type="button" onClick={handleOpen} className={cn(className, "gap-1.5 px-3")}>
				<IconCalendarPlus size={18} />
				S&apos;abonner
			</button>
			<ResponsiveSheet
				isOpen={isOpen}
				onClose={() => setIsOpen(false)}
				title="S'abonner à l'agenda"
				subtitle="Retrouvez les événements dans l'agenda de votre téléphone ou ordinateur."
			>
				{url ? (
					<div className="space-y-5">
						<a
							href={url.replace(/^https?:/, "webcal:")}
							className={`${SHEET_BUTTON_CLASS} bg-accent-600 text-fg hover:bg-accent-500`}
						>
							Ouvrir dans mon agenda
						</a>
						<div className="space-y-2">
							<label htmlFor="calendar-feed-url" className="text-sm font-medium text-fg">
								Ou copiez le lien
							</label>
							<div className="flex gap-2">
								<Input
									id="calendar-feed-url"
									readOnly
									value={url}
									onFocus={(e) => e.currentTarget.select()}
									className="h-11 min-w-0 flex-1"
								/>
								<button
									type="button"
									aria-label="Copier le lien"
									onClick={() => handleCopy(url)}
									className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-fg-muted transition-colors hover:bg-elevated hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
								>
									<IconCopy size={18} />
								</button>
							</div>
							<p className="text-sm text-fg-muted">
								Google Agenda : sur ordinateur, « Autres agendas », puis « À partir de
								l&apos;URL ». Les changements peuvent mettre plusieurs heures à apparaître.
							</p>
						</div>
						<div className="border-t border-border pt-4">
							<p className="text-sm text-fg-muted">
								Ce lien est personnel. Si vous l&apos;avez partagé par erreur, remplacez-le.
							</p>
							<button
								type="button"
								disabled={isPending}
								onClick={handleReset}
								className="mt-1 flex min-h-11 items-center gap-2 rounded text-sm font-medium text-red-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 disabled:opacity-60"
							>
								{isPending && <IconLoader2 size={16} className="animate-spin" />}
								Réinitialiser le lien
							</button>
						</div>
					</div>
				) : isPending ? (
					<p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
						<IconLoader2 size={18} className="animate-spin" /> Création du lien…
					</p>
				) : (
					<button
						type="button"
						onClick={() => loadFeed(getCalendarFeed)}
						className={`${SHEET_BUTTON_CLASS} border border-border text-fg hover:bg-elevated`}
					>
						Réessayer
					</button>
				)}
			</ResponsiveSheet>
		</>
	);
}
