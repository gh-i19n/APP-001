import { HttpAdapter } from "../http/http-adapter";
import type { ApiResponse } from "../types/api";
import type {
  ClientPortalDecisionPayload,
  ClientPortalView,
} from "../types/client-portal";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

export class ClientPortalService {
  constructor(private readonly http: HttpAdapter) {}

  async getByToken(token: string): Promise<ClientPortalView> {
    const response = await this.http.get<ApiResponse<ClientPortalView>>(
      `/api/v1/client/${token}`,
    );
    return unwrap(response?.data, "Client portal not found.");
  }

  async decide(
    token: string,
    approvalId: string,
    payload: ClientPortalDecisionPayload,
  ): Promise<void> {
    await this.http.post<void>(
      `/api/v1/client/${token}/approvals/${approvalId}/decide`,
      payload,
    );
  }
}
