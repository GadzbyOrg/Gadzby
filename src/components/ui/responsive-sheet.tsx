"use client";

import { IconX } from "@tabler/icons-react";
import { useRef, useSyncExternalStore } from "react";
import { Drawer } from "vaul";

import { cn } from "@/lib/utils";

const DESKTOP_QUERY = "(min-width: 768px)";

function subscribeToDesktop(onChange: () => void) {
	const query = window.matchMedia(DESKTOP_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

const isDesktopNow = () => window.matchMedia(DESKTOP_QUERY).matches;

interface ResponsiveSheetProps {
	isOpen: boolean;
	onClose: () => void;
	title: string;
	subtitle: string;
	children: React.ReactNode;
	/** Action principale, toujours visible sous le contenu défilant. */
	footer?: React.ReactNode;
}

/**
 * Panneau latéral sur ordinateur (comme le détail d'une transaction), feuille
 * en bas d'écran sur mobile (comme le menu de navigation).
 */
export function ResponsiveSheet({
	isOpen,
	onClose,
	title,
	subtitle,
	children,
	footer,
}: ResponsiveSheetProps) {
	const isDesktop = useSyncExternalStore(subscribeToDesktop, isDesktopNow, () => false);
	const openerRef = useRef<Element | null>(null);

	return (
		<Drawer.Root
			// Sans cela, vaul laisse le focus clavier sur la page derrière la feuille.
			autoFocus
			direction={isDesktop ? "right" : "bottom"}
			open={isOpen}
			onOpenChange={(open) => !open && onClose()}
		>
			<Drawer.Portal>
				<Drawer.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
				<Drawer.Content
					// La feuille n'a pas de Drawer.Trigger : on rend nous-mêmes le focus
					// à l'élément qui l'a ouverte.
					onOpenAutoFocus={() => {
						openerRef.current = document.activeElement;
					}}
					onCloseAutoFocus={() => {
						if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
					}}
					className={cn(
						"fixed z-50 flex flex-col border-border bg-surface-950 shadow-2xl outline-none",
						isDesktop
							? "inset-y-0 right-0 h-full w-full max-w-md border-l"
							: "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[20px] border-t",
					)}
				>
					{!isDesktop && (
						<div aria-hidden className="flex shrink-0 justify-center pt-2">
							<div className="h-1.5 w-12 rounded-full bg-border" />
						</div>
					)}
					<div className="flex shrink-0 items-start justify-between gap-4 border-b border-border p-5 max-md:pt-3">
						<div className="min-w-0">
							<Drawer.Title className="break-words text-lg font-semibold leading-snug text-fg">
								{title}
							</Drawer.Title>
							<Drawer.Description className="mt-0.5 text-sm text-fg-muted">
								{subtitle}
							</Drawer.Description>
						</div>
						<Drawer.Close asChild>
							<button
								type="button"
								aria-label="Fermer"
								className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elevated hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
							>
								<IconX size={20} />
							</button>
						</Drawer.Close>
					</div>

					<div
						className={cn(
							"min-h-0 flex-1 overflow-y-auto p-5",
							!footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))]",
						)}
					>
						{children}
					</div>

					{footer && (
						<div className="shrink-0 border-t border-border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
							{footer}
						</div>
					)}
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	);
}
