import { EventEmailEntry } from "@/features/invitations/components/event-email-entry";
import { Suspense } from "react";

export default function OpenEventPage() {
  return (
    <Suspense fallback={null}>
      <EventEmailEntry />
    </Suspense>
  );
}
