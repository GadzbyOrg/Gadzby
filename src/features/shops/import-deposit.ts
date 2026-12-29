import { MAX_LOAN_DAYS } from "./schemas";

export interface DepositFields {
	depositAmount: number | null;
	loanDurationDays: number | null;
}

/** En-têtes acceptés, une fois passés par `sanitizeKey`. */
export const DEPOSIT_KEYS: readonly string[] = ["caution", "montantcaution", "deposit"];
export const LOAN_DURATION_KEYS: readonly string[] = [
	"dureedempruntjours",
	"dureedemprunt",
	"dureeemprunt",
	"joursdemprunt",
	"loandurationdays",
];

const isBlank = (cell: unknown) =>
	cell === undefined || cell === null || String(cell).trim() === "";

/** Accepte « 20 », « 20,50 » et « 20 € ». NaN si la cellule n'est pas un nombre. */
const parseCell = (cell: unknown) =>
	typeof cell === "number" ? cell : Number(String(cell).replace(/[\s€]/g, "").replace(",", ".") || NaN);

/**
 * Caution d'une ligne d'import. Une cellule vide garde la valeur actuelle du
 * produit, 0 la retire.
 */
export function parseDepositCells(
	cells: { deposit: unknown; duration: unknown },
	current: DepositFields & { unit: string } = { depositAmount: null, loanDurationDays: null, unit: "unit" },
): DepositFields | { error: string } {
	const depositAmount = isBlank(cells.deposit)
		? current.depositAmount
		: Math.round(parseCell(cells.deposit) * 100) || (parseCell(cells.deposit) === 0 ? null : NaN);
	if (depositAmount !== null && !(depositAmount > 0)) return { error: "caution invalide" };

	const loanDurationDays = isBlank(cells.duration)
		? current.loanDurationDays
		: parseCell(cells.duration) || (parseCell(cells.duration) === 0 ? null : NaN);
	if (
		loanDurationDays !== null &&
		!(Number.isInteger(loanDurationDays) && loanDurationDays > 0 && loanDurationDays <= MAX_LOAN_DAYS)
	) {
		return { error: "durée d'emprunt invalide" };
	}

	if (depositAmount === null) return { depositAmount: null, loanDurationDays: null };
	if (current.unit !== "unit") {
		return { error: "une caution n'est possible que pour un produit vendu à l'unité" };
	}
	return { depositAmount, loanDurationDays };
}
