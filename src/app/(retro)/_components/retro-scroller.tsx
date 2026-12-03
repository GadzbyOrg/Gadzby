import { closingToneAt, toneAt } from "./palette";
import { RetroSection } from "./retro-section";

export interface SectionSpec {
	key: string;
	node: React.ReactNode;
}

export function RetroScroller({ sections }: { sections: SectionSpec[] }) {
	return (
		<main>
			{sections.map((section, index) => (
				<RetroSection
					key={section.key}
					name={section.key}
					tone={index === sections.length - 1 ? closingToneAt(index) : toneAt(index)}
				>
					{section.node}
				</RetroSection>
			))}
		</main>
	);
}
