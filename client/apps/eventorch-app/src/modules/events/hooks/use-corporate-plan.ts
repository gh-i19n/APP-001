import { useQueryClient } from "@tanstack/react-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import type { CorporateEventPlanService } from "../services/corporate-event-plan.service";
import type {
  AudienceDto,
  CreateWorkstreamResponsibilityInput,
  ServiceTiming,
  ObjectiveDto,
  UpdateWorkstreamResponsibilityInput,
} from "../types/corporate-planning";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<CorporateEventPlanService>(
    dependencies.CORPORATE_EVENT_PLAN_SERVICE,
  );

export function useExtractBriefFileMutation() {
  return useServiceMutation((service, file: File) =>
    service.extractBriefFile(file),
  );
}

export function useSubmitBriefMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly eventId?: string;
        readonly rawText: string;
        readonly source?: "PASTED" | "UPLOADED";
        readonly file?: File;
      },
    ) =>
      service.submitBrief(
        input.eventId ?? eventId!,
        input.rawText,
        input.source ?? "PASTED",
        input.file,
      ),
    {
      invalidateQueries: (result, input) => {
        const id = input.eventId ?? eventId;
        return [
          id ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(id) : null,
          id ? queryKeyRegistry.corporate.planningIssues(id) : null,
          id ? queryKeyRegistry.corporate.briefVersions(id) : null,
          result.planId
            ? queryKeyRegistry.corporate.briefUnderstanding(result.planId)
            : null,
          result.planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(
                result.planId,
              )
            : null,
          queryKeyRegistry.corporate.all,
          queryKeyRegistry.events.all,
        ].filter((key): key is NonNullable<typeof key> => key !== null);
      },
    },
  );
}

export function usePlanningDashboardSnapshotByPlan(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId ?? "none"),
    (service) => service.getDashboardSnapshotByPlan(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function usePlanningDashboardSnapshotByEvent(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId ?? "none"),
    (service) => service.getDashboardSnapshotByEvent(eventId!),
    { staleTime: 15_000, enabled: !!eventId, retry: false },
  );
}

export function useGeneratePlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.generatePlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          queryKeyRegistry.corporate.generatedPlan(planId),
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          queryKeyRegistry.corporate.workstreams(planId),
          queryKeyRegistry.corporate.services(planId),
          queryKeyRegistry.corporate.dependencies(planId),
          queryKeyRegistry.corporate.risks(planId),
          queryKeyRegistry.corporate.readiness(planId),
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCoordinationProposalStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.coordinationProposalStatus(planId ?? "none"),
    (service) => service.getCoordinationProposalStatus(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function useProposeCoordinationPlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.proposeCoordinationPlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCommitCoordinationPlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.commitCoordinationPlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          queryKeyRegistry.corporate.generatedPlan(planId),
          queryKeyRegistry.corporate.workstreams(planId),
          queryKeyRegistry.corporate.services(planId),
          queryKeyRegistry.corporate.dependencies(planId),
          queryKeyRegistry.corporate.risks(planId),
          queryKeyRegistry.corporate.readiness(planId),
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useFieldMetadata(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.fieldMetadata(eventId ?? "none"),
    (service) => service.getFieldMetadata(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefVersions(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefVersions(eventId ?? "none"),
    (service) => service.listBriefVersions(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefUnderstanding(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefUnderstanding(planId ?? "none"),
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
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateBriefUnderstandingReviewLinkMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, clientEmails: readonly string[]) =>
      service.createBriefUnderstandingReviewLink(planId!, clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.briefUnderstanding(planId),
          });
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId),
          });
        }
      },
    },
  );
}

