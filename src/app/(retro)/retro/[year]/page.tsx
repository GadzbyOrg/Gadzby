import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { retroYearSchema } from "@/features/retro/schemas";
import { getOrCreateRetro } from "@/features/retro/snapshot";
import { getCampusName } from "@/features/settings/queries";
import { verifySession } from "@/lib/session";

import { RetroScroller } from "../../_components/retro-scroller";
import { buildSections } from "./_components/sections";

interface PageProps {
	params: Promise<{ year: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { year } = await params;
	return { title: `Récap ${year} | Gadzby` };
}

export default async function RetroPage({ params }: PageProps) {
	const session = await verifySession();
	if (!session) redirect("/login");

	const parsed = retroYearSchema.safeParse(await params);
	if (!parsed.success) notFound();

	const [payload, campusName] = await Promise.all([
		getOrCreateRetro(session.userId, parsed.data.year),
		getCampusName(),
	]);

	return <RetroScroller sections={buildSections(payload, campusName)} />;
}
