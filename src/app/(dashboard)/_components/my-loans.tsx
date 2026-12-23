import { getActiveLoansOf } from "@/features/loans/queries";
import { formatCents, formatLoanDate, isLoanLate } from "@/features/loans/utils";
import { verifySession } from "@/lib/session";

/** Emprunts en cours de l'utilisateur ; rien s'il n'en a pas. */
export async function MyLoans() {
	const session = await verifySession();
	if (!session) return null;

	const loans = await getActiveLoansOf(session.userId);
	if (loans.length === 0) return null;

	return (
		<section aria-labelledby="my-loans-heading">
			<h3 id="my-loans-heading" className="mb-4 text-lg font-semibold text-fg">
				Mes emprunts
			</h3>
			<ul className="divide-y divide-border rounded-2xl border border-border bg-surface-900">
				{loans.map((loan) => {
					const isLate = isLoanLate(loan.dueAt);
					return (
						<li key={loan.id} className="flex items-center justify-between gap-4 px-5 py-4">
							<div className="min-w-0">
								<p className="truncate font-medium text-fg">{loan.product.name}</p>
								<p className="text-sm text-fg-muted">
									{loan.shop.name}
									{loan.dueAt && (
										<span className={isLate ? "font-medium text-red-400" : undefined}>
											{" · "}
											{isLate ? "En retard depuis le " : "À rendre au plus tard le "}
											{formatLoanDate(loan.dueAt)}
										</span>
									)}
								</p>
							</div>
							<p className="shrink-0 text-right">
								<span className="block font-mono font-semibold text-fg">
									{formatCents(loan.depositAmount)}
								</span>
								<span className="text-xs text-fg-subtle">de caution</span>
							</p>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
