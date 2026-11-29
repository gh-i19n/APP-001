import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import type { ApiResponse } from "../../client-workspace/types/api";
import type {
  QuoteRequestInvitation,
  SubmitQuoteRequestPayload,
} from "../types/quote-request";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

const ensureSuccess = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
) => {
  if (response?.status !== "success") {
    throw new Error(response?.message ?? fallback);
  }
};

export class QuoteRequestService {
  constructor(private readonly http: HttpAdapter) {}

  async get(token: string): Promise<QuoteRequestInvitation> {
    const response = await this.http.get<ApiResponse<QuoteRequestInvitation>>(
      `/api/v1/vendor/quote-requests/${token}`,
    );
    return unwrap(response?.data, "This quote request link is unavailable.");
  }

  async submit(
    token: string,
    payload: SubmitQuoteRequestPayload,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<unknown>>(
      `/api/v1/vendor/quote-requests/${token}/proposal`,
      payload,
    );
    ensureSuccess(response?.data, "Unable to submit this quote.");
  }

  async decline(token: string, note?: string): Promise<void> {
    const response = await this.http.post<ApiResponse<unknown>>(
      `/api/v1/vendor/quote-requests/${token}/decline`,
      { note },
    );
    ensureSuccess(response?.data, "Unable to decline this quote request.");
  }
}
