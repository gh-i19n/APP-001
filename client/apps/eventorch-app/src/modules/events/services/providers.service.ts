import { HttpAdapter } from "@/lib/http/http-adapter";
import type {
  ApiResponse,
  CreateProviderPayload,
  PaginatedResponse,
  ProviderApiItem,
  ProviderCategory,
} from "../types/orchestration";
import type {
  CreateOfferingPayload,
  CreateProviderAssignmentPayload,
  ProviderAssignmentResponse,
  ProviderOfferingResponse,
} from "../types/provider";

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

  // ---- Offerings ----

  async listOfferings(providerId: string): Promise<ProviderOfferingResponse[]> {
    const response = await this.http.get<
      ApiResponse<ProviderOfferingResponse[]>
    >(`/api/v1/providers/${providerId}/offerings`);
    return unwrap(response?.data, "Unable to load offerings.");
  }

  async createOffering(
    providerId: string,
    payload: CreateOfferingPayload,
  ): Promise<ProviderOfferingResponse> {
    const response = await this.http.post<
      ApiResponse<ProviderOfferingResponse>
    >(`/api/v1/providers/${providerId}/offerings`, payload);
    return unwrap(response?.data, "Unable to create offering.");
  }

  async updateOffering(
    offeringId: string,
    payload: CreateOfferingPayload,
  ): Promise<ProviderOfferingResponse> {
    const response = await this.http.put<ApiResponse<ProviderOfferingResponse>>(
      `/api/v1/providers/offerings/${offeringId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update offering.");
  }

  async deactivateOffering(offeringId: string): Promise<void> {
    await this.http.delete<void>(`/api/v1/providers/offerings/${offeringId}`);
  }

  // ---- Assignments ----

  async assign(
    serviceRequirementId: string,
    payload: CreateProviderAssignmentPayload,
  ): Promise<ProviderAssignmentResponse> {
    const response = await this.http.post<
      ApiResponse<ProviderAssignmentResponse>
    >(`/api/v1/providers/assignments`, payload, { serviceRequirementId });
    return unwrap(response?.data, "Unable to create assignment.");
  }

  async listAssignmentsByService(
    serviceRequirementId: string,
  ): Promise<ProviderAssignmentResponse[]> {
    const response = await this.http.get<
      ApiResponse<ProviderAssignmentResponse[]>
    >(`/api/v1/providers/assignments/by-service/${serviceRequirementId}`);
    return unwrap(response?.data, "Unable to load assignments.");
  }

  async listAssignmentsByProvider(
    providerId: string,
  ): Promise<ProviderAssignmentResponse[]> {
    const response = await this.http.get<
      ApiResponse<ProviderAssignmentResponse[]>
    >(`/api/v1/providers/assignments/by-provider/${providerId}`);
    return unwrap(response?.data, "Unable to load assignments.");
  }

  async inviteProvider(payload: {
    serviceRequirementId: string;
    providerId: string;
    providerName: string;
    providerPhone: string;
    serviceName: string;
    eventName: string;
    eventDate: string | null;
  }): Promise<{ id: string; token: string; status: string }> {
    const response = await this.http.post<
      ApiResponse<{ id: string; token: string; status: string }>
    >("/api/v1/invitations", payload);
    return unwrap(response?.data, "Unable to invite provider.");
  }
}
