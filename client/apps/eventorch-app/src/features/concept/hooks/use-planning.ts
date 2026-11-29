import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
import { conceptQueryKeys } from "@/features/concept/services/query-keys";
import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { riskManagementQueryKeys } from "@/features/risk-management/services/query-keys";
import { serviceEngagementsQueryKeys } from "@/features/service-engagements/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  AudienceDto,
  BriefIdentityChoice,
  ObjectiveDto,
} from "@eventorch/api/contracts/corporate-planning";
import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import type { ConceptPlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ConceptPlanningService>(dependencies.PLANNING_CONCEPT);

export const briefAttemptKey = (eventId?: string) =>
  ["brief-intake", eventId ?? "none"] as const;

export function useBriefAttempt(eventId?: string) {
  const resolvedEvent = useRef<{ ref: string; id: string } | null>(null);
  return useServiceQuery(
    briefAttemptKey(eventId),
    async (service) => {
      const resolved = resolvedEvent.current;
      const id = resolved && resolved.ref === eventId ? resolved.id : eventId!;
      const attempt = await service.latestBriefAttempt(id);
      if (attempt && eventId)
        resolvedEvent.current = { ref: eventId, id: attempt.eventId };
      return attempt;
    },
    {
      enabled: Boolean(eventId),
      retry: 2,
      refetchInterval: (query) => (query.state.data?.active ? 2000 : false),
      refetchOnWindowFocus: true,
    },
  );
}

export function useRetryBrief(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        documentId: string;
        key: string;
        identityChoice?: BriefIdentityChoice;
      },
    ) =>
      service.retryBrief(
        eventId!,
        input.documentId,
        input.key,
        input.identityChoice,
      ),
    {
      invalidateQueries: () => [briefAttemptKey(eventId)],
    },
  );
}

export function useSubmitBriefMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        eventId?: string;
        rawText: string;
        key: string;
        file?: File;
      },
    ) =>
      service.submitBrief(
        input.eventId ?? eventId!,
        input.rawText,
        input.key,
        input.file,
      ),
    {
      invalidateQueries: (_result, input) => [
        briefAttemptKey(input.eventId ?? eventId),
        conceptQueryKeys.corporate.briefVersions(input.eventId ?? eventId!),
        eventCatalogQueryKeys.events.all,
      ],
    },
  );
}

export function useGeneratePlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.generatePlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          conceptQueryKeys.corporate.generatedPlan(planId),
          deliveryPackagesQueryKeys.corporate.coordinationProposalStatus(
            planId,
          ),
          deliveryPackagesQueryKeys.corporate.coordinationProposal(planId),
          serviceEngagementsQueryKeys.corporate.capabilities(planId),
          serviceEngagementsQueryKeys.corporate.services(planId),
          serviceEngagementsQueryKeys.corporate.dependencies(planId),
          riskManagementQueryKeys.corporate.risks(planId),
          conceptQueryKeys.corporate.readiness(planId),
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useFieldMetadata(eventId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.fieldMetadata(eventId ?? "none"),
    (service) => service.getFieldMetadata(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefVersions(eventId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.briefVersions(eventId ?? "none"),
    (service) => service.listBriefVersions(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefUnderstanding(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.briefUnderstanding(planId ?? "none"),
    (service) => service.getBriefUnderstanding(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function useConfirmUnderstandingChapterMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: { readonly chapterId: string; readonly confirm: boolean },
    ) =>
      input.confirm
        ? service.confirmUnderstandingChapter(planId!, input.chapterId)
        : service.unconfirmUnderstandingChapter(planId!, input.chapterId),
    {
      invalidateQueries: () =>
        [
          planId ? conceptQueryKeys.corporate.briefUnderstanding(planId) : null,
          planId
            ? conceptQueryKeys.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Confirms all canonical Brief Understanding chapters in one governed action. */
export function useConfirmAllUnderstandingChaptersMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service) => service.confirmAllUnderstandingChapters(planId!),
    {
      invalidateQueries: () =>
        [
          planId ? conceptQueryKeys.corporate.briefUnderstanding(planId) : null,
          planId
            ? conceptQueryKeys.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateBriefUnderstandingReviewLinkMutation(
  planId?: string,
  eventId?: string,
) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, clientEmails: readonly string[]) =>
      service.createBriefUnderstandingReviewLink(planId!, clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.briefUnderstanding(planId),
          });
          void queryClient.invalidateQueries({
            queryKey:
              conceptQueryKeys.corporate.briefUnderstandingReviewStatus(planId),
          });
          if (eventId) {
            void queryClient.invalidateQueries({
              queryKey: ["client-portal-access", eventId],
            });
          }
        }
      },
    },
  );
}

export function useBriefUnderstandingReviewStatus(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.briefUnderstandingReviewStatus(planId ?? "none"),
    (service) => service.getBriefUnderstandingReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function usePlanningIssues(eventId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.planningIssues(eventId ?? "none"),
    (service) => service.getPlanningIssues(eventId!),
    { staleTime: 30_000, enabled: !!eventId },
  );
}

export function useResolvePlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      input: {
        readonly issueId: string;
        readonly answer: Record<string, unknown>;
        readonly applyToEventDetails?: boolean;
      },
    ) =>
      service.resolvePlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
        answer: input.answer,
        applyToEventDetails: input.applyToEventDetails,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          eventId ? eventWorkspaceQueryKeys.events.detail(eventId) : null,
          eventId
            ? eventCatalogQueryKeys.events.plannerBlueprint(eventId)
            : null,
          eventCatalogQueryKeys.events.all,
          eventId ? collaborationQueryKeys.collaboration.myWork(eventId) : null,
          eventId
            ? collaborationQueryKeys.collaboration.activity(eventId)
            : null,
          planId ? conceptQueryKeys.corporate.briefUnderstanding(planId) : null,
          planId
            ? conceptQueryKeys.corporate.briefUnderstandingReviewStatus(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
      onSuccess: async (result) => {
        if (eventId) {
          queryClient.setQueryData(
            conceptQueryKeys.corporate.planningIssues(eventId),
            (current: unknown) =>
              Array.isArray(current)
                ? current.map((issue) =>
                    typeof issue === "object" &&
                    issue !== null &&
                    "id" in issue &&
                    issue.id === result.issue.id
                      ? result.issue
                      : issue,
                  )
                : current,
          );
        }
        const effectivePlanId =
          planId ??
          (
            queryClient.getQueryData(
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId ?? "",
              ),
            ) as { overview?: { planId?: string } } | undefined
          )?.overview?.planId;
        await Promise.all(
          [
            eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
            eventId
              ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                  eventId,
                )
              : null,
            eventId ? eventWorkspaceQueryKeys.events.detail(eventId) : null,
            eventId
              ? eventCatalogQueryKeys.events.plannerBlueprint(eventId)
              : null,
            effectivePlanId
              ? conceptQueryKeys.corporate.briefUnderstanding(effectivePlanId)
              : null,
          ]
            .filter((key): key is NonNullable<typeof key> => key !== null)
            .map((queryKey) =>
              queryClient.refetchQueries({
                queryKey,
                type: "all",
              }),
            ),
        );
        if (effectivePlanId) {
          await queryClient.invalidateQueries({
            queryKey:
              conceptQueryKeys.corporate.briefUnderstandingReviewStatus(
                effectivePlanId,
              ),
          });
        }
      },
    },
  );
}

