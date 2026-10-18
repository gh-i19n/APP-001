import { Skeleton } from "@eventorch/ui/components/skeleton";
import { NotificationInboxView } from "@/modules/events/_views/collaboration/notification-inbox-view";
import { Suspense } from "react";

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6 lg:py-10">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-full max-w-sm" />
          <Skeleton className="h-24 w-full" />
        </main>
      }
    >
      <NotificationInboxView />
    </Suspense>
  );
}
