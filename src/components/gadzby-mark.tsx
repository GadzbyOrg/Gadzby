import { cn } from "@/lib/utils";

/** Logo Gadzby d'une seule couleur, celle du texte : il suit donc le thème. */
export function GadzbyMark({ className }: { className?: string }) {
	return <span aria-hidden className={cn("gadzby-mark", className)} />;
}
