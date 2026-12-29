import { getTabagnssCode, TABAGNSS_OPTIONS } from "./constants";
import { type ImportUserRow, importUserRowSchema, type Tbk } from "./schemas";

/** Ligne brute du fichier : `line` est le numéro affiché par Excel. */
export interface ImportSheetRow {
	line: number;
	values: Record<string, unknown>;
}

export type ImportUserData = Omit<ImportUserRow, "tabagnss"> & { tabagnss: Tbk };

export interface ImportReadyRow {
	line: number;
	username: string;
	data: ImportUserData;
}

/** `data` est null dès que la ligne contient une erreur : elle ne sera pas importée. */
export interface ParsedImportRow {
	line: number;
	username: string;
	data: ImportUserData | null;
	errors: string[];
	warnings: string[];
}

export type ParsedImport = { error: string } | { rows: ParsedImportRow[] };

/** En-têtes acceptés pour chaque colonne ; le premier est celui du modèle. */
const COLUMNS = {
	nom: ["Nom", "nom"],
	prenom: ["Prenom", "Prénom", "prenom"],
	email: ["Email", "email"],
	phone: ["Phone", "phone", "téléphone"],
	bucque: ["Bucque", "bucque"],
	promss: ["Promss", "promss"],
	nums: ["Nums", "nums"],
	tabagnss: ["Tabagn'ss", "Tabagnss", "tabagnss"],
	username: ["Username", "username"],
	balance: ["Balance", "balance"],
} as const;

type Column = keyof typeof COLUMNS;

const REQUIRED_COLUMNS: Column[] = [
	"nom",
	"prenom",
	"email",
	"promss",
	"nums",
	"tabagnss",
];

const STANDARD_NUMS = /^\d+(-\d+)*$/;
const PHONE_WITHOUT_LEADING_ZERO = /^[1-9]\d{8}$/;
/** Au-delà, un nums numérique est presque sûrement une date convertie par Excel (8-12 → 46364). */
const MAX_PLAUSIBLE_NUMS = 1000;

const ACCEPTED_TABAGNSS = TABAGNSS_OPTIONS.map(
	({ code, label }) => `${code} (${label})`,
).join(", ");

const toText = (value: unknown): string => String(value ?? "").trim();

const readCell = (values: Record<string, unknown>, column: Column): unknown => {
	const header = COLUMNS[column].find((name) => Object.hasOwn(values, name));
	return header === undefined ? undefined : values[header];
};

const normalizeNums = (value: unknown): string =>
	toText(value).replace(/(?<=\d)\s*-\s*(?=\d)/g, "-");

const normalizePhone = (value: unknown): string => {
	const phone = toText(value);
	return PHONE_WITHOUT_LEADING_ZERO.test(phone) ? `0${phone}` : phone;
};

const buildUsername = (row: {
	username: string;
	nums: string;
	promss: string;
	prenom: string;
	nom: string;
}): string =>
	(
		row.username ||
		(row.nums ? `${row.nums}${row.promss}` : `${row.prenom}${row.nom}`)
	).toLowerCase();

const getNumsWarnings = (nums: string, username: string): string[] => {
	if (!nums) return [`Nums vide : l'identifiant sera ${username}`];
	if (Number(nums) >= MAX_PLAUSIBLE_NUMS)
		return [`Nums ${nums} : Excel l'a peut-être converti en date`];
	if (!STANDARD_NUMS.test(nums))
		return [`Nums inhabituel : ${nums} est conservé tel quel`];
	return [];
};

function findMissingColumns(rows: ImportSheetRow[]): string | null {
	const missing = REQUIRED_COLUMNS.filter(
		(column) =>
			!rows.some(({ values }) =>
				COLUMNS[column].some((name) => Object.hasOwn(values, name)),
			),
	);
	if (missing.length === 0) return null;

	const found = [...new Set(rows.flatMap(({ values }) => Object.keys(values)))];
	return (
		`Colonne(s) manquante(s) : ${missing.map((c) => COLUMNS[c][0]).join(", ")}. ` +
		`Colonnes trouvées : ${found.join(", ")}. ` +
		"Utilisez les titres exacts du modèle, sur la première ligne."
	);
}

function parseRow({ line, values }: ImportSheetRow): ParsedImportRow {
	const text = (column: Column) => toText(readCell(values, column));

	const nums = normalizeNums(readCell(values, "nums"));
	const names = { nom: text("nom"), prenom: text("prenom"), promss: text("promss") };
	const username = buildUsername({ ...names, nums, username: text("username") });

	const result = importUserRowSchema.safeParse({
		...names,
		nums,
		username,
		email: text("email"),
		phone: normalizePhone(readCell(values, "phone")),
		bucque: text("bucque"),
		tabagnss: text("tabagnss"),
		balance: Number(text("balance").replace(",", ".")),
	});
	const tabagnss = getTabagnssCode(text("tabagnss"));

	const errors = [
		...(result.success ? [] : result.error.issues.map((issue) => issue.message)),
		...(tabagnss
			? []
			: [
					`Tabagn'ss ${text("tabagnss") ? `inconnu : ${text("tabagnss")}` : "vide"}. Valeurs acceptées : ${ACCEPTED_TABAGNSS}`,
				]),
	];
	const warnings = [
		...getNumsWarnings(nums, username),
		...(text("email") ? [] : ["Email vide : une adresse locale sera créée"]),
	];

	return {
		line,
		username,
		data: result.success && tabagnss ? { ...result.data, tabagnss } : null,
		errors,
		warnings,
	};
}

/** Refuse les lignes qui reprennent l'identifiant, l'email ou le téléphone d'une ligne précédente. */
function rejectDuplicates(rows: ParsedImportRow[]): ParsedImportRow[] {
	const firstLines = new Map<string, number>();

	return rows.map((row) => {
		if (!row.data) return row;

		const keys = [
			["Identifiant", row.username],
			["Email", row.data.email],
			["Téléphone", row.data.phone],
		].filter(([, value]) => value);

		const errors = keys.flatMap(([label, value]) => {
			const firstLine = firstLines.get(`${label}:${value}`);
			return firstLine === undefined
				? []
				: [`${label} ${value} déjà utilisé ligne ${firstLine}`];
		});
		if (errors.length > 0) return { ...row, data: null, errors };

		keys.forEach(([label, value]) =>
			firstLines.set(`${label}:${value}`, row.line),
		);
		return row;
	});
}

export function parseUserImport(rows: ImportSheetRow[]): ParsedImport {
	if (rows.length === 0) return { error: "Le fichier est vide" };

	const missingColumns = findMissingColumns(rows);
	if (missingColumns) return { error: missingColumns };

	return { rows: rejectDuplicates(rows.map(parseRow)) };
}

export const isReadyRow = (
	row: ParsedImportRow,
): row is ParsedImportRow & ImportReadyRow => row.data !== null;
