"use client";

import { cn } from "@/lib/utils";

import { isChristmasSeason, setChristmasTheme } from "./theme-state";
import { CHRISTMAS_THEME } from "./themes";
import { useActiveTheme } from "./use-active-theme";

/** Visible uniquement pendant la période de Noël. */
export function ChristmasToggle() {
	const activeTheme = useActiveTheme();
	if (activeTheme === null || !isChristmasSeason(new Date())) return null;

	const isEnabled = activeTheme === CHRISTMAS_THEME.key;

	return (
		<div className="mb-6 flex items-center justify-between gap-4">
			<div>
				<p id="christmas-toggle" className="font-medium text-fg">
					Thème de Noël
				</p>
				<p className="text-sm text-fg-muted">
					Revient chaque année du 1er au 24 décembre
				</p>
			</div>
			<button
				type="button"
				role="switch"
				aria-checked={isEnabled}
				aria-labelledby="christmas-toggle"
				onClick={() => setChristmasTheme(!isEnabled)}
				className={cn(
					"relative h-7 w-12 shrink-0 cursor-pointer rounded-full border border-border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500",
					isEnabled ? "bg-accent-600" : "bg-elevated",
				)}
			>
				<span
					className={cn(
						"absolute left-1 top-1 size-[18px] rounded-full bg-white shadow transition-transform",
						isEnabled && "translate-x-5",
					)}
				/>
			</button>
		</div>
	);
}
