import { Suspense } from "react";
import { ServicesView } from "@/features/service-engagements/components/services-view";
import { LoadingPlaceholder } from "@eventorch/ui/components/loading-placeholder";

export default function CoordinationServicesPage() {
  return (
    <Suspense fallback={<LoadingPlaceholder label="Loading services" />}>
      <ServicesView />
    </Suspense>
  );
}
