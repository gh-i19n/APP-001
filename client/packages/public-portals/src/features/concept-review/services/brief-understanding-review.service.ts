import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import type { ApiResponse } from "../../client-workspace/types/api";
import type { BriefUnderstandingReviewData } from "../types/review";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
};

export class BriefUnderstandingReviewService {
  constructor(private readonly http: HttpAdapter) {}

  async getReview(token: string): Promise<BriefUnderstandingReviewData> {
    const response = await this.http.get<
      ApiResponse<BriefUnderstandingReviewData>
    >(`/api/v1/public/brief-understanding-review/${token}`);
    return unwrap(response?.data, "Review not found.");
  }

  async submitDecision(
    token: string,
    decision: "APPROVED" | "CHANGES_REQUESTED",
    comment: string,
    answers: Record<string, Record<string, unknown>>,
  ): Promise<void> {
    await this.http.post<void>(
      `/api/v1/public/brief-understanding-review/${token}/decision`,
      { decision, comment, answers },
    );
  }
}
