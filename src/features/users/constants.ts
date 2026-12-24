export const TABAGNSS_CODES = ["ME", "CH", "AN", "BO", "AI", "CL", "PA", "LI", "KA"] as const;

export const TABAGNSS_MAP = {
	ME: "Siber'ss",
	CH: "Chalon'ss",
	AN: "Boquette",
	BO: "Bordel'ss",
	AI: "KIN",
	CL: "Clun'ss",
	PA: "P3",
	LI: "Birse",
	KA: "kanak",
} as const;

export const TABAGNSS_OPTIONS = Object.entries(TABAGNSS_MAP).map(([code, label]) => ({
	code,
	label,
}));

/** Ignore la casse, les accents et le type d'apostrophe. */
const normalizeTabagnss = (value: string): string =>
	value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[’‘´`]/g, "'")
		.trim()
		.toLowerCase();

const CITY_CODES: [string, keyof typeof TABAGNSS_MAP][] = [
	["metz", "ME"],
	["chalon", "CH"],
	["angers", "AN"],
	["bordeaux", "BO"],
	["aix", "AI"],
	["cluny", "CL"],
	["paris", "PA"],
	["lille", "LI"],
	["karlsruhe", "KA"],
];

/** Accepte un code (ME), un nom de tabagn'ss (Siber'ss) ou une ville (Metz). */
export const getTabagnssCode = (
	value: string,
): keyof typeof TABAGNSS_MAP | null => {
	const normalized = normalizeTabagnss(value);

	const exact = TABAGNSS_CODES.find(
		(code) =>
			code.toLowerCase() === normalized ||
			normalizeTabagnss(TABAGNSS_MAP[code]) === normalized,
	);
	if (exact) return exact;

	return CITY_CODES.find(([city]) => normalized.includes(city))?.[1] ?? null;
};
