import { redirect } from "next/navigation";

export default async function EventWarRoomPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/delivery/services`);
}
