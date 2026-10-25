import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  BudgetEstimateDraft,
  BudgetEstimateResponse,
  ResolveUncataloguedPayload,
} from "@eventorch/api/contracts/budget-estimate";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class BudgetEstimateService {
  constructor(private readonly http: HttpAdapter) {}

  /**
   * Returns the current estimate, or null when none has been generated yet —
   * the endpoint answers 200 with a null body in that case, which is not an
   * error the UI should surface.
   */
  async getEstimate(eventId: string): Promise<BudgetEstimateResponse | null> {
    const response = await this.http.get<
      ApiResponse<BudgetEstimateResponse | null>
    >(`/api/v1/planning/events/${eventId}/budget/estimate`);
    const api = response?.data;
    if (api?.status === "success") return api.data ?? null;
    throw new Error(api?.message ?? "Unable to load budget estimate.");
  }

  /**
   * `contingencyRate` (e.g. 0.10 for 10%) is the planner's chosen contingency
   * reserve as a share of direct costs. Omit it to keep the estimate's prior
   * rate (or the default, on first generation) — contingency is mandatory, so
   * the server always enforces some rate regardless of what is sent here.
   */
  async generate(
    eventId: string,
    contingencyRate?: number | null,
  ): Promise<BudgetEstimateResponse> {
    const response = await this.http.post<ApiResponse<BudgetEstimateResponse>>(
      `/api/v1/planning/events/${eventId}/budget/estimate/generate`,
      { contingencyRate: contingencyRate ?? null },
    );
    return unwrap(response?.data, "Unable to generate budget estimate.");
  }

  async update(
    eventId: string,
    draft: BudgetEstimateDraft,
  ): Promise<BudgetEstimateResponse> {
    const response = await this.http.put<ApiResponse<BudgetEstimateResponse>>(
      `/api/v1/planning/events/${eventId}/budget/estimate`,
      draft,
    );
    return unwrap(response?.data, "Unable to update budget estimate.");
  }

  /**
   * Records how the planner disposed of one piece of uncatalogued scope —
   * mapped onto a catalog service, or accepted as a one-off for this event.
   */
  async resolveUncatalogued(
    eventId: string,
    itemId: string,
    payload: ResolveUncataloguedPayload,
  ): Promise<BudgetEstimateResponse> {
    const response = await this.http.post<ApiResponse<BudgetEstimateResponse>>(
      `/api/v1/planning/events/${eventId}/budget/estimate/uncatalogued/${itemId}/resolve`,
      payload,
    );
    return unwrap(response?.data, "Unable to resolve the uncatalogued item.");
  }

  async approve(eventId: string): Promise<BudgetEstimateResponse> {
    const response = await this.http.post<ApiResponse<BudgetEstimateResponse>>(
      `/api/v1/planning/events/${eventId}/budget/estimate/approve`,
      {},
    );
    return unwrap(response?.data, "Unable to approve budget estimate.");
  }
}
