"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ApprovalService } from "../services/approval.service";
import type { GovernanceDecisionPayload } from "../types/approval";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ApprovalService>(dependencies.APPROVAL_SERVICE);

export function useGovernanceApproval(token: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.governance.approval(token ?? ""),
    (service) => service.getByToken(token!),
    { enabled: !!token, retry: 1, staleTime: 30_000 },
  );
}

export function useSubmitDecision(token: string | undefined) {
  return useServiceMutation(
    (service, payload: GovernanceDecisionPayload) =>
      service.decide(token!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.governance.approval(token ?? ""),
      ],
    },
  );
}
