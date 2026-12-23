import { notFound, redirect } from "next/navigation";

import { getEvent } from "@/features/events/actions";
import { checkTeamMemberAccess, getShopBySlug } from "@/features/shops/actions";

import { EventForm } from "../../create/event-form";

export default async function EditEventPage({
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

	return (
		<div className="flex flex-col gap-6 p-4 md:p-8">
			<h2 className="text-2xl font-bold text-fg">Modifier: {event.name}</h2>
			<EventForm shopId={shop.id} slug={slug} initialData={event} />
		</div>
	);
}
