import { redirect } from "next/navigation";

export default async function CapabilityPage({
  params,
}: {
  readonly params: Promise<{
    readonly eventId: string;
    readonly capability: string;
  }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/overview`);
}
