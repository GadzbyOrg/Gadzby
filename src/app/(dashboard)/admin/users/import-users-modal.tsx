"use client";

import {
	IconAlertTriangle,
	IconCheck,
	IconDownload,
	IconFileSpreadsheet,
	IconLoader2,
	IconUpload,
} from "@tabler/icons-react";
import { useState } from "react";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	importUsersBatchAction,
	previewUsersImportAction,
} from "@/features/users/actions";
import type { ImportSheetRow, ParsedImportRow } from "@/features/users/import-parser";

import { ImportPreviewTable } from "./import-preview-table";

const TEMPLATE_HEADERS = [
	"Nom",
	"Prenom",
	"Email",
	"Phone",
	"Bucque",
	"Promss",
	"Nums",
	"Tabagn'ss",
	"Balance",
];

/** Un mot de passe est haché par compte : des petits lots gardent les requêtes courtes. */
const BATCH_SIZE = 50;

type Step =
	| { name: "select" }
	| { name: "preview"; sheetRows: ImportSheetRow[]; rows: ParsedImportRow[] }
	| { name: "done"; importedCount: number; errors: string[] };

const downloadTemplate = async () => {
	const XLSX = await import("xlsx");
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(
		workbook,
		XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS]),
		"Modele",
	);
	XLSX.writeFile(workbook, "import_users.xlsx");
};

