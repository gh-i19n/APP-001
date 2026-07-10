import { redirect } from "next/navigation";

export default async function LegacyBudgetPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/coordination/budget`);
}
