"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ProvidersService } from "../services/providers.service";
import type { ProviderSearchParameters } from "../services/providers.service";
import type { CreateProviderPayload } from "../types/orchestration";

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

export function useCreateProviderMutation() {
  return useServiceMutation(
    (service, payload: CreateProviderPayload) => service.create(payload),
    {
      invalidateQueries: () => [queryKeyRegistry.providers.all],
    },
  );
}
