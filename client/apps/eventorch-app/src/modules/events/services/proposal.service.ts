import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  ProposalResponse,
  ReviewDecisionPayload,
} from "../types/proposal";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class ProposalService {
  constructor(private readonly http: HttpAdapter) {}

  private base(eventId: string, serviceId: string): string {
    return `/api/v1/planning/events/${eventId}/services/${serviceId}/proposals`;
  }

  async list(eventId: string, serviceId: string): Promise<ProposalResponse[]> {
    const response = await this.http.get<ApiResponse<ProposalResponse[]>>(
      this.base(eventId, serviceId),
    );
    return unwrap(response?.data, "Unable to load proposals.");
  }

  async markUnderReview(
    eventId: string,
    serviceId: string,
    proposalId: string,
  ): Promise<ProposalResponse> {
    const response = await this.http.post<ApiResponse<ProposalResponse>>(
      `${this.base(eventId, serviceId)}/${proposalId}/review`,
      {},
    );
    return unwrap(response?.data, "Unable to update proposal.");
  }

  async accept(
    eventId: string,
    serviceId: string,
    proposalId: string,
    payload: ReviewDecisionPayload,
  ): Promise<ProposalResponse> {
    const response = await this.http.post<ApiResponse<ProposalResponse>>(
      `${this.base(eventId, serviceId)}/${proposalId}/accept`,
      payload,
    );
    return unwrap(response?.data, "Unable to accept proposal.");
  }

  async reject(
    eventId: string,
    serviceId: string,
    proposalId: string,
    payload: ReviewDecisionPayload,
  ): Promise<ProposalResponse> {
    const response = await this.http.post<ApiResponse<ProposalResponse>>(
      `${this.base(eventId, serviceId)}/${proposalId}/reject`,
      payload,
    );
    return unwrap(response?.data, "Unable to reject proposal.");
  }
}
