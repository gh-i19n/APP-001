import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  ApprovalResponse,
  CreateApprovalPayload,
  GovernanceApprovalView,
  GovernanceDecisionPayload,
  SendApprovalPayload,
  UpdateApprovalPayload,
} from "../types/approval";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class ApprovalService {
  constructor(private readonly http: HttpAdapter) {}

  // ── Planner-facing ───────────────────────────────────────────────────────

  async list(eventId: string): Promise<ApprovalResponse[]> {
    const response = await this.http.get<ApiResponse<ApprovalResponse[]>>(
      `/api/v1/planning/events/${eventId}/approvals`,
    );
    return unwrap(response?.data, "Unable to load approvals.");
  }

  async create(
    eventId: string,
    payload: CreateApprovalPayload,
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals`,
      payload,
    );
    return unwrap(response?.data, "Unable to create approval.");
  }

  async update(
    eventId: string,
    approvalId: string,
    payload: UpdateApprovalPayload,
  ): Promise<ApprovalResponse> {
    const response = await this.http.put<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals/${approvalId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update approval.");
  }

  async send(
    eventId: string,
    approvalId: string,
    payload: SendApprovalPayload = {},
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals/${approvalId}/send`,
      payload,
    );
    return unwrap(response?.data, "Unable to send approval.");
  }

  async withdraw(
    eventId: string,
    approvalId: string,
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals/${approvalId}/withdraw`,
      {},
    );
    return unwrap(response?.data, "Unable to withdraw approval.");
  }

  // ── Governance portal (public, token-based) ──────────────────────────────

  async getByToken(token: string): Promise<GovernanceApprovalView> {
    const response = await this.http.get<ApiResponse<GovernanceApprovalView>>(
      `/api/v1/governance/${token}`,
    );
    return unwrap(response?.data, "Approval not found.");
  }

  async decide(
    token: string,
    payload: GovernanceDecisionPayload,
  ): Promise<void> {
    await this.http.post<void>(`/api/v1/governance/${token}/decide`, payload);
  }
}
