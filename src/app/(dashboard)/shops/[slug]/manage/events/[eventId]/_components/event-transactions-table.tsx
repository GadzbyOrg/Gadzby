"use client";

import { IconRefresh } from "@tabler/icons-react";
import { useCallback, useEffect, useState, useTransition } from "react";

import { TransactionTable } from "@/components/transactions/transaction-table";
import { getShopTransactions } from "@/features/shops/actions";

interface EventTransactionsTableProps {
	slug: string;
	eventId: string;
}

export function EventTransactionsTable({
	slug,
	eventId,
}: EventTransactionsTableProps) {
	const [transactions, setTransactions] = useState<any[]>([]);
	const [loading, setLoading] = useState(true);
	const [page, setPage] = useState(1);
	const [, startTransition] = useTransition();

	const fetchTransactions = useCallback(() => {
		setLoading(true);
		startTransition(async () => {
			const res = await getShopTransactions({
				slug,
				page,
				limit: 50,
				search: "",
				type: "ALL",
				sort: "DATE_DESC",
				startDate: undefined,
				endDate: undefined,
				eventId,
			});
			if (res.transactions) {

				setTransactions(res.transactions as any[]);
			}
			setLoading(false);
		});
	}, [slug, eventId, page]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- rechargement des données au changement de page
		fetchTransactions();
	}, [fetchTransactions]);

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h3 className="text-lg font-medium text-fg">
					Transactions de l&apos;événement
				</h3>
				<button
					onClick={fetchTransactions}
					className="p-2 text-fg-muted hover:text-fg hover:bg-elevated rounded-md transition-colors"
				>
					<IconRefresh size={16} />
				</button>
			</div>

			<TransactionTable
				transactions={transactions}
				loading={loading}
				pagination={{
					page,
					setPage,
					hasMore: true
				}}
			/>
		</div>
	);
}
