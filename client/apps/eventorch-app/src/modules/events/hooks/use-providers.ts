"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ProvidersService } from "../services/providers.service";
import type { ProviderSearchParameters } from "../services/providers.service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ProvidersService>(dependencies.PROVIDERS_SERVICE);

export function useProviderSearch(parameters: ProviderSearchParameters) {
  return useServiceQuery(
    queryKeyRegistry.providers.search(
      Object.fromEntries(
        Object.entries(parameters).filter(([, value]) => value != null),
      ) as Record<string, string>,
    ),
    (service) => service.search(parameters),
    { staleTime: 30_000 },
  );
}

export function useInviteProviderMutation(
  eventId?: string,
  serviceId?: string,
) {
  return useServiceMutation(
    (
      service,
      payload: {
        readonly serviceRequirementId: string;
        readonly providerId: string;
        readonly providerName: string;
        readonly providerPhone: string;
        readonly serviceName: string;
        readonly eventName: string;
        readonly eventDate: string | null;
      },
    ) =>
      service.inviteProvider({
        ...payload,
        eventDate: payload.eventDate,
      }),
    {
      invalidateQueries: () => {
        if (!eventId || !serviceId) {
          return [];
        }
        return [
          queryKeyRegistry.collaboration.serviceWorkspace(eventId, serviceId),
          queryKeyRegistry.collaboration.activity(eventId),
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
        ];
      },
    },
  );
}
