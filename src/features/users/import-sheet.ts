import * as XLSX from "xlsx";

import type { ImportSheetRow } from "./import-parser";

/** Lit la première feuille, en conservant les colonnes vides et les numéros de ligne d'Excel. */
export function readImportSheet(file: ArrayBuffer): ImportSheetRow[] {
	const workbook = XLSX.read(file);
	const sheet = workbook.Sheets[workbook.SheetNames[0]];
	// defval : sans lui, une colonne entièrement vide passerait pour manquante.
	const rows = XLSX.utils.sheet_to_json<
		Record<string, unknown> & { __rowNum__: number }
	>(sheet, { defval: "" });

	return rows.map((row) => ({ line: row.__rowNum__ + 1, values: { ...row } }));
}
