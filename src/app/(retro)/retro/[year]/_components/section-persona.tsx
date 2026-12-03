import type { RetroPersona } from "@/features/retro/types";

export function PersonaHeading({ persona }: { persona: RetroPersona }) {
	return (
		<>
			<h2 className="retro-title">{persona.title}</h2>
			<p className="retro-note">{persona.tagline}</p>
		</>
	);
}
