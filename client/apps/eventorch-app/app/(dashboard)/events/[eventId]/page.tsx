"use client";

import { useRouter } from "next/navigation";
import { use, useEffect } from "react";

export default function EventPage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  const { eventId } = use(params);
  const router = useRouter();

  useEffect(() => {
    router.replace(`/events/${eventId}/overview`);
  }, [eventId, router]);

  return null;
}
