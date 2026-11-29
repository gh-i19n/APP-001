import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  CreateFinancialRecordPayload,
  FinancialControlResponse,
  FinancialRecordStatus,
} from "@eventorch/api/contracts/financial-control";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

function unwrap<T>(response: ApiResponse<T> | undefined, fallback: string): T {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
}

export class FinancialControlService {
  constructor(private readonly http: HttpAdapter) {}

  async getSnapshot(eventId: string): Promise<FinancialControlResponse> {
    const response = await this.http.get<ApiResponse<FinancialControlResponse>>(
      `/api/v1/planning/events/${eventId}/financial-control`,
    );
    return unwrap(response?.data, "Unable to load financial control.");
  }

  async createRecord(
    eventId: string,
    payload: CreateFinancialRecordPayload,
  ): Promise<FinancialControlResponse> {
    const response = await this.http.post<
      ApiResponse<FinancialControlResponse>
    >(`/api/v1/planning/events/${eventId}/financial-control/records`, payload);
    return unwrap(response?.data, "Unable to create financial record.");
  }

  async updateStatus(
    eventId: string,
    recordId: string,
    status: FinancialRecordStatus,
  ): Promise<FinancialControlResponse> {
    const response = await this.http.put<ApiResponse<FinancialControlResponse>>(
      `/api/v1/planning/events/${eventId}/financial-control/records/${recordId}/status`,
      { status },
    );
    return unwrap(response?.data, "Unable to update financial record.");
  }
}
