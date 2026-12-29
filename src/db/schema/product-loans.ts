import { relations } from "drizzle-orm";
import { doublePrecision, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { famss } from "./famss";
import { products } from "./products";
import { shops } from "./shops";
import { transactions, walletSourceEnum } from "./transactions";
import { users } from "./users";

export const LOAN_STATUSES = ["ACTIVE", "RETURNED"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

/**
 * Emprunts sous caution : une ligne par objet physique, pour que chacun puisse
 * être rendu séparément. Montant, échéance et stock sont figés à l'emprunt.
 */
export const productLoans = pgTable("product_loans", {
	id: uuid("id").defaultRandom().primaryKey(),
	shopId: uuid("shop_id").references(() => shops.id).notNull(),
	productId: uuid("product_id").references(() => products.id).notNull(),
	borrowerId: uuid("borrower_id").references(() => users.id).notNull(),

	// Portefeuille débité, qui sera aussi celui remboursé
	walletSource: walletSourceEnum("wallet_source").default("PERSONAL").notNull(),
	famsId: uuid("fams_id").references(() => famss.id),

	depositAmount: integer("deposit_amount").notNull(), // En centimes
	stockQuantity: doublePrecision("stock_quantity").notNull(), // Stock sorti, à rendre au retour
	status: text("status", { enum: LOAN_STATUSES }).default("ACTIVE").notNull(),

	borrowedAt: timestamp("borrowed_at").defaultNow().notNull(),
	dueAt: timestamp("due_at"),

	// Partagées par tous les objets d'une même ligne de panier
	depositTransactionId: uuid("deposit_transaction_id").references(() => transactions.id).notNull(),
	feeTransactionId: uuid("fee_transaction_id").references(() => transactions.id),

	settledAt: timestamp("settled_at"),
	settledBy: uuid("settled_by").references(() => users.id),
	retainedAmount: integer("retained_amount").default(0).notNull(),
	retentionReason: text("retention_reason"),
}, (t) => [
	index("idx_loans_shop_status").on(t.shopId, t.status),
	index("idx_loans_borrower_status").on(t.borrowerId, t.status),
]);

export const productLoansRelations = relations(productLoans, ({ one }) => ({
	shop: one(shops, { fields: [productLoans.shopId], references: [shops.id] }),
	product: one(products, { fields: [productLoans.productId], references: [products.id] }),
	borrower: one(users, { fields: [productLoans.borrowerId], references: [users.id], relationName: "borrower" }),
	settler: one(users, { fields: [productLoans.settledBy], references: [users.id], relationName: "settler" }),
	fams: one(famss, { fields: [productLoans.famsId], references: [famss.id] }),
}));
