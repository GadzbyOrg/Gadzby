const PARTIAL_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Un instantané calculé une fois l'année finie est définitif. Calculé avant, il
 * lui manque des achats : il ne sert qu'une journée.
 */
export function isSnapshotFresh(year: number, generatedAt: Date, now: Date): boolean {
	if (generatedAt.getFullYear() > year) return true;
	return now.getTime() - generatedAt.getTime() < PARTIAL_SNAPSHOT_TTL_MS;
}
