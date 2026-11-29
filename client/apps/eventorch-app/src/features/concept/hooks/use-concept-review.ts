"use client";

import type { ConceptReviewService } from "@/features/concept/services/concept-review.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  DecideConceptReviewPayload,
  RequestConceptReviewPayload,
} from "@eventorch/api/contracts/approval";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ConceptReviewService>(dependencies.CONCEPT_REVIEW_SERVICE);

export function useConceptReview(eventId?: string) {
  return useServiceQuery(
    conceptQueryKeys.planning.conceptReview(eventId ?? "none"),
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
        eventId ? [conceptQueryKeys.planning.conceptReview(eventId)] : [],
    },
  );
}

export function useDecideConceptReviewMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly reviewId: string;
        readonly payload: DecideConceptReviewPayload;
      },
    ) => service.decide(eventId!, input.reviewId, input.payload),
    {
      invalidateQueries: () =>
        eventId
          ? [
              conceptQueryKeys.planning.conceptReview(eventId),
              approvalsQueryKeys.planning.approvals(eventId),
            ]
          : [],
    },
  );
}

import { approvalsQueryKeys } from "@/features/approvals/services/query-keys";
import { conceptQueryKeys } from "@/features/concept/services/query-keys";
