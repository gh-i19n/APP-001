import { redirect } from "next/navigation";

export default async function CloseoutStagePage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = await params;
  redirect(`/events/${eventId}/closeout/checklist`);
}
