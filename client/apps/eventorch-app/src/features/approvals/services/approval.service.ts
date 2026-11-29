import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  AddRecipientPayload,
  ApprovalResponse,
  ConceptApprovalSnapshot,
  CreateApprovalPayload,
  SendApprovalPayload,
  SendConceptApprovalPayload,
  UpdateApprovalPayload,
} from "@eventorch/api/contracts/approval";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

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

  async sendConcept(
    eventId: string,
    payload: SendConceptApprovalPayload,
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals/concept-request`,
      payload,
    );
    return unwrap(response?.data, "Unable to send the Concept for approval.");
  }

  async retryConceptHandover(eventId: string): Promise<void> {
    const response = await this.http.post<ApiResponse<void>>(
      `/api/v1/planning/events/${eventId}/approvals/concept/handover/retry`,
      {},
    );
    if (response?.data?.status !== "success") {
      throw new Error(
        response?.data?.message ?? "Unable to finish Coordination setup.",
      );
    }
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

  async getConceptSummary(eventId: string): Promise<ConceptApprovalSnapshot> {
    const response = await this.http.get<ApiResponse<ConceptApprovalSnapshot>>(
      `/api/v1/planning/events/${eventId}/approvals/concept-summary`,
    );
    return unwrap(response?.data, "Unable to load the concept summary.");
  }

  async addRecipient(
    eventId: string,
    approvalId: string,
    payload: AddRecipientPayload,
  ): Promise<ApprovalResponse> {
    const response = await this.http.post<ApiResponse<ApprovalResponse>>(
      `/api/v1/planning/events/${eventId}/approvals/${approvalId}/recipients`,
      payload,
    );
    return unwrap(response?.data, "Unable to add recipient.");
  }

  async removeRecipient(
    eventId: string,
    approvalId: string,
    recipientId: string,
  ): Promise<void> {
    await this.http.delete<ApiResponse<void>>(
      `/api/v1/planning/events/${eventId}/approvals/${approvalId}/recipients/${recipientId}`,
    );
  }
}
