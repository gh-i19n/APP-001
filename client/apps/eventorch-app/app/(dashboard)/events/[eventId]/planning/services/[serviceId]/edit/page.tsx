import { redirect } from "next/navigation";

export default async function EditServicePage({
  params,
}: {
  readonly params: Promise<{
    readonly eventId: string;
    readonly serviceId: string;
  }>;
}) {
  const { eventId, serviceId } = await params;
  redirect(`/events/${eventId}/services/${serviceId}`);
}
