import Link from "next/link";

interface RecapYearsProps {
	/** De la plus récente à la plus ancienne. */
	years: number[];
	now?: Date;
}

export function RecapYears({ years, now = new Date() }: RecapYearsProps) {
	if (years.length === 0) return null;

	const currentYear = now.getFullYear();

	return (
		<section aria-labelledby="recap-years" className="pb-4">
			<h3 id="recap-years" className="text-lg font-bold text-fg">
				Mes récaps
			</h3>
			<ul className="mt-3 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
				{years.map((year) => (
					<li key={year}>
						<Link
							href={`/retro/${year}`}
							className="flex min-h-20 flex-col justify-center rounded-lg bg-[#f08c1a] px-4 py-3 text-[#0f172a] transition-colors hover:bg-[#f79a30] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent-500 sm:min-w-40"
						>
							<span className="text-3xl font-extrabold leading-none">{year}</span>
							{year === currentYear && <span className="mt-1 text-sm font-medium">Année en cours</span>}
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}
