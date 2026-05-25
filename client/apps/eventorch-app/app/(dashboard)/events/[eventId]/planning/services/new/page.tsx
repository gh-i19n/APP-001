import { redirect } from 'next/navigation';

export default function AddServicePage({
  params,
}: {
  readonly params: { readonly eventId: string };
}) {
  redirect(`/events/${params.eventId}/planning/services`);
}
