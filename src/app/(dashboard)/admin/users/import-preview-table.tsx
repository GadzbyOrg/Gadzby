import type { ParsedImportRow } from "@/features/users/import-parser";
import { cn } from "@/lib/utils";

const getSeverity = (row: ParsedImportRow): number => {
	if (row.errors.length > 0) return 0;
	return row.warnings.length > 0 ? 1 : 2;
};

const SEVERITIES = [
	{ label: "Rejetée", className: "bg-red-500/10 text-red-400" },
	{ label: "À vérifier", className: "bg-yellow-500/10 text-yellow-400" },
	{ label: "OK", className: "bg-green-500/10 text-green-400" },
];

const HEADERS = ["Ligne", "État", "Identifiant", "Nums", "Prom'ss", "Tabagn'ss", "Remarques"];

/** Aperçu des comptes à créer, lignes à problème en premier. */
export function ImportPreviewTable({ rows }: { rows: ParsedImportRow[] }) {
	const sortedRows = [...rows].sort(
		(a, b) => getSeverity(a) - getSeverity(b) || a.line - b.line,
	);

	return (
		<div
			className="max-h-[45vh] overflow-auto rounded-xl border border-border"
			tabIndex={0}
			role="region"
			aria-label="Aperçu des lignes du fichier"
		>
			<table className="w-full text-left text-xs">
				<thead className="sticky top-0 bg-surface-950 text-fg-subtle">
					<tr>
						{HEADERS.map((header) => (
							<th key={header} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
								{header}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{sortedRows.map((row) => {
						const severity = SEVERITIES[getSeverity(row)];
						return (
							<tr key={row.line}>
								<td className="px-3 py-2 text-fg-subtle tabular-nums">{row.line}</td>
								<td className="px-3 py-2">
									<span className={cn("rounded-md px-2 py-0.5 font-medium whitespace-nowrap", severity.className)}>
										{severity.label}
									</span>
								</td>
								<td className="px-3 py-2 font-mono text-fg whitespace-nowrap">{row.username}</td>
								<td className="px-3 py-2 font-mono text-fg-muted whitespace-nowrap">{row.data?.nums || "—"}</td>
								<td className="px-3 py-2 text-fg-muted">{row.data?.promss ?? "—"}</td>
								<td className="px-3 py-2 text-fg-muted">{row.data?.tabagnss ?? "—"}</td>
								<td className="px-3 py-2 text-fg-muted min-w-56">
									{[...row.errors, ...row.warnings].join(" · ")}
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}
