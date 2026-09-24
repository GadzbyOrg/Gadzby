import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { retroYearSchema } from "@/features/retro/schemas";
import { getOrCreateRetro } from "@/features/retro/snapshot";
import { verifySession } from "@/lib/session";

import { RetroScroller } from "./_components/retro-scroller";
import { buildSections } from "./_components/sections";

interface PageProps {
	params: Promise<{ year: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { year } = await params;
	return { title: `Rétro ${year} — Gadzby` };
}

export default async function RetroPage({ params }: PageProps) {
	const session = await verifySession();
	if (!session) redirect("/login");

	const parsed = retroYearSchema.safeParse(await params);
	if (!parsed.success) notFound();

	const payload = await getOrCreateRetro(session.userId, parsed.data.year);

	return <RetroScroller sections={buildSections(payload)} />;
}