/** Creates the mutation used by governance reviewers to approve an answer. */
export function useApprovePlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly issueId: string;
        readonly applyToEventDetails?: boolean;
      },
    ) =>
      service.approvePlanningIssueAnswer({
        eventId: eventId!,
        issueId: input.issueId,
        applyToEventDetails: input.applyToEventDetails,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
          planId ? conceptQueryKeys.corporate.briefUnderstanding(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Creates the mutation used by governance reviewers to reject an answer. */
export function useRejectPlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.rejectPlanningIssueAnswer({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
          planId ? conceptQueryKeys.corporate.briefUnderstanding(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDismissPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.dismissPlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          eventId ? collaborationQueryKeys.collaboration.myWork(eventId) : null,
          eventId
            ? collaborationQueryKeys.collaboration.activity(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useReopenPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.reopenPlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              conceptQueryKeys.corporate.planningIssues(eventId),
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              ),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useAssignPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly issueId: string; readonly assigneeId: string | null },
    ) =>
      input.assigneeId
        ? service.assignPlanningIssue({
            eventId: eventId!,
            issueId: input.issueId,
            assigneeId: input.assigneeId,
          })
        : service.unassignPlanningIssue({
            eventId: eventId!,
            issueId: input.issueId,
          }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              conceptQueryKeys.corporate.planningIssues(eventId),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useSetPlanningIssueDueDateMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly issueId: string; readonly dueDate: string | null },
    ) =>
      service.setPlanningIssueDueDate({
        eventId: eventId!,
        issueId: input.issueId,
        dueDate: input.dueDate,
      }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              conceptQueryKeys.corporate.planningIssues(eventId),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useBigIdea(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.bigIdea(planId ?? "none"),
    (service) => service.getBigIdea(planId!),
    { staleTime: Infinity, enabled: !!planId },
  );
}

export function useGenerateBigIdeaMutation(planId?: string) {
  return useServiceMutation((service) => service.generateBigIdea(planId!), {
    invalidateQueries: () =>
      planId ? [conceptQueryKeys.corporate.bigIdea(planId)] : [],
  });
}

export function useRegenerateBigIdeaSectionMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, sectionKey: string) =>
      service.regenerateBigIdeaSection(planId!, sectionKey),
    {
      onSuccess: (updatedBigIdea) => {
        if (planId && updatedBigIdea) {
          queryClient.setQueryData(
            conceptQueryKeys.corporate.bigIdea(planId),
            updatedBigIdea,
          );
        }
      },
    },
  );
}

