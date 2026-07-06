import { redirect } from "next/navigation";

export default async function PlanningOverviewPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/plan/understanding`);
}
