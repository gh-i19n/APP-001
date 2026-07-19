import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  ConceptInternalReviewResponse,
  DecideConceptReviewPayload,
  RequestConceptReviewPayload,
} from "../types/approval";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success") return response.data as T;
  throw new Error(response?.message ?? fallback);
};

export class ConceptReviewService {
  constructor(private readonly http: HttpAdapter) {}

  async getLatest(
    eventId: string,
  ): Promise<ConceptInternalReviewResponse | null> {
    const response = await this.http.get<
      ApiResponse<ConceptInternalReviewResponse | null>
    >(`/api/v1/planning/events/${eventId}/concept-review`);
    return unwrap(response?.data, "Unable to load the concept review.");
  }

  async request(
    eventId: string,
    payload: RequestConceptReviewPayload,
  ): Promise<ConceptInternalReviewResponse> {
    const response = await this.http.post<
      ApiResponse<ConceptInternalReviewResponse>
    >(`/api/v1/planning/events/${eventId}/concept-review`, payload);
    return unwrap(response?.data, "Unable to request a concept review.");
  }

  async decide(
    eventId: string,
    reviewId: string,
    payload: DecideConceptReviewPayload,
  ): Promise<ConceptInternalReviewResponse> {
    const response = await this.http.post<
      ApiResponse<ConceptInternalReviewResponse>
    >(
      `/api/v1/planning/events/${eventId}/concept-review/${reviewId}/decide`,
      payload,
    );
    return unwrap(response?.data, "Unable to decide the concept review.");
  }
}