export function useUpdateBigIdeaSection(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, fields: Record<string, unknown>) =>
      service.patchBigIdeaDraft(planId!, fields),
    {
      onSuccess: (updatedBigIdea) => {
        if (planId && updatedBigIdea) {
          queryClient.setQueryData(
            conceptQueryKeys.corporate.bigIdea(planId),
            updatedBigIdea,
          );
        }
      },
    },
  );
}

export function useApproveBigIdeaMutation(planId?: string, eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation((service) => service.approveBigIdea(planId!), {
    onSuccess: (approved) => {
      if (planId && approved) {
        queryClient.setQueryData(
          conceptQueryKeys.corporate.bigIdea(planId),
          approved,
        );
      }
      if (eventId) {
        void queryClient.invalidateQueries({
          queryKey:
            eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(eventId),
        });
      }
    },
  });
}

export function useExportBigIdeaMutation(planId?: string) {
  return useServiceMutation((service, format: "pdf" | "docx") =>
    service.exportBigIdea(planId!, format),
  );
}

export function useExportBriefUnderstandingMutation(planId?: string) {
  return useServiceMutation((service, format: "pdf" | "docx") =>
    service.exportBriefUnderstanding(planId!, format),
  );
}

export function useCreateBigIdeaReviewLinkMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, clientEmails: readonly string[]) =>
      service.createBigIdeaReviewLink(planId!, clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.bigIdeaReviewStatus(planId),
          });
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.bigIdea(planId),
          });
        }
      },
    },
  );
}

export function useRetryBigIdeaReviewDeliveryMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, input: { batchId: string; clientEmails: readonly string[] }) =>
      service.retryBigIdeaReviewDelivery(
        planId!,
        input.batchId,
        input.clientEmails,
      ),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.bigIdeaReviewStatus(planId),
          });
        }
      },
    },
  );
}

export function useBigIdeaReviewStatus(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.bigIdeaReviewStatus(planId ?? "none"),
    (service) => service.getBigIdeaReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useAudience(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.audience(`${planId ?? "none"}`),
    (service) => service.getAudience(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useUpdateAudienceMutation(planId: string, eventId?: string) {
  return useServiceMutation(
    (service, dto) => service.updateAudience(planId, dto as AudienceDto),
    {
      invalidateQueries: () =>
        [
          conceptQueryKeys.corporate.audience(planId),
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectives(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.detail(`${planId ?? "none"}-objectives`),
    (service) => service.getObjectives(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useSaveObjectivesMutation(planId: string, eventId?: string) {
  return useServiceMutation(
    (service, objectives) =>
      service.saveObjectives(planId, objectives as ObjectiveDto[]),
    {
      invalidateQueries: () =>
        [
          conceptQueryKeys.corporate.detail(`${planId}-objectives`),
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectivesDraft(planId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.detail(`${planId ?? "none"}-objectives-draft`),
    (service) => service.getObjectivesDraft(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useApplyObjectivesDraftMutation(
  planId: string,
  eventId?: string,
) {
  return useServiceMutation((service) => service.applyObjectivesDraft(planId), {
    invalidateQueries: () =>
      [
        conceptQueryKeys.corporate.detail(`${planId}-objectives`),
        conceptQueryKeys.corporate.detail(`${planId}-objectives-draft`),
        eventId
          ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(eventId)
          : null,
        eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId),
      ].filter((q) => q != null),
  });
}

export function useDismissObjectivesDraftMutation(planId: string) {
  return useServiceMutation(
    (service) => service.dismissObjectivesDraft(planId),
    {
      invalidateQueries: () => [
        conceptQueryKeys.corporate.detail(`${planId}-objectives-draft`),
      ],
    },
  );
}

export function useEscalatePlanningIssueMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      vars: { issueId: string; clientEmail: string; clientName: string },
    ) =>
      service.escalatePlanningIssue(
        eventId!,
        vars.issueId,
        vars.clientEmail,
        vars.clientName,
      ),
    {
      onSuccess: (_, vars) => {
        void queryClient.invalidateQueries({
          queryKey: conceptQueryKeys.corporate.issueEscalation(vars.issueId),
        });
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useIssueEscalationStatus(eventId?: string, issueId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.issueEscalation(issueId ?? "none"),
    (service) => service.getIssueEscalationStatus(eventId!, issueId!),
    { enabled: !!eventId && !!issueId, staleTime: 30_000 },
  );
}

export function useIssueBlastRadius(eventId?: string, issueId?: string) {
  return useServiceQuery(
    conceptQueryKeys.corporate.issueBlastRadius(eventId ?? "", issueId ?? ""),
    (service) => service.getIssueBlastRadius(eventId!, issueId!),
    { staleTime: 0, enabled: !!eventId && !!issueId },
  );
}