export function ImportUsersModal() {
	const [isOpen, setIsOpen] = useState(false);
	const [step, setStep] = useState<Step>({ name: "select" });
	const [error, setError] = useState<string | null>(null);
	const [pendingLabel, setPendingLabel] = useState<string | null>(null);

	const isPending = pendingLabel !== null;

	const reset = () => {
		setStep({ name: "select" });
		setError(null);
	};

	const handleClose = () => {
		if (isPending) return;
		setIsOpen(false);
		reset();
	};

	const handleFile = async (file: File) => {
		setError(null);
		setPendingLabel("Analyse du fichier...");
		try {
			const { readImportSheet } = await import("@/features/users/import-sheet");
			const sheetRows = readImportSheet(await file.arrayBuffer());
			const result = await previewUsersImportAction(null, { rows: sheetRows });
			if (result.error) {
				setError(result.error);
				return;
			}
			setStep({ name: "preview", sheetRows, rows: result.data.rows });
		} catch (e) {
			console.error("Failed to preview users import:", e);
			setError("Impossible de lire ce fichier. Vérifiez qu'il s'agit d'un fichier Excel.");
		} finally {
			setPendingLabel(null);
		}
	};

	const handleImport = async (sheetRows: ImportSheetRow[], rows: ParsedImportRow[]) => {
		const readyLines = new Set(rows.filter((r) => r.data).map((r) => r.line));
		const readyRows = sheetRows.filter((r) => readyLines.has(r.line));
		let importedCount = 0;
		let errors: string[] = [];

		setPendingLabel(`Import 0/${readyRows.length}...`);
		try {
			for (let start = 0; start < readyRows.length; start += BATCH_SIZE) {
				const batch = readyRows.slice(start, start + BATCH_SIZE);
				const result = await importUsersBatchAction(null, { rows: batch });
				if (result.error) {
					errors = [
						...errors,
						`Lignes ${batch[0].line} à ${batch[batch.length - 1].line} : ${result.error}`,
					];
				} else {
					importedCount += result.data.importedCount;
					errors = [...errors, ...result.data.errors];
				}
				setPendingLabel(`Import ${start + batch.length}/${readyRows.length}...`);
			}
		} catch (e) {
			console.error("Failed to import users:", e);
			errors = [
				...errors,
				"L'import a été interrompu. Relancez-le avec le même fichier : les comptes déjà créés seront signalés.",
			];
		} finally {
			setPendingLabel(null);
		}
		setStep({ name: "done", importedCount, errors });
	};

	const readyCount =
		step.name === "preview" ? step.rows.filter((r) => r.data).length : 0;

	return (
		<>
			<button
				type="button"
				onClick={() => setIsOpen(true)}
				className="px-4 py-2 bg-elevated text-fg rounded-lg transition-colors font-medium border border-border hover:border-accent-500 flex items-center gap-2"
			>
				<IconUpload size={18} />
				Importer
			</button>

			<Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
				<DialogContent className={step.name === "preview" ? "max-w-4xl" : "max-w-lg"}>
					<DialogHeader>
						<DialogTitle>Importer des utilisateurs</DialogTitle>
						<DialogDescription>
							{step.name === "preview"
								? "Rien n'est encore enregistré. Vérifiez les identifiants avant d'importer."
								: "Fichier Excel (.xlsx, .xls), titres de colonnes identiques au modèle."}
						</DialogDescription>
					</DialogHeader>

					{error && (
						<div
							role="alert"
							className="p-3 rounded-xl bg-red-900/20 text-red-100 border border-red-900/50 flex items-start gap-2"
						>
							<IconAlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
							<p className="text-sm">{error}</p>
						</div>
					)}

					{step.name === "select" && (
						<SelectFileStep isPending={isPending} onFile={handleFile} />
					)}

					{step.name === "preview" && (
						<>
							<p className="text-sm text-fg-muted">
								<strong className="text-fg">{readyCount}</strong> à importer,{" "}
								<strong className="text-fg">{step.rows.length - readyCount}</strong>{" "}
								rejetée(s)
							</p>
							<ImportPreviewTable rows={step.rows} />
						</>
					)}

					{step.name === "done" && (
						<ImportResult importedCount={step.importedCount} errors={step.errors} />
					)}

					{pendingLabel && (
						<p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
							<IconLoader2 className="w-4 h-4 animate-spin" />
							{pendingLabel}
						</p>
					)}

					<DialogFooter className="gap-2">
						{step.name === "preview" && (
							<>
								<button
									type="button"
									disabled={isPending}
									onClick={reset}
									className="px-4 py-2 text-sm text-fg-muted hover:text-fg hover:bg-elevated rounded-lg transition-colors disabled:opacity-40"
								>
									Changer de fichier
								</button>
								<button
									type="button"
									disabled={isPending || readyCount === 0}
									onClick={() => handleImport(step.sheetRows, step.rows)}
									className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
								>
									Importer {readyCount} utilisateur(s)
								</button>
							</>
						)}
						{step.name === "done" && (
							<button
								type="button"
								onClick={handleClose}
								className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white rounded-lg text-sm font-semibold transition-colors"
							>
								Fermer
							</button>
						)}
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

function SelectFileStep({
	isPending,
	onFile,
}: {
	isPending: boolean;
	onFile: (file: File) => void;
}) {
	return (
		<>
			<label className="border-2 border-dashed border-border rounded-xl p-8 hover:bg-surface-950 focus-within:border-accent-500 transition-colors cursor-pointer relative flex flex-col items-center gap-3 text-center">
				<input
					type="file"
					accept=".xlsx, .xls"
					aria-label="Fichier Excel"
					disabled={isPending}
					className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
					onChange={(e) => {
						const file = e.target.files?.[0];
						// Permet de choisir à nouveau le même fichier une fois corrigé.
						e.target.value = "";
						if (file) onFile(file);
					}}
				/>
				<IconFileSpreadsheet className="w-8 h-8 text-accent-400" />
				<span className="text-sm font-medium text-fg">
					Cliquez ou glissez-déposez un fichier
				</span>
			</label>
			<div className="bg-surface-950 rounded-lg p-3 text-xs text-fg-muted border border-border space-y-1">
				<button
					type="button"
					onClick={downloadTemplate}
					className="text-accent-400 hover:text-accent-300 hover:underline flex items-center gap-1"
				>
					<IconDownload size={12} />
					Télécharger un modèle
				</button>
				<p className="font-mono">{TEMPLATE_HEADERS.join(", ")}</p>
			</div>
		</>
	);
}

function ImportResult({
	importedCount,
	errors,
}: {
	importedCount: number;
	errors: string[];
}) {
	return (
		<div className="space-y-3">
			<p role="status" className="flex items-center gap-2 text-sm text-fg">
				<IconCheck className="w-4 h-4 text-green-400" />
				{importedCount} utilisateur(s) importé(s)
			</p>
			{errors.length > 0 && (
				<ul
					role="alert"
					className="p-3 rounded-xl bg-red-900/20 text-red-100 border border-red-900/50 text-xs space-y-1 max-h-40 overflow-y-auto"
				>
					{errors.map((message) => (
						<li key={message}>{message}</li>
					))}
				</ul>
			)}
		</div>
	);
}
