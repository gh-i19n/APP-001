import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  VendorProposalPortalView,
  VendorPortalResponsePayload,
} from "../types/vendor-portal";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class VendorPortalService {
  constructor(private readonly http: HttpAdapter) {}

  async getByToken(token: string): Promise<VendorProposalPortalView> {
    const response = await this.http.get<ApiResponse<VendorProposalPortalView>>(
      `/api/v1/vendor/${token}`,
    );
    return unwrap(response?.data, "Vendor portal not found.");
  }

  async respond(
    token: string,
    payload: VendorPortalResponsePayload,
  ): Promise<void> {
    await this.http.post<void>(`/api/v1/vendor/${token}/respond`, payload);
  }
}
