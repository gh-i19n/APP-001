import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  AddBudgetLinePayload,
  BudgetLineDto,
  BudgetResponse,
  UpdateBudgetLinePayload,
  UpsertBudgetPayload,
} from "../types/budget";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class BudgetService {
  constructor(private readonly http: HttpAdapter) {}

  async getBudget(eventId: string): Promise<BudgetResponse> {
    const response = await this.http.get<ApiResponse<BudgetResponse>>(
      `/api/v1/planning/events/${eventId}/budget`,
    );
    return unwrap(response?.data, "Unable to load budget.");
  }

  async upsertBudget(
    eventId: string,
    payload: UpsertBudgetPayload,
  ): Promise<BudgetResponse> {
    const response = await this.http.put<ApiResponse<BudgetResponse>>(
      `/api/v1/planning/events/${eventId}/budget`,
      payload,
    );
    return unwrap(response?.data, "Unable to save budget.");
  }

  async addLine(
    eventId: string,
    payload: AddBudgetLinePayload,
  ): Promise<BudgetLineDto> {
    const response = await this.http.post<ApiResponse<BudgetLineDto>>(
      `/api/v1/planning/events/${eventId}/budget/lines`,
      payload,
    );
    return unwrap(response?.data, "Unable to add budget line.");
  }

  async updateLine(
    eventId: string,
    lineId: string,
    payload: UpdateBudgetLinePayload,
  ): Promise<BudgetLineDto> {
    const response = await this.http.put<ApiResponse<BudgetLineDto>>(
      `/api/v1/planning/events/${eventId}/budget/lines/${lineId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update budget line.");
  }

  async removeLine(eventId: string, lineId: string): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/events/${eventId}/budget/lines/${lineId}`,
    );
  }

  async linkService(
    eventId: string,
    serviceId: string,
    budgetLineId: string,
  ): Promise<void> {
    await this.http.put<void>(
      `/api/v1/planning/events/${eventId}/budget/services/${serviceId}/budget-line`,
      { budgetLineId },
    );
  }

  async unlinkService(eventId: string, serviceId: string): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/events/${eventId}/budget/services/${serviceId}/budget-line`,
    );
  }
}
