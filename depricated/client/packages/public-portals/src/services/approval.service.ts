import { HttpAdapter } from "../http/http-adapter";
import type { ApiResponse } from "../types/api";
import type {
  GovernanceApprovalView,
  GovernanceDecisionPayload,
} from "../types/approval";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

export class ApprovalService {
  constructor(private readonly http: HttpAdapter) {}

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
