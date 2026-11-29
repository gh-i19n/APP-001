"use client";

import type {
  ApiResponse,
  AuthenticationResponse,
} from "@/features/authentication/types/index";
import { httpClient } from "@/infrastructure/http/http-adapter";

import type { OrganizationMember } from "@eventorch/api/contracts/orchestration";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type OrganizationRole = "ORG_ADMIN" | "ORG_MEMBER";
export type OrganizationInviteStatus =
  | "PENDING"
  | "EXPIRED"
  | "ACCEPTED"
  | "REVOKED";
export type InvitationDeliveryStatus = "SENT" | "FAILED" | "NOT_CONFIGURED";

export interface OrganizationInvitationDetails {
  readonly id: string;
  readonly organizationId: string;
  readonly organizationName: string;
  readonly invitedByName: string;
  readonly email: string;
  readonly orgRole: OrganizationRole;
  readonly status: OrganizationInviteStatus;
  readonly deliveryStatus: InvitationDeliveryStatus;
  readonly expiresAt: string;
  readonly inviteUrl?: string | null;
}

export interface OrganizationInvitationAction {
  readonly outcome: "DIRECTLY_ADDED" | "INVITE_CREATED";
  readonly member: OrganizationMember | null;
  readonly invitation: OrganizationInvitationDetails | null;
  readonly deliveryStatus: InvitationDeliveryStatus;
  readonly inviteUrl: string | null;
}

export interface AcceptOrganizationInvitationPayload {
  readonly password: string;
  readonly firstName?: string;
  readonly lastName?: string;
}

const organizationInvitationsKey = [
  "organization-invitations",
  "current",
] as const;
const organizationMembersQueryKey =
  organizationQueryKeys.organizations.users("current");

interface OrganizationInvitationActionWire extends Omit<
  OrganizationInvitationAction,
  "member"
> {
  readonly member: {
    readonly userId: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly email: string;
    readonly orgRole: OrganizationRole;
    readonly membershipStatus?: "ACTIVE" | "SUSPENDED";
  } | null;
}

async function unwrap<T>(
  promise: Promise<{ data?: ApiResponse<T> } | undefined>,
  fallback: string,
): Promise<T> {
  const response = await promise;
  if (response?.data?.status !== "success" || response.data.data == null) {
    throw new Error(response?.data?.message ?? fallback);
  }
  return response.data.data;
}

export async function fetchOrganizationInvitation(
  token: string,
): Promise<OrganizationInvitationDetails> {
  return unwrap(
    httpClient.get<ApiResponse<OrganizationInvitationDetails>>(
      `/api/v1/organization-invitations/${token}`,
    ),
    "This organization invitation is unavailable or has expired.",
  );
}

export function useOrganizationInvitation(token: string) {
  return useQuery({
    queryKey: ["organization-invitation", token],
    queryFn: () => fetchOrganizationInvitation(token),
    retry: false,
    staleTime: Infinity,
  });
}

export function useAcceptOrganizationInvitation(token: string) {
  return useMutation({
    mutationFn: (payload: AcceptOrganizationInvitationPayload) =>
      acceptOrganizationInvitation(token, payload),
  });
}

async function sendOrganizationInvitation(payload: {
  email: string;
  orgRole: OrganizationRole;
}): Promise<OrganizationInvitationAction> {
  const response = await unwrap(
    httpClient.post<ApiResponse<OrganizationInvitationActionWire>>(
      "/api/v1/organization/invitations",
      payload,
    ),
    "Unable to add or invite this person.",
  );
  return {
    ...response,
    member: response.member
      ? {
          id: response.member.userId,
          firstName: response.member.firstName,
          lastName: response.member.lastName,
          email: response.member.email,
          role: response.member.orgRole,
        }
      : null,
  };
}

async function fetchOrganizationInvitations(): Promise<
  OrganizationInvitationDetails[]
> {
  return unwrap(
    httpClient.get<ApiResponse<OrganizationInvitationDetails[]>>(
      "/api/v1/organization/invitations",
    ),
    "Unable to load organization invitations.",
  );
}

export function useOrganizationInvitations(enabled = true) {
  return useQuery({
    queryKey: organizationInvitationsKey,
    queryFn: fetchOrganizationInvitations,
    enabled,
    staleTime: 30_000,
  });
}

export function useSendOrganizationInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendOrganizationInvitation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: organizationMembersQueryKey,
        }),
        queryClient.invalidateQueries({ queryKey: organizationInvitationsKey }),
      ]);
    },
  });
}

export function useResendOrganizationInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (invitationId: string) =>
      unwrap(
        httpClient.post<ApiResponse<OrganizationInvitationAction>>(
          `/api/v1/organization/invitations/${invitationId}/resend`,
          {},
        ),
        "Unable to resend this invitation.",
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: organizationInvitationsKey,
      });
    },
  });
}

export function useRevokeOrganizationInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      await httpClient.delete(
        `/api/v1/organization/invitations/${invitationId}`,
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: organizationInvitationsKey,
      });
    },
  });
}

export async function acceptOrganizationInvitation(
  token: string,
  payload: AcceptOrganizationInvitationPayload,
): Promise<AuthenticationResponse> {
  return unwrap(
    httpClient.post<ApiResponse<AuthenticationResponse>>(
      `/api/v1/organization-invitations/${token}/accept`,
      payload,
    ),
    "Unable to accept this organization invitation.",
  );
}

import { organizationQueryKeys } from "@/features/organization/services/query-keys";
