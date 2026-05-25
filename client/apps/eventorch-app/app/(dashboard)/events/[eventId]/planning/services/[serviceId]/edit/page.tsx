import { redirect } from 'next/navigation';

export default function EditServicePage({
  params,
}: {
  readonly params: {
    readonly eventId: string;
    readonly serviceId: string;
  };
}) {
  redirect(`/events/${params.eventId}/planning/services/${params.serviceId}`);
}
