export interface Fact {
	label: string;
	value: string;
}

export function Facts({ facts }: { facts: Fact[] }) {
	return (
		<dl className="retro-facts">
			{facts.map((fact) => (
				<div key={fact.label}>
					<dt>{fact.label}</dt>
					<dd>{fact.value}</dd>
				</div>
			))}
		</dl>
	);
}
