import { redirect } from "next/navigation";

export default async function RfpBuilderPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
  readonly searchParams: Promise<{ readonly serviceId?: string }>;
}) {
  const { eventId } = await params;
  const { serviceId } = await searchParams;
  const query = serviceId ? `?serviceId=${encodeURIComponent(serviceId)}` : "";
  redirect(`/events/${eventId}/coordination/vendors${query}`);
}
