import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  ApiResponse,
  CreateProviderPayload,
  PaginatedResponse,
  ProviderApiItem,
  ProviderCategory,
  RegisteredSupplier,
  UpdateProviderContactPayload,
} from "@eventorch/api/contracts/orchestration";
import type {
  VendorDiscoveryResponse,
  VendorDiscoverySearchParameters,
} from "@eventorch/api/contracts/vendor-discovery";

export interface ProviderSearchParameters {
  readonly search?: string;
  readonly category?: ProviderCategory;
  readonly eventType?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
}

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

const toQueryParams = (
  parameters: ProviderSearchParameters,
): Record<string, string | number | boolean> => {
  const query: Record<string, string | number | boolean> = {};
  if (parameters.search) query.search = parameters.search;
  if (parameters.category) query.category = parameters.category;
  if (parameters.eventType) query.eventType = parameters.eventType;
  if (parameters.page !== undefined) query.page = parameters.page;
  if (parameters.size !== undefined) query.size = parameters.size;
  if (parameters.sort) query.sort = parameters.sort;
  return query;
};

export class ProvidersService {
  constructor(private readonly http: HttpAdapter) {}

  async search(
    parameters: ProviderSearchParameters = {},
  ): Promise<PaginatedResponse<ProviderApiItem>> {
    const response = await this.http.get<
      ApiResponse<PaginatedResponse<ProviderApiItem>>
    >("/api/v1/providers", toQueryParams(parameters));
    return unwrap(response?.data, "Unable to search providers.");
  }

  async searchRegistered(
    search: string,
    category?: ProviderCategory,
  ): Promise<readonly RegisteredSupplier[]> {
    const response = await this.http.get<ApiResponse<RegisteredSupplier[]>>(
      "/api/v1/supplier-network",
      { search, ...(category ? { category } : {}) },
    );
    return unwrap(response?.data, "Unable to search registered suppliers.");
  }

  async saveRegistered(
    supplierOrganizationId: string,
  ): Promise<ProviderApiItem> {
    const response = await this.http.post<ApiResponse<ProviderApiItem>>(
      `/api/v1/supplier-network/${supplierOrganizationId}/save`,
      {},
    );
    return unwrap(response?.data, "Unable to add this supplier.");
  }

  /** Searches live external listings. These results are not saved providers. */
  async discover(
    parameters: VendorDiscoverySearchParameters,
  ): Promise<VendorDiscoveryResponse> {
    const query: Record<string, string | number | boolean> = {
      category: parameters.category,
      location: parameters.location,
      keyword: parameters.keyword ?? "",
      page: parameters.page ?? 0,
      size: parameters.size ?? 20,
    };
    if (parameters.radius !== undefined) query.radius = parameters.radius;
    const response = await this.http.get<ApiResponse<VendorDiscoveryResponse>>(
      "/api/vendors/search",
      query,
    );
    return unwrap(response?.data, "Unable to discover suppliers.");
  }

  async getById(providerId: string): Promise<ProviderApiItem> {
    const response = await this.http.get<ApiResponse<ProviderApiItem>>(
      `/api/v1/providers/${providerId}`,
    );
    return unwrap(response?.data, "Unable to load provider.");
  }

  async create(payload: CreateProviderPayload): Promise<ProviderApiItem> {
    const response = await this.http.post<ApiResponse<ProviderApiItem>>(
      "/api/v1/providers",
      payload,
    );
    return unwrap(response?.data, "Unable to create provider.");
  }

  async updateContact(
    providerId: string,
    payload: UpdateProviderContactPayload,
  ): Promise<ProviderApiItem> {
    const response = await this.http.put<ApiResponse<ProviderApiItem>>(
      `/api/v1/providers/${providerId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update supplier contact details.");
  }
}
