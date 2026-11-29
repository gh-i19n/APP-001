import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { ApprovalResponse } from "@eventorch/api/contracts/approval";
import type {
  AddBudgetLinePayload,
  BudgetLineDto,
  BudgetResponse,
  BudgetVersionView,
  PendingEstimateImportResponse,
  SeedFromEstimateResponse,
  SendBudgetForApprovalPayload,
  UpdateBudgetLinePayload,
  UpsertBudgetPayload,
} from "@eventorch/api/contracts/budget";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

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

  async seedFromEstimate(eventId: string): Promise<SeedFromEstimateResponse> {
    const response = await this.http.post<
      ApiResponse<SeedFromEstimateResponse>
    >(`/api/v1/planning/events/${eventId}/budget/lines/seed-from-estimate`, {});
    return unwrap(response?.data, "Unable to import the approved estimate.");
  }

  async pendingImport(eventId: string): Promise<PendingEstimateImportResponse> {
    const response = await this.http.get<
      ApiResponse<PendingEstimateImportResponse>
    >(`/api/v1/planning/events/${eventId}/budget/lines/pending-import`);
    return unwrap(
      response?.data,
      "Unable to check the estimate import status.",
    );
  }

  async removeLine(eventId: string, lineId: string): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/events/${eventId}/budget/lines/${lineId}`,
    );
  }

  async getVersions(eventId: string): Promise<readonly BudgetVersionView[]> {
    const response = await this.http.get<
      ApiResponse<readonly BudgetVersionView[]>
    >(`/api/v1/planning/events/${eventId}/budget/versions`);
    return unwrap(response?.data, "Unable to load budget versions.");
  }

  async sendForApproval(
    eventId: string,
    payload: SendBudgetForApprovalPayload,
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/budget/versions/send-for-approval`,
      payload,
    );
    return unwrap(response?.data, "Unable to send the budget for approval.");
  }

  async reopen(eventId: string): Promise<BudgetResponse> {
    const response = await this.http.post<ApiResponse<BudgetResponse>>(
      `/api/v1/planning/events/${eventId}/budget/versions/reopen`,
      {},
    );
    return unwrap(response?.data, "Unable to reopen the budget.");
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
