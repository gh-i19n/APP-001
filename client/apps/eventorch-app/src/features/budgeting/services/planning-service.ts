import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { CommercialGuardrail } from "@eventorch/api/contracts/coordination-commercial";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class BudgetingPlanningService {
  constructor(private readonly http: HttpAdapter) {}

  /** Saves the Concept commercial target and ceiling without estimating services. */
  async saveCommercialGuardrail(
    eventId: string,
    input: {
      readonly currency: string;
      readonly targetAmount?: number;
      readonly ceilingAmount: number;
      readonly assumptions?: string;
    },
  ): Promise<CommercialGuardrail> {
    const response = await this.http.put<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail`,
      input,
    );
    return unwrap(response?.data, "Unable to save the commercial guardrail.");
  }

  /** Confirms the commercial boundary for Concept approval. */
  async confirmCommercialGuardrail(
    eventId: string,
  ): Promise<CommercialGuardrail> {
    const response = await this.http.post<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail/confirm`,
      {},
    );
    return unwrap(
      response?.data,
      "Unable to confirm the commercial guardrail.",
    );
  }

  /** Reopens a confirmed Concept authority so an authorized planner can amend it explicitly. */
  async reopenCommercialGuardrail(
    eventId: string,
  ): Promise<CommercialGuardrail> {
    const response = await this.http.post<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail/reopen`,
      {},
    );
    return unwrap(response?.data, "Unable to reopen the commercial guardrail.");
  }
}
