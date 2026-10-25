"use client";

import type {
  ProviderSearchParameters,
  ProvidersService,
} from "@/features/suppliers/services/providers.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  CreateProviderPayload,
  UpdateProviderContactPayload,
} from "@eventorch/api/contracts/orchestration";
import type { VendorDiscoverySearchParameters } from "@eventorch/api/contracts/vendor-discovery";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ProvidersService>(dependencies.PROVIDERS_SERVICE);

export function useProviderSearch(parameters: ProviderSearchParameters) {
  return useServiceQuery(
    suppliersQueryKeys.providers.search(
      Object.fromEntries(
        Object.entries(parameters).filter(([, value]) => value != null),
      ) as Record<string, string>,
    ),
    (service) => service.search(parameters),
    { staleTime: 30_000 },
  );
}

export function useRegisteredSupplierSearch(
  search: string,
  category?: ProviderSearchParameters["category"],
) {
  return useServiceQuery(
    ["registered-suppliers", search, category],
    (service) => service.searchRegistered(search, category),
    { staleTime: 30_000 },
  );
}

export function useSaveRegisteredSupplierMutation() {
  return useServiceMutation(
    (service, supplierOrganizationId: string) =>
      service.saveRegistered(supplierOrganizationId),
    { invalidateQueries: () => [suppliersQueryKeys.providers.all] },
  );
}

export function useCreateProviderMutation() {
  return useServiceMutation(
    (service, payload: CreateProviderPayload) => service.create(payload),
    {
      invalidateQueries: () => [suppliersQueryKeys.providers.all],
    },
  );
}

export function useUpdateProviderContactMutation() {
  return useServiceMutation(
    (
      service,
      variables: {
        readonly providerId: string;
        readonly payload: UpdateProviderContactPayload;
      },
    ) => service.updateContact(variables.providerId, variables.payload),
    {
      invalidateQueries: () => [suppliersQueryKeys.providers.all],
    },
  );
}

export function useVendorDiscoverySearch(
  parameters: VendorDiscoverySearchParameters,
  enabled: boolean,
) {
  return useServiceQuery(
    suppliersQueryKeys.providers.discovery(
      Object.fromEntries(
        Object.entries(parameters).filter(
          ([, value]) => value != null && value !== "",
        ),
      ) as Record<string, string>,
    ),
    (service) => service.discover(parameters),
    { enabled, retry: false, staleTime: 0 },
  );
}

import { suppliersQueryKeys } from "@/features/suppliers/services/query-keys";
