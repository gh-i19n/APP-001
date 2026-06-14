"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { VendorPortalService } from "../services/vendor-portal.service";
import type { VendorPortalResponsePayload } from "../types/vendor-portal";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<VendorPortalService>(dependencies.VENDOR_PORTAL_SERVICE);

export function useVendorProposalPortal(token: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.vendor.portal(token ?? ""),
    (service) => service.getByToken(token!),
    { enabled: !!token, retry: 1, staleTime: 30_000 },
  );
}

export function useVendorPortalRespond(token: string | undefined) {
  return useServiceMutation(
    (service, payload: VendorPortalResponsePayload) =>
      service.respond(token!, payload),
    {
      invalidateQueries: () => [queryKeyRegistry.vendor.portal(token ?? "")],
    },
  );
}
