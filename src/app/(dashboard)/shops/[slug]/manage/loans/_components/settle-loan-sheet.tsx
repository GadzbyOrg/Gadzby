"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/components/ui/use-toast";
import { settleLoanAction } from "@/features/loans/actions";
import type { ShopLoan } from "@/features/loans/queries";
import { MAX_REASON_LENGTH } from "@/features/loans/schemas";
import { formatCents } from "@/features/loans/utils";

const FORM_ID = "settle-loan-form";

interface SettleLoanSheetProps {
	shopSlug: string;
	loan: ShopLoan;
	onClose: () => void;
}

export function SettleLoanSheet({ shopSlug, loan, onClose }: SettleLoanSheetProps) {
	const router = useRouter();
	const { toast } = useToast();
	const [isPending, startTransition] = useTransition();
	const [amount, setAmount] = useState("");
	const [reason, setReason] = useState("");
	/** null tant que le staff n'a pas tranché : le défaut suit alors le montant retenu. */
	const [restockChoice, setRestockChoice] = useState<boolean | null>(null);
	const [error, setError] = useState<string | null>(null);

	const retainedAmount = Math.round((parseFloat(amount.replace(",", ".")) || 0) * 100);
	const isAmountValid = retainedAmount >= 0 && retainedAmount <= loan.depositAmount;
	const restock = restockChoice ?? retainedAmount === 0;
	const wallet = loan.fams ? loan.fams.name : `${loan.borrower.prenom} ${loan.borrower.nom}`;

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		setError(null);
		startTransition(async () => {
			const result = await settleLoanAction(undefined, {
				shopSlug,
				loanId: loan.id,
				retainedAmount,
				reason: retainedAmount > 0 ? reason : undefined,
				restock,
			});
			if (result.error) {
				setError(result.error);
				return;
			}
			toast({ title: "Retour enregistré", description: result.success, variant: "success" });
			onClose();
			router.refresh();
		});
	};

	return (
		<ResponsiveSheet
			isOpen
			onClose={onClose}
			title={`Retour : ${loan.product.name}`}
			subtitle={`Emprunté par ${loan.borrower.prenom} ${loan.borrower.nom}`}
			footer={
				<button
					type="submit"
					form={FORM_ID}
					disabled={isPending || !isAmountValid}
					className="min-h-11 w-full rounded-lg bg-accent-600 px-4 font-medium text-white transition-colors hover:bg-accent-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 disabled:cursor-not-allowed disabled:opacity-50"
				>
					{isPending
						? "Enregistrement..."
						: retainedAmount === loan.depositAmount
							? "Garder toute la caution"
							: `Rembourser ${formatCents(isAmountValid ? loan.depositAmount - retainedAmount : loan.depositAmount)}`}
				</button>
			}
		>
			<form id={FORM_ID} onSubmit={handleSubmit} className="space-y-6">
				<p className="text-sm text-fg-muted">
					Caution de <strong className="text-fg">{formatCents(loan.depositAmount)}</strong>, remboursée sur
					le solde de {wallet}.
				</p>

				<div>
					<label htmlFor="retainedAmount" className="mb-1 block text-sm font-medium text-fg">
						Montant à garder (€)
					</label>
					<Input
						id="retainedAmount"
						type="number"
						inputMode="decimal"
						step="0.01"
						min="0"
						max={loan.depositAmount / 100}
						placeholder="0"
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						aria-describedby="retainedAmount-help"
					/>
					<p id="retainedAmount-help" className="mt-1 text-xs text-fg-muted">
						{isAmountValid
							? "Si l'objet est abîmé ou perdu. Laisse vide pour tout rembourser."
							: `Entre 0 et ${formatCents(loan.depositAmount)}.`}
					</p>
				</div>

				{retainedAmount > 0 && (
					<div>
						<label htmlFor="reason" className="mb-1 block text-sm font-medium text-fg">
							Raison
						</label>
						<Input
							id="reason"
							required
							maxLength={MAX_REASON_LENGTH}
							placeholder="Ex : mèche cassée"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							aria-describedby="reason-help"
						/>
						<p id="reason-help" className="mt-1 text-xs text-fg-muted">
							Visible par l&apos;emprunteur dans son historique.
						</p>
					</div>
				)}

				<label className="flex min-h-11 items-center gap-3 text-sm text-fg">
					<Checkbox
						checked={restock}
						onCheckedChange={(checked) => setRestockChoice(checked === true)}
						className="h-5 w-5"
					/>
					Remettre en stock
				</label>

				{error && (
					<p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
						{error}
					</p>
				)}
			</form>
		</ResponsiveSheet>
	);
}
