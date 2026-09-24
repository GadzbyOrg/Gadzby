import type { RetroPayload } from "@/features/retro/types";

import { Reveal } from "./reveal";

/**
 * La carte de fin — celle que les gens captureront. Elle porte la couleur
 * dérivée de l’archétype, seul endroit de la rétro où la palette dépend des
 * statistiques de l’utilisateur plutôt que de sa position dans le récit.
 */
export function PersonaSection({ payload }: { payload: RetroPayload }) {
	const { persona } = payload;

	return (
		<div className="space-y-8">
			<Reveal>
				<p className="retro-display" style={{ color: `var(${persona.color})` }}>
					{persona.title}
				</p>
			</Reveal>
			<Reveal delay={200}>
				<p className="max-w-prose text-xl opacity-85">{persona.tagline}</p>
			</Reveal>
		</div>
	);
}
