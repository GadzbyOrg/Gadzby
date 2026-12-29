import Link from "next/link";
import { redirect } from "next/navigation";

import type { LoanStatus } from "@/db/schema";
import { getHeldDeposits, getShopLoans } from "@/features/loans/queries";
import { formatCents } from "@/features/loans/utils";
import { checkTeamMemberAccess } from "@/features/shops/actions";
import { cn } from "@/lib/utils";

import { LoanList } from "./_components/loan-list";
import { LoanSearch } from "./_components/loan-search";

const TABS: readonly { status: LoanStatus; vue?: string; label: string }[] = [
	{ status: "ACTIVE", label: "En cours" },
	{ status: "RETURNED", vue: "historique", label: "Historique" },
];

type SearchParam = string | string[] | undefined;
const firstValue = (value: SearchParam) => (Array.isArray(value) ? value[0] : value);

export default async function ShopLoansPage({
	params,
	searchParams,
}: {
	params: Promise<{ slug: string }>;
	searchParams: Promise<{ vue?: SearchParam; search?: SearchParam }>;
}) {
	const { slug } = await params;
	const query = await searchParams;

	const access = await checkTeamMemberAccess(slug, "SELL");
	if (!access.authorized || !access.shop) redirect(`/shops/${slug}`);
	const { shop } = access;

	const search = firstValue(query.search)?.trim() ?? "";
	const status: LoanStatus = firstValue(query.vue) === "historique" ? "RETURNED" : "ACTIVE";
	const [loans, held] = await Promise.all([
		getShopLoans(shop.id, status, search),
		getHeldDeposits(shop.id),
	]);

	const tabHref = (vue?: string) => {
		const next = new URLSearchParams({ ...(vue && { vue }), ...(search && { search }) });
		return `/shops/${slug}/manage/loans${next.size > 0 ? `?${next}` : ""}`;
	};

	return (
		<div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
			<div className="flex items-center gap-4 text-sm text-fg-subtle">
				<Link href={`/shops/${slug}/manage`} className="transition-colors hover:text-fg">
					← Retour à la gestion
				</Link>
				<span>/</span>
				<span className="font-medium text-fg">Cautions</span>
			</div>

			<header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
				<div>
					<h1 className="mb-2 text-3xl font-bold tracking-tight text-fg">Cautions</h1>
					<p className="text-fg-muted">Objets empruntés à {shop.name} et retours à valider.</p>
				</div>
				<p className="sm:text-right">
					<span className="block font-mono text-2xl font-bold text-fg">{formatCents(held.total)}</span>
					<span className="text-sm text-fg-muted">
						à rendre pour {held.count} objet{held.count > 1 ? "s" : ""} en cours
					</span>
				</p>
			</header>

			<div className="flex flex-col gap-4 sm:flex-row sm:items-center">
				<nav aria-label="Emprunts à afficher" className="flex gap-1 rounded-lg border border-border p-1">
					{TABS.map((tab) => (
						<Link
							key={tab.status}
							href={tabHref(tab.vue)}
							aria-current={tab.status === status ? "page" : undefined}
							className={cn(
								"flex-1 whitespace-nowrap rounded-md px-4 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
								tab.status === status ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg",
							)}
						>
							{tab.label}
						</Link>
					))}
				</nav>
				<LoanSearch />
			</div>

			<LoanList shopSlug={slug} loans={loans} isFiltered={search !== ""} />
		</div>
	);
}
