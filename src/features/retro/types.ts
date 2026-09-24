/**
 * Contrat de la rétro annuelle.
 *
 * Ce payload est sérialisé tel quel dans `retro_snapshots.payload` et rendu
 * aussi bien par la page que par l'image de partage. Il est donc versionné :
 * si la forme change, incrémenter `RETRO_PAYLOAD_VERSION` invalide les
 * instantanés déjà calculés.
 *
 * Tous les montants sont en **centimes entiers**, comme partout dans l'app.
 */

export const RETRO_PAYLOAD_VERSION = 2;

/** En dessous de ce nombre d'achats sur l'année, on sert la version courte. */
export const SPARSE_THRESHOLD = 15;

export interface RetroUser {
	prenom: string;
	bucque: string | null;
	promss: string;
	tabagnss: string | null;
}

export interface RetroTotals {
	/** Achats payés sur le portefeuille perso. */
	spentCents: number;
	/** Achats payés sur le portefeuille de la fam'ss. */
	spentFamsCents: number;
	toppedUpCents: number;
	refundedCents: number;
	/** Lignes de panier (une transaction = un article). */
	lineCount: number;
	/** Paniers reconstitués — voir `groupOrders`. */
	orderCount: number;
	/** Jours distincts avec au moins un achat. */
	activeDays: number;
}

export interface RetroProduct {
	productId: string;
	name: string;
	shopName: string | null;
	/** En unités de base : litres, kg, ou pièces selon `unit`. */
	quantity: number;
	unit: "unit" | "liter" | "kg";
	cents: number;
	lines: number;
}

export interface RetroVariant {
	name: string;
	lines: number;
}

export interface RetroShop {
	shopId: string;
	name: string;
	cents: number;
	orders: number;
	/** ISO date du premier achat de l'année dans cette boquette. */
	firstVisit: string;
}

export interface RetroLatePurchase {
	/** Heure murale 0–23. */
	hour: number;
	minute: number;
	date: string;
	productName: string | null;
	shopName: string | null;
}

export interface RetroTime {
	/** 24 entrées, index = heure. Nombre de lignes d'achat. */
	byHour: number[];
	/** 7 entrées, index 0 = lundi … 6 = dimanche. */
	byWeekday: number[];
	peakHour: number;
	peakWeekday: number;
	latest: RetroLatePurchase | null;
}

export interface RetroDay {
	/** `YYYY-MM-DD` */
	date: string;
	cents: number;
	orders: number;
}

export interface RetroBestDay {
	date: string;
	cents: number;
	topProducts: string[];
}

export interface RetroCalendar {
	days: RetroDay[];
	longestStreak: number;
	longestStreakStart: string | null;
	longestGap: number;
	bestDay: RetroBestDay | null;
}

export interface RetroEvent {
	eventId: string;
	name: string;
	shopName: string | null;
	startDate: string;
}

export interface RetroEvents {
	count: number;
	spentCents: number;
	list: RetroEvent[];
}

export interface RetroCounterpart {
	userId: string;
	name: string;
	cents: number;
}

export interface RetroSocial {
	sentCents: number;
	receivedCents: number;
	transferCount: number;
	topRecipient: RetroCounterpart | null;
	topSender: RetroCounterpart | null;
}

export interface RetroFams {
	famsId: string;
	name: string;
	myShareCents: number;
	famsTotalCents: number;
	memberCount: number;
}

export interface RetroRank {
	/** 0–100 : part des pairs dépensant strictement moins. */
	percentile: number;
	position: number;
	cohortSize: number;
	/** Cohorte utilisée pour le classement. */
	promss: string;
}

export interface RetroStaff {
	salesCount: number;
	servedUsers: number;
	volumeCents: number;
	busiestHour: number;
}

export type RetroPersonaKey =
	| "noctambule"
	| "regulier"
	| "pilier"
	| "mondain"
	| "genereux"
	| "sprinteur"
	| "nomade"
	| "discret";

export interface RetroPersona {
	key: RetroPersonaKey;
	title: string;
	tagline: string;
	/** Token de couleur de la palette rétro, ex. `--retro-plum`. */
	color: string;
}

export interface RetroPayload {
	version: typeof RETRO_PAYLOAD_VERSION;
	year: number;
	user: RetroUser;
	/** Trop peu de données : la page sert la version courte. */
	isSparse: boolean;
	totals: RetroTotals;
	topProducts: RetroProduct[];
	signatureVariant: RetroVariant | null;
	shops: RetroShop[];
	time: RetroTime;
	calendar: RetroCalendar;
	events: RetroEvents;
	social: RetroSocial;
	fams: RetroFams | null;
	rank: RetroRank | null;
	staff: RetroStaff | null;
	persona: RetroPersona;
}
