/**
 * Hidden category that receives archived products when their category is deleted.
 * It must never be shown to users (filters, catalog, API) nor be creatable by them.
 */
export const ARCHIVED_CATEGORY_NAME = "__system_archived";

/** Label shown in places where the system category must surface (e.g. sales stats). */
export const ARCHIVED_CATEGORY_LABEL = "Produits archivés";

export function isReservedCategoryName(name: string): boolean {
	return name.trim().toLowerCase() === ARCHIVED_CATEGORY_NAME;
}
