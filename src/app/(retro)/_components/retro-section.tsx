import type { RetroTone } from "./palette";

interface RetroSectionProps {
	name: string;
	tone: RetroTone;
	children: React.ReactNode;
}

/** Une page de la rétro : un fond plein bord, une colonne de lecture. */
export function RetroSection({ name, tone, children }: RetroSectionProps) {
	return (
		<section className="retro-section" data-section={name} data-tone={tone}>
			<div className="retro-column">{children}</div>
		</section>
	);
}
