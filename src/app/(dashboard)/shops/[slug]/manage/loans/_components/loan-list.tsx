"use client";

import { useState } from "react";

import type { ShopLoan } from "@/features/loans/queries";
import { formatCents, formatLoanDate, isLoanLate } from "@/features/loans/utils";

import { SettleLoanSheet } from "./settle-loan-sheet";

interface LoanListProps {
	shopSlug: string;
	loans: ShopLoan[];
	isFiltered: boolean;
}

function LoanDates({ loan }: { loan: ShopLoan }) {
	if (loan.settledAt) {
		const settler = loan.settler ? ` par ${loan.settler.prenom} ${loan.settler.nom}` : "";
		return <>Rendu le {formatLoanDate(loan.settledAt)}{settler}</>;
	}
	return (
		<>
			Emprunté le {formatLoanDate(loan.borrowedAt)}
			{loan.dueAt && `, à rendre au plus tard le ${formatLoanDate(loan.dueAt)}`}
		</>
	);
}

export function LoanList({ shopSlug, loans, isFiltered }: LoanListProps) {
	const [selected, setSelected] = useState<ShopLoan | null>(null);

	if (loans.length === 0) {
		return (
			<p className="rounded-2xl border border-dashed border-border p-10 text-center text-fg-muted">
				{isFiltered
					? "Aucun emprunt ne correspond à cette recherche."
					: "Aucun emprunt ici. Ajoute une caution à un produit pour pouvoir le prêter."}
			</p>
		);
	}

	return (
		<>
			<ul className="divide-y divide-border rounded-2xl border border-border bg-surface-900">
				{loans.map((loan) => {
					const isActive = loan.status === "ACTIVE";
					return (
						<li key={loan.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5">
							<div className="min-w-0 flex-1 basis-56">
								<p className="flex flex-wrap items-center gap-2 font-medium text-fg">
									{loan.product.name}
									{isActive && isLoanLate(loan.dueAt) && (
										<span className="rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-xs text-red-400">
											En retard
										</span>
									)}
								</p>
								<p className="text-sm text-fg">
									{loan.borrower.prenom} {loan.borrower.nom}{" "}
									<span className="text-fg-muted">
										({loan.borrower.username}
										{loan.fams && `, payé par ${loan.fams.name}`})
									</span>
								</p>
								<p className="text-sm text-fg-muted">
									<LoanDates loan={loan} />
								</p>
								{loan.retainedAmount > 0 && (
									<p className="text-sm text-amber-400">
										{formatCents(loan.retainedAmount)} retenus : {loan.retentionReason}
									</p>
								)}
							</div>
							<p className="font-mono font-semibold text-fg">{formatCents(loan.depositAmount)}</p>
							{isActive && (
								<button
									type="button"
									onClick={() => setSelected(loan)}
									className="min-h-11 rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors hover:bg-accent-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-900"
								>
									Retour
								</button>
							)}
						</li>
					);
				})}
			</ul>
			{selected && (
				<SettleLoanSheet
					key={selected.id}
					shopSlug={shopSlug}
					loan={selected}
					onClose={() => setSelected(null)}
				/>
			)}
		</>
	);
}
