import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import type { ApiResponse } from "../../client-workspace/types/api";
import type {
  VendorDeclinePayload,
  VendorDeliverableSubmission,
  VendorPortalView,
  VendorQuotePayload,
} from "../types/vendor-portal";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

export class VendorPortalService {
  constructor(private readonly http: HttpAdapter) {}

  async getByToken(token: string): Promise<VendorPortalView> {
    const response = await this.http.get<ApiResponse<VendorPortalView>>(
      `/api/v1/vendor/${token}`,
    );
    return unwrap(response?.data, "Vendor portal not found.");
  }

  async submitQuote(
    token: string,
    invitationId: string,
    payload: VendorQuotePayload,
  ): Promise<void> {
    await this.http.post<void>(
      `/api/v1/vendor/${token}/requests/${invitationId}/quote`,
      payload,
    );
  }

  async declineRequest(
    token: string,
    invitationId: string,
    payload: VendorDeclinePayload,
  ): Promise<void> {
    await this.http.post<void>(
      `/api/v1/vendor/${token}/requests/${invitationId}/decline`,
      payload,
    );
  }

  async submitDeliverable(
    token: string,
    payload: VendorDeliverableSubmission,
  ): Promise<void> {
    await this.http.post<void>(`/api/v1/vendor/${token}/deliverables`, payload);
  }
}
