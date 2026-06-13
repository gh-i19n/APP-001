"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ProposalService } from "../services/proposal.service";
import type {
  CreateProposalPayload,
  ReviewDecisionPayload,
} from "../types/proposal";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ProposalService>(dependencies.PROPOSAL_SERVICE);

function proposalKeys(eventId: string, serviceId: string) {
  return queryKeyRegistry.planning.proposals(eventId, serviceId);
}

export function useProposals(
  eventId: string | undefined,
  serviceId: string | undefined,
) {
  return useServiceQuery(
    proposalKeys(eventId ?? "", serviceId ?? ""),
    (service) => service.list(eventId!, serviceId!),
    { enabled: !!eventId && !!serviceId },
  );
}

export function useCreateProposal(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      {
        serviceId,
        payload,
      }: { serviceId: string; payload: CreateProposalPayload },
    ) => service.create(eventId!, serviceId, payload),
    {
      invalidateQueries: (_, { serviceId }) => [
        proposalKeys(eventId ?? "", serviceId),
      ],
    },
  );
}

export function useSubmitProposal(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      { serviceId, proposalId }: { serviceId: string; proposalId: string },
    ) => service.submit(eventId!, serviceId, proposalId),
    {
      invalidateQueries: (_, { serviceId }) => [
        proposalKeys(eventId ?? "", serviceId),
      ],
    },
  );
}

export function useAcceptProposal(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      {
        serviceId,
        proposalId,
        payload,
      }: {
        serviceId: string;
        proposalId: string;
        payload: ReviewDecisionPayload;
      },
    ) => service.accept(eventId!, serviceId, proposalId, payload),
    {
      invalidateQueries: (_, { serviceId }) => [
        proposalKeys(eventId ?? "", serviceId),
      ],
    },
  );
}

export function useRejectProposal(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      {
        serviceId,
        proposalId,
        payload,
      }: {
        serviceId: string;
        proposalId: string;
        payload: ReviewDecisionPayload;
      },
    ) => service.reject(eventId!, serviceId, proposalId, payload),
    {
      invalidateQueries: (_, { serviceId }) => [
        proposalKeys(eventId ?? "", serviceId),
      ],
    },
  );
}

export function useWithdrawProposal(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      { serviceId, proposalId }: { serviceId: string; proposalId: string },
    ) => service.withdraw(eventId!, serviceId, proposalId),
    {
      invalidateQueries: (_, { serviceId }) => [
        proposalKeys(eventId ?? "", serviceId),
      ],
    },
  );
}
