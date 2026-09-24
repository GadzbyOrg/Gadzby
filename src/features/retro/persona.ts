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
	color: string;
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
		tagline: "Tu as passé plus de temps derrière le bar que devant.",
		color: "--retro-brique",
		matches: ({ staff }) => staff !== null && staff.salesCount >= PERSONA_THRESHOLDS.staffSales,
	},
	{
		key: "noctambule",
		title: "Le Noctambule",
		tagline: "Ton heure de pointe commence quand les autres rentrent.",
		color: "--retro-plum",
		matches: ({ time }) =>
			time.peakHour >= PERSONA_THRESHOLDS.nightFromHour ||
			time.peakHour <= PERSONA_THRESHOLDS.nightUntilHour,
	},
	{
		key: "regulier",
		title: "Le Régulier",
		tagline: "Même heure, même comptoir. On pourrait régler une montre sur toi.",
		color: "--retro-amber",
		matches: ({ calendar }) => calendar.longestStreak >= PERSONA_THRESHOLDS.streakDays,
	},
	{
		key: "mondain",
		title: "Le Mondain",
		tagline: "Aucune manip n'a eu lieu sans toi cette année.",
		color: "--retro-forest",
		matches: ({ events }) => events.count >= PERSONA_THRESHOLDS.events,
	},
	{
		key: "genereux",
		title: "Le Généreux",
		tagline: "Tu as renfloué plus de comptes que tu n'en as vidé.",
		color: "--retro-amber",
		matches: ({ social }) =>
			social.sentCents >= PERSONA_THRESHOLDS.generousFloorCents &&
			social.sentCents > social.receivedCents * PERSONA_THRESHOLDS.generousRatio,
	},
	{
		key: "sprinteur",
		title: "Le Sprinteur",
		tagline: "Ta proms court derrière toi. De loin.",
		color: "--retro-brique",
		matches: ({ rank }) => rank !== null && rank.percentile >= PERSONA_THRESHOLDS.topPercentile,
	},
	{
		key: "nomade",
		title: "Le Nomade",
		tagline: "Tu n'as pas de boquette. Tu les as toutes.",
		color: "--retro-forest",
		matches: ({ shops }) => shops.length >= PERSONA_THRESHOLDS.shopsVisited,
	},
];

const FALLBACK: RetroPersona = {
	key: "discret",
	title: "Le Discret",
	tagline: "Tu passes, tu consommes, tu disparais. Le mystère reste entier.",
	color: "--retro-cream",
};

/** Attribue un archétype. Retourne toujours un résultat — jamais `null`. */
export function derivePersona(input: PersonaInput): RetroPersona {
	const match = PERSONAS.find((persona) => persona.matches(input));
	if (!match) return FALLBACK;

	return {
		key: match.key,
		title: match.title,
		tagline: match.tagline,
		color: match.color,
	};
}
