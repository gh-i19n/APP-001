import { NotificationInboxView } from "@/features/notifications/components/notification-inbox-view";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { Suspense } from "react";

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6 lg:py-10">
          <LoadingSkeleton className="h-20 w-full" />
          <LoadingSkeleton className="h-10 w-full max-w-sm" />
          <LoadingSkeleton className="h-24 w-full" />
        </main>
      }
    >
      <NotificationInboxView />
    </Suspense>
  );
}
