"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ProvidersService } from "../services/providers.service";
import type { ProviderSearchParameters } from "../services/providers.service";
import type {
  CreateProviderPayload,
  UpdateProviderContactPayload,
} from "../types/orchestration";
import type { VendorDiscoverySearchParameters } from '../types/vendor-discovery';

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

export function useRegisteredSupplierSearch(search: string, category?: ProviderSearchParameters["category"]) {
  return useServiceQuery(
    ["registered-suppliers", search, category],
    (service) => service.searchRegistered(search, category),
    { staleTime: 30_000 },
  );
}

export function useSaveRegisteredSupplierMutation() {
  return useServiceMutation(
    (service, supplierOrganizationId: string) => service.saveRegistered(supplierOrganizationId),
    { invalidateQueries: () => [queryKeyRegistry.providers.all] },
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

export function useUpdateProviderContactMutation() {
  return useServiceMutation(
    (service, variables: {
      readonly providerId: string;
      readonly payload: UpdateProviderContactPayload;
    }) => service.updateContact(variables.providerId, variables.payload),
    {
      invalidateQueries: () => [queryKeyRegistry.providers.all],
    },
  );
}

export function useVendorDiscoverySearch(
  parameters: VendorDiscoverySearchParameters,
  enabled: boolean,
) {
  return useServiceQuery(
    queryKeyRegistry.providers.discovery(
      Object.fromEntries(
        Object.entries(parameters).filter(([, value]) => value != null && value !== ''),
      ) as Record<string, string>,
    ),
    (service) => service.discover(parameters),
    { enabled, retry: false, staleTime: 0 },
  );
}
