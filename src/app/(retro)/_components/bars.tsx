interface BarRow {
	key: string;
	name: string;
	value: number;
	label: string;
}

/** Classement en barres ; la première ligne, la plus haute, donne l'échelle. */
export function Bars({ rows }: { rows: BarRow[] }) {
	const max = rows[0]?.value ?? 1;

	return (
		<ol className="retro-bars">
			{rows.map(({ key, label, name, value }) => (
				<li key={key}>
					<p>
						<span>{name}</span>
						<span className="shrink-0">{label}</span>
					</p>
					<span className="retro-bar" style={{ width: `${(value / max) * 100}%` }} />
				</li>
			))}
		</ol>
	);
}
