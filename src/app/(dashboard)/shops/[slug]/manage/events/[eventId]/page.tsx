import { notFound, redirect } from "next/navigation";

import { getEvent, getEventStats } from "@/features/events/actions";
import { checkTeamMemberAccess, getShopBySlug } from "@/features/shops/actions";

import { EventDetailsView } from "./event-details-view";

export default async function EventDetailsPage({
	params,
}: {
	params: Promise<{ slug: string; eventId: string }>;
}) {
	const { slug, eventId } = await params;

	const access = await checkTeamMemberAccess(slug, "MANAGE_EVENTS");
	if (!access.authorized) redirect(`/shops/${slug}`);

	const { shop } = (await getShopBySlug({ slug })) as any;

	if (!shop) return <div>Shop introuvable</div>;

	const event = await getEvent(eventId);
	if (!event || event.shopId !== shop.id) notFound();

	const stats = await getEventStats(eventId);

	return <EventDetailsView event={event} slug={slug} stats={stats as any} />;
}
