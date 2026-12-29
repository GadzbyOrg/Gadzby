"use client";

import { IconSearch } from "@tabler/icons-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDebouncedCallback } from "use-debounce";

const SEARCH_DELAY_MS = 300;

export function LoanSearch() {
	const searchParams = useSearchParams();
	const pathname = usePathname();
	const { replace } = useRouter();

	const handleSearch = useDebouncedCallback((term: string) => {
		const params = new URLSearchParams(searchParams);
		if (term) params.set("search", term);
		else params.delete("search");
		replace(`${pathname}?${params}`);
	}, SEARCH_DELAY_MS);

	return (
		<div className="relative flex-1">
			<IconSearch
				aria-hidden
				className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
				size={20}
			/>
			<input
				type="search"
				aria-label="Rechercher un emprunteur ou un produit"
				placeholder="Emprunteur ou produit"
				className="w-full rounded-lg border border-border bg-surface-900 py-2.5 pl-10 pr-4 text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-accent-600"
				defaultValue={searchParams.get("search") ?? ""}
				onChange={(e) => handleSearch(e.target.value)}
			/>
		</div>
	);
}
