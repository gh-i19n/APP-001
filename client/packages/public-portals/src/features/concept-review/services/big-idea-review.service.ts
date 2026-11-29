import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import type { ApiResponse } from "../../client-workspace/types/api";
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

export class BigIdeaReviewNotFoundError extends Error {
  constructor() {
    super("This review link was not found.");
    this.name = "BigIdeaReviewNotFoundError";
  }
}

export class BigIdeaReviewService {
  constructor(private readonly http: HttpAdapter) {}

  async getReview(token: string): Promise<BigIdeaReviewData> {
    const response = await this.http.get<ApiResponse<BigIdeaReviewData>>(
      `/api/v1/public/big-idea-review/${token}`,
    );
    if (response?.status === 404) throw new BigIdeaReviewNotFoundError();
    return unwrap(response?.data, "Review not found.");
  }

  async submitDecision(
    token: string,
    decision: string,
    comment: string,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<void>>(
      `/api/v1/public/big-idea-review/${token}/decision`,
      { decision, comment },
    );
    if (
      !response ||
      response.status < 200 ||
      response.status >= 300 ||
      response.data?.status !== "success"
    ) {
      throw new Error(
        response?.data?.message ??
          "Your response could not be recorded. Refresh the review and try again.",
      );
    }
  }

  async downloadReview(token: string, format: "pdf" | "docx"): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/public/big-idea-review/${token}/export?format=${format}`,
    );
  }
}
