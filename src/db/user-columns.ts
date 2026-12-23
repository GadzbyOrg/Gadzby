/**
 * Colonnes de `users` à charger dans une relation Drizzle.
 *
 * À utiliser à la place de `user: true` (ou `issuer: true`…), pour ne charger
 * que les champs affichés.
 */
export const PUBLIC_USER_COLUMNS = {
	id: true,
	nom: true,
	prenom: true,
	username: true,
	bucque: true,
	image: true,
} as const;

/** Pour un profil complet (soi-même, administration). */
export const WITHOUT_USER_SECRETS = {
	passwordHash: false,
	resetPasswordToken: false,
	resetPasswordExpires: false,
} as const;
