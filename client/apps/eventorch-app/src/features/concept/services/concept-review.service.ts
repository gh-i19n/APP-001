import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  ConceptInternalReviewResponse,
  DecideConceptReviewPayload,
  RequestConceptReviewPayload,
} from "@eventorch/api/contracts/approval";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

/** Unwraps a required API payload and reports a domain-friendly failure. */
const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success") return response.data as T;
  throw new Error(response?.message ?? fallback);
};

/** Provides the HttpAdapter-backed client for the internal Concept review. */
export class ConceptReviewService {
  constructor(private readonly http: HttpAdapter) {}

  /** Loads the newest review, returning null for the valid not-started state. */
  async getLatest(
    eventId: string,
  ): Promise<ConceptInternalReviewResponse | null> {
    const response = await this.http.get<
      ApiResponse<ConceptInternalReviewResponse | null>
    >(`/api/v1/planning/events/${eventId}/concept-review`);
    const envelope = response?.data;
    if (envelope?.status === "success") return envelope.data ?? null;
    throw new Error(envelope?.message ?? "Unable to load the concept review.");
  }

  /** Freezes the current Concept package and assigns it to one reviewer. */
  async request(
    eventId: string,
    payload: RequestConceptReviewPayload,
  ): Promise<ConceptInternalReviewResponse> {
    const response = await this.http.post<
      ApiResponse<ConceptInternalReviewResponse>
    >(`/api/v1/planning/events/${eventId}/concept-review`, payload);
    return unwrap(response?.data, "Unable to request a concept review.");
  }

  /** Records the assigned reviewer's approval or requested changes. */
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
