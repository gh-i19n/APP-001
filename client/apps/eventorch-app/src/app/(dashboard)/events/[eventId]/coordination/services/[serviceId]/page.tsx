import { Suspense } from "react";
import { ServiceWorkspaceView } from "@/features/service-engagements/components/service-workspace-view";
import { LoadingPlaceholder } from "@eventorch/ui/components/loading-placeholder";

export default function CoordinationServicePage() {
  return (
    <Suspense fallback={<LoadingPlaceholder label="Loading service" />}>
      <ServiceWorkspaceView />
    </Suspense>
  );
}
