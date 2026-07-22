import { Suspense } from "react";
import { EventEmailEntry } from "@/modules/invitations/components/event-email-entry";

export default function OpenEventPage() {
  return (
    <Suspense fallback={null}>
      <EventEmailEntry />
    </Suspense>
  );
}
