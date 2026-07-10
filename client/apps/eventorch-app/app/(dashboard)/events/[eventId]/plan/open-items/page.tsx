import { redirect } from "next/navigation";

export default async function LegacyPlanOpenItemsPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/concept/open-questions`);
}
