"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ConceptReviewService } from "../services/concept-review.service";
import type {
  DecideConceptReviewPayload,
  RequestConceptReviewPayload,
} from "../types/approval";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ConceptReviewService>(dependencies.CONCEPT_REVIEW_SERVICE);

export function useConceptReview(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.conceptReview(eventId ?? "none"),
    (service) => service.getLatest(eventId!),
    { enabled: Boolean(eventId) },
  );
}

export function useRequestConceptReviewMutation(eventId?: string) {
  return useServiceMutation(
    (service, payload: RequestConceptReviewPayload) =>
      service.request(eventId!, payload),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.conceptReview(eventId)] : [],
    },
  );
}

export function useDecideConceptReviewMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly reviewId: string; readonly payload: DecideConceptReviewPayload },
    ) => service.decide(eventId!, input.reviewId, input.payload),
    {
      invalidateQueries: () =>
        eventId
          ? [
              queryKeyRegistry.planning.conceptReview(eventId),
              queryKeyRegistry.planning.approvals(eventId),
            ]
          : [],
    },
  );
}