export function useUpdateUobSection(planId?: string) {
  return useServiceMutation(
    (
      service,
      {
        sectionKey,
        fields,
      }: { sectionKey: string; fields: Record<string, unknown> },
    ) => service.patchUobSection(planId!, sectionKey, fields),
    {
      // A section edit can re-project onto the canonical Event and raise
      // conflict questions, so the event surfaces must refetch too.
      invalidateQueries: () =>
        [
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          queryKeyRegistry.corporate.all,
          queryKeyRegistry.events.all,
          queryKeyRegistry.events.plannerBlueprint(),
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDismissContradiction(planId?: string) {
  return useServiceMutation(
    (
      service,
      contradiction: {
        readonly field1?: string;
        readonly value1?: unknown;
        readonly field2?: string;
        readonly value2?: unknown;
        readonly resolution?: string;
      },
    ) => service.dismissContradiction(planId!, contradiction),
    {
      invalidateQueries: () =>
        [
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useAcknowledgeAssumption(planId?: string) {
  return useServiceMutation(
    (
      service,
      assumption: { readonly assumption: string; readonly basis: string | null },
    ) => service.acknowledgeAssumption(planId!, assumption),
    {
      invalidateQueries: () =>
        [
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useBriefUnderstandingReviewStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId ?? "none"),
    (service) => service.getBriefUnderstandingReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useWorkstreams(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.workstreams(planId ?? "none"),
    (service) => service.getWorkstreams(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function useCorporateServices(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.services(planId ?? "none"),
    (service) => service.getServiceRequirements(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function useCorporateDependencies(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.dependencies(planId ?? "none"),
    (service) => service.getDependencyEdges(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function useApprovePlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.approvePlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          queryKeyRegistry.corporate.detail(planId),
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          queryKeyRegistry.corporate.all,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useRemoveWorkstreamMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (
      service,
      {
        workstreamId,
        moveToWorkstreamId,
      }: { workstreamId: string; moveToWorkstreamId: string | null },
    ) => service.removeWorkstream(planId!, workstreamId, moveToWorkstreamId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.workstreams(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateWorkstreamMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly name: string;
        readonly description?: string | null;
        readonly ownerRole?: string | null;
        readonly priority?: string | null;
        readonly leadTeamMemberId?: string | null;
      },
    ) => service.createWorkstream(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.workstreams(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Creates an internal responsibility and refreshes Master Plan and My Work. */
export function useCreateWorkstreamResponsibilityMutation(
  eventId?: string,
  planId?: string,
  workstreamId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: CreateWorkstreamResponsibilityInput,
    ) =>
      service.createWorkstreamResponsibility(planId!, workstreamId!, input),
    {
      invalidateQueries: () => responsibilityInvalidationKeys(eventId, planId),
    },
  );
}

/** Updates assignment or responsibility content from Master Plan. */
export function useUpdateWorkstreamResponsibilityMutation(
  eventId?: string,
  planId?: string,
  workstreamId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly responsibilityId: string;
        readonly fields: UpdateWorkstreamResponsibilityInput;
      },
    ) =>
      service.updateWorkstreamResponsibility(
        planId!,
        workstreamId!,
        input.responsibilityId,
        input.fields,
      ),
    {
      invalidateQueries: () => responsibilityInvalidationKeys(eventId, planId),
    },
  );
}

/** Removes an internal responsibility while retaining the workstream lane. */
export function useRemoveWorkstreamResponsibilityMutation(
  eventId?: string,
  planId?: string,
  workstreamId?: string,
) {
  return useServiceMutation(
    (service, responsibilityId: string) =>
      service.removeWorkstreamResponsibility(
        planId!,
        workstreamId!,
        responsibilityId,
      ),
    {
      invalidateQueries: () => responsibilityInvalidationKeys(eventId, planId),
    },
  );
}

/** Lists every projection affected by a responsibility command. */
function responsibilityInvalidationKeys(eventId?: string, planId?: string) {
  return [
    eventId
      ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
      : null,
    planId
      ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
      : null,
    eventId ? queryKeyRegistry.collaboration.myWork(eventId) : null,
    eventId ? queryKeyRegistry.collaboration.activity(eventId) : null,
    eventId ? queryKeyRegistry.collaboration.notifications(eventId) : null,
  ].filter((key): key is NonNullable<typeof key> => key !== null);
}

export function useUpdateWorkstreamMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly workstreamId: string;
        readonly fields: {
          name?: string;
          description?: string | null;
          ownerRole?: string | null;
          leadTeamMemberId?: string | null;
        };
      },
    ) => service.updateWorkstream(planId!, input.workstreamId, input.fields),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.workstreams(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDeleteServiceMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (service, serviceId: string) => service.deleteService(planId!, serviceId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDuplicateServiceMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (service, serviceId: string) =>
      service.duplicateService(planId!, serviceId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useUpdateServiceTimingMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly serviceRequirementId: string;
        readonly timing: ServiceTiming;
      },
    ) =>
      service.updateServiceRequirementTiming(
        input.serviceRequirementId,
        input.timing,
      ),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useUpdateServiceRequirementMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly serviceRequirementId: string;
        readonly fields: Record<string, unknown>;
      },
    ) =>
      service.updateServiceRequirement(
        input.serviceRequirementId,
        input.fields,
      ),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateServiceRequirementMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, input: Parameters<typeof service.createServiceRequirement>[1]) =>
      service.createServiceRequirement(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useConvertOpenItemToServiceMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, input: Parameters<typeof service.convertOpenItemToService>[1]) =>
      service.convertOpenItemToService(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
          planId ? queryKeyRegistry.corporate.readiness(planId) : null,
          planId
            ? queryKeyRegistry.corporate.openItemServiceConversions(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useConvertOpenItemToConstraintMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: Parameters<typeof service.convertOpenItemToConstraint>[1],
    ) => service.convertOpenItemToConstraint(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
          planId ? queryKeyRegistry.corporate.readiness(planId) : null,
          planId
            ? queryKeyRegistry.corporate.openItemServiceConversions(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useConvertOpenItemToRiskMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, input: Parameters<typeof service.convertOpenItemToRisk>[1]) =>
      service.convertOpenItemToRisk(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
          planId ? queryKeyRegistry.corporate.readiness(planId) : null,
          planId
            ? queryKeyRegistry.corporate.openItemServiceConversions(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useOpenItemServiceConversions(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.openItemServiceConversions(planId ?? "none"),
    (service) => service.getOpenItemServiceConversions(planId!),
    { staleTime: 30_000, enabled: !!planId },
  );
}

export function useAddPlanningDependencyMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly eventId: string;
        readonly data: {
          readonly upstreamServiceId: string;
          readonly downstreamServiceId: string;
          readonly dependencyType: "FS" | "SS" | "FF" | "SF";
          readonly isBlocking: boolean;
          readonly lagDays: number;
          readonly critical: boolean;
          readonly reason: string;
        };
      },
    ) => service.addPlanningDependency(input),
    {
      invalidateQueries: (_, input) =>
        [
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(input.eventId),
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.dependencies(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useRemovePlanningDependencyMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: { readonly eventId: string; readonly dependencyId: string },
    ) => service.removePlanningDependency(input),
    {
      invalidateQueries: (_, input) =>
        [
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(input.eventId),
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.dependencies(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCorporateRisks(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.risks(planId ?? "none"),
    (service) => service.getRiskItems(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function usePlanningIssues(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.planningIssues(eventId ?? "none"),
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
      },
    ) =>
      service.resolvePlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
        answer: input.answer,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          eventId ? queryKeyRegistry.events.detail(eventId) : null,
          eventId ? queryKeyRegistry.events.plannerBlueprint(eventId) : null,
          queryKeyRegistry.events.all,
          eventId ? queryKeyRegistry.collaboration.myWork(eventId) : null,
          eventId ? queryKeyRegistry.collaboration.activity(eventId) : null,
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
      onSuccess: async (result) => {
        if (eventId) {
          queryClient.setQueryData(
            queryKeyRegistry.corporate.planningIssues(eventId),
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
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(
                eventId ?? "",
              ),
            ) as { overview?: { planId?: string } } | undefined
          )?.overview?.planId;
        await Promise.all(
          [
            eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
            eventId
              ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
              : null,
            eventId ? queryKeyRegistry.events.detail(eventId) : null,
            eventId ? queryKeyRegistry.events.plannerBlueprint(eventId) : null,
            effectivePlanId
              ? queryKeyRegistry.corporate.briefUnderstanding(effectivePlanId)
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
              queryKeyRegistry.corporate.briefUnderstandingReviewStatus(
                effectivePlanId,
              ),
          });
        }
      },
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
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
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
              queryKeyRegistry.corporate.planningIssues(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.activity(eventId),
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
              queryKeyRegistry.corporate.planningIssues(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useBigIdea(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.bigIdea(planId ?? "none"),
    (service) => service.getBigIdea(planId!),
    { staleTime: Infinity, enabled: !!planId },
  );
}

export function useGenerateBigIdeaMutation(planId?: string) {
  return useServiceMutation((service) => service.generateBigIdea(planId!), {
    invalidateQueries: () =>
      planId ? [queryKeyRegistry.corporate.bigIdea(planId)] : [],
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
            queryKeyRegistry.corporate.bigIdea(planId),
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
            queryKeyRegistry.corporate.bigIdea(planId),
            updatedBigIdea,
          );
        }
      },
    },
  );
}

export function useWorkstreamCatalog(planId?: string, workstreamSlug?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.workstreamCatalog(
      planId ?? "none",
      workstreamSlug ?? "none",
    ),
    (service) => service.getWorkstreamCatalog(planId!, workstreamSlug!),
    { staleTime: 60_000, enabled: !!planId && !!workstreamSlug },
  );
}

export function useWorkstreamCatalogList(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.workstreamCatalogList(planId ?? "none"),
    (service) => service.getWorkstreamCatalogList(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function useAddCatalogWorkstreamMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (service, workstreamSlug: string) =>
      service.addCatalogWorkstream(planId!, workstreamSlug),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.workstreams(planId) : null,
          planId
            ? queryKeyRegistry.corporate.workstreamCatalogList(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useAddCatalogServiceMutation(
  planId?: string,
  workstreamSlug?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, serviceSlug: string) =>
      service.addCatalogService(planId!, workstreamSlug!, serviceSlug),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && workstreamSlug
            ? queryKeyRegistry.corporate.workstreamCatalog(
                planId,
                workstreamSlug,
              )
            : null,
          planId
            ? queryKeyRegistry.corporate.workstreamCatalogList(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useRemoveCatalogServiceMutation(
  planId?: string,
  workstreamSlug?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, serviceSlug: string) =>
      service.removeCatalogService(planId!, workstreamSlug!, serviceSlug),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && workstreamSlug
            ? queryKeyRegistry.corporate.workstreamCatalog(
                planId,
                workstreamSlug,
              )
            : null,
          planId
            ? queryKeyRegistry.corporate.workstreamCatalogList(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useApproveBigIdeaMutation(planId?: string, eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation((service) => service.approveBigIdea(planId!), {
    onSuccess: (approved) => {
      if (planId && approved) {
        queryClient.setQueryData(
          queryKeyRegistry.corporate.bigIdea(planId),
          approved,
        );
      }
      if (eventId) {
        void queryClient.invalidateQueries({
          queryKey:
            queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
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
            queryKey: queryKeyRegistry.corporate.bigIdeaReviewStatus(planId),
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.bigIdea(planId),
          });
        }
      },
    },
  );
}

export function useBigIdeaReviewStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.bigIdeaReviewStatus(planId ?? "none"),
    (service) => service.getBigIdeaReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useAudience(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.audience(`${planId ?? "none"}`),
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
          queryKeyRegistry.corporate.audience(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectives(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.detail(`${planId ?? "none"}-objectives`),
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
          queryKeyRegistry.corporate.detail(`${planId}-objectives`),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectivesDraft(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.detail(`${planId ?? "none"}-objectives-draft`),
    (service) => service.getObjectivesDraft(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useApplyObjectivesDraftMutation(planId: string, eventId?: string) {
  return useServiceMutation((service) => service.applyObjectivesDraft(planId), {
    invalidateQueries: () =>
      [
        queryKeyRegistry.corporate.detail(`${planId}-objectives`),
        queryKeyRegistry.corporate.detail(`${planId}-objectives-draft`),
        eventId
          ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
          : null,
        queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
      ].filter((q) => q != null),
  });
}

export function useDismissObjectivesDraftMutation(planId: string) {
  return useServiceMutation((service) => service.dismissObjectivesDraft(planId), {
    invalidateQueries: () => [
      queryKeyRegistry.corporate.detail(`${planId}-objectives-draft`),
    ],
  });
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
          queryKey: queryKeyRegistry.corporate.issueEscalation(vars.issueId),
        });
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useIssueEscalationStatus(eventId?: string, issueId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.issueEscalation(issueId ?? "none"),
    (service) => service.getIssueEscalationStatus(eventId!, issueId!),
    { enabled: !!eventId && !!issueId, staleTime: 30_000 },
  );
}

export function usePreviewEventImpactMutation(eventId?: string) {
  return useServiceMutation(
    (service, vars: { changedFields: Record<string, unknown> }) =>
      service.previewEventImpact(eventId!, vars.changedFields),
  );
}

export function useApplyEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      vars: { changedFields: Record<string, unknown>; previewId?: string },
    ) =>
      service.applyEventChanges(eventId!, vars.changedFields, vars.previewId),
    {
      onSuccess: () => {
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useRevertEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, vars: { batchId: string }) =>
      service.revertEventChanges(eventId!, vars.batchId),
    {
      onSuccess: () => {
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
          });
        }
      },
    },
  );
}

export function useIssueBlastRadius(eventId?: string, issueId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.issueBlastRadius(eventId ?? "", issueId ?? ""),
    (service) => service.getIssueBlastRadius(eventId!, issueId!),
    { staleTime: 0, enabled: !!eventId && !!issueId },
  );
}
