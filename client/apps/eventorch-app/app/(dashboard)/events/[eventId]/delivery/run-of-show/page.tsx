import { redirect } from "next/navigation";

export default async function LegacyDeliveryRunOfShowPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/culmination/run-of-show`);
}
