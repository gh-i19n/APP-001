import { redirect } from "next/navigation";

/** Keeps existing Coordination links working while Master Plan remains its entry point. */
export default async function CoordinationPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/coordination/master-plan`);
}
