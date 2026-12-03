import type {
	RetroCalendar,
	RetroEvents,
	RetroPersona,
	RetroPersonaKey,
	RetroShop,
	RetroSocial,
	RetroStaff,
	RetroTime,
	RetroTotals,
} from "./types";

export interface PersonaInput {
	totals: RetroTotals;
	time: RetroTime;
	calendar: RetroCalendar;
	events: RetroEvents;
	social: RetroSocial;
	shops: RetroShop[];
	staff: RetroStaff | null;
	rank: { percentile: number } | null;
}

/** Seuils nommés : ils sont produits, pas techniques, et se discutent. */
export const PERSONA_THRESHOLDS = {
	staffSales: 50,
	nightFromHour: 22,
	nightUntilHour: 4,
	streakDays: 10,
	events: 5,
	generousRatio: 2,
	generousFloorCents: 2000,
	topPercentile: 90,
	shopsVisited: 4,
} as const;

interface PersonaDefinition {
	key: RetroPersonaKey;
	title: string;
	tagline: string;
	matches: (input: PersonaInput) => boolean;
}

/**
 * Archétypes évalués dans l'ordre : le premier qui correspond gagne.
 *
 * L'ordre n'est pas neutre — il va du plus distinctif au plus commun, pour
 * qu'un barman régulier soit reconnu comme « Pilier » plutôt que comme
 * « Régulier », qui décrirait la moitié de l'école.
 */
const PERSONAS: readonly PersonaDefinition[] = [
	{
		key: "pilier",
		title: "Le Pilier",
		tagline: `Au moins ${PERSONA_THRESHOLDS.staffSales} ventes passées derrière le bar.`,
		matches: ({ staff }) => staff !== null && staff.salesCount >= PERSONA_THRESHOLDS.staffSales,
	},
	{
		key: "noctambule",
		title: "Le Noctambule",
		tagline: "Tu achètes surtout tard le soir et dans la nuit.",
		matches: ({ time }) =>
			time.peakHour >= PERSONA_THRESHOLDS.nightFromHour ||
			time.peakHour <= PERSONA_THRESHOLDS.nightUntilHour,
	},
	{
		key: "regulier",
		title: "Le Régulier",
		tagline: `Au moins ${PERSONA_THRESHOLDS.streakDays} jours d’affilée en boquette.`,
		matches: ({ calendar }) => calendar.longestStreak >= PERSONA_THRESHOLDS.streakDays,
	},
	{
		key: "mondain",
		title: "Le Mondain",
		tagline: `Au moins ${PERSONA_THRESHOLDS.events} manips dans l’année.`,
		matches: ({ events }) => events.count >= PERSONA_THRESHOLDS.events,
	},
	{
		key: "genereux",
		title: "Le Généreux",
		tagline: "Tu as envoyé plus du double de ce que tu as reçu.",
		matches: ({ social }) =>
			social.sentCents >= PERSONA_THRESHOLDS.generousFloorCents &&
			social.sentCents > social.receivedCents * PERSONA_THRESHOLDS.generousRatio,
	},
	{
		key: "sprinteur",
		title: "Le Sprinteur",
		tagline: "Parmi les 10 % qui dépensent le plus dans ta prom’ss.",
		matches: ({ rank }) => rank !== null && rank.percentile >= PERSONA_THRESHOLDS.topPercentile,
	},
	{
		key: "nomade",
		title: "Le Nomade",
		tagline: `Au moins ${PERSONA_THRESHOLDS.shopsVisited} boquettes différentes.`,
		matches: ({ shops }) => shops.length >= PERSONA_THRESHOLDS.shopsVisited,
	},
];

const FALLBACK: RetroPersona = {
	key: "discret",
	title: "Le Discret",
	tagline: "Quelques achats dans l’année, sans habitude marquée.",
};

/** Attribue un archétype. Retourne toujours un résultat — jamais `null`. */
export function derivePersona(input: PersonaInput): RetroPersona {
	const match = PERSONAS.find((persona) => persona.matches(input));
	if (!match) return FALLBACK;

	return {
		key: match.key,
		title: match.title,
		tagline: match.tagline,
	};
}
