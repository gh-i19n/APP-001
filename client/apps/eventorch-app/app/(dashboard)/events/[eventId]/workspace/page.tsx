import { redirect } from "next/navigation";

export default async function WorkspacePage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/overview`);
}
