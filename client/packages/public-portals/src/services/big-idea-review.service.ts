import { HttpAdapter } from "../http/http-adapter";
import type { ApiResponse } from "../types/api";
import type { BigIdeaReviewData } from "../types/review";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

export class BigIdeaReviewService {
  constructor(private readonly http: HttpAdapter) {}

  async getReview(token: string): Promise<BigIdeaReviewData> {
    const response = await this.http.get<ApiResponse<BigIdeaReviewData>>(
      `/api/v1/public/big-idea-review/${token}`,
    );
    return unwrap(response?.data, "Review not found.");
  }

  async submitDecision(
    token: string,
    decision: string,
    comment: string,
  ): Promise<void> {
    await this.http.post<void>(
      `/api/v1/public/big-idea-review/${token}/decision`,
      { decision, comment },
    );
  }

  async downloadReview(token: string, format: "pdf" | "docx"): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/public/big-idea-review/${token}/export?format=${format}`,
    );
  }
}
