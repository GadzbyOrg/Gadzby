import { fetchRetroYears } from "@/features/retro/queries";
import { getUserTransactionsAction } from "@/features/transactions/actions";
import { verifySession } from "@/lib/session";

import { RecapYears } from "./_components/recap-years";
import { TransactionsTableWrapper } from "./_components/transactions-table-wrapper";

export default async function TransactionsPage({
	searchParams,
}: {
	searchParams: Promise<{ page?: string }>;
}) {
	const params = await searchParams;
	const page = Number(params?.page) || 1;
	const limit = 50;

	const session = await verifySession();
	const [result, recapYears] = await Promise.all([
		getUserTransactionsAction({ page, limit }),
		session ? fetchRetroYears(session.userId) : [],
	]);

	const transactions = (result as any).error === undefined ? (result as any).transactions || (result as any).data : [];

	return (
		<div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
			<div className="flex items-center justify-between space-y-2">
				<h2 className="text-3xl font-bold tracking-tight text-fg">
					Historique
				</h2>
			</div>

			<RecapYears years={recapYears} />

			<TransactionsTableWrapper transactions={transactions} currentPage={page} />
		</div>
	);
}
