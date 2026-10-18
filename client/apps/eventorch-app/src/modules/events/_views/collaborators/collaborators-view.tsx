"use client";

import { useSession } from "@/lib/session";
import { useCan } from "@/lib/session";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { MemberRow } from "./member-row";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Badge } from "@eventorch/ui/components/badge";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button";
import { AddOrganizationMemberDialog } from "./add-organization-member-dialog";
import {
  useOrganizationInvitations,
  useResendOrganizationInvitation,
  useRevokeOrganizationInvitation,
} from "@/modules/invitations/services/organization-invitation.service";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";

export function CollaboratorsView() {
  const viewerTime = useViewerDateTimeContext();
  const { data: session } = useSession();
  const membersQuery = useOrganizationMembers();
  const { data: members = [], isLoading } = membersQuery;
  const { can } = useCan();
  const canManage = can("org.members.manage");
  const invitationsQuery = useOrganizationInvitations(canManage);
  const resend = useResendOrganizationInvitation();
  const revoke = useRevokeOrganizationInvitation();
  const [addOpen, setAddOpen] = useState(false);
  const searchParams = useSearchParams();
  const returnToCandidate = searchParams.get("returnTo");
  const returnTo = returnToCandidate?.startsWith("/events/")
    ? returnToCandidate
    : undefined;
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <PageContainer className="py-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Organization workspace"
        title="Collaborators"
        description="Manage organization members and their organization-level access. Event roles are managed from each event’s People page."
        actions={canManage ? (
          <MainButton type="button" onClick={() => setAddOpen(true)}>
            <Icon name="Add" size={14} className="mr-1.5" />
            Add organization member
          </MainButton>
        ) : undefined}
      />

      {membersQuery.isError ? (
        <Alert className="mt-6" variant="destructive">
          <Icon name="AlertCircle" size={16} />
          <AlertTitle>Could not load collaborators</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{membersQuery.error instanceof Error ? membersQuery.error.message : "Try again."}</span>
            <MainButton size="sm" variant="outline" type="button" onClick={() => void membersQuery.refetch()}>
              Try again
            </MainButton>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="mt-8 overflow-hidden p-0">
        <CardContent className="px-0">
          {isLoading ? (
            <div aria-label="Loading collaborators" className="space-y-3 p-5">
              {[0, 1, 2].map((row) => (
                <div className="flex items-center gap-3" key={row}>
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-40" />
                    <Skeleton className="h-3 w-56 max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : members.length === 0 && !membersQuery.isError ? (
            <EmptyState
              className="border-0 bg-surface"
              icon={<Icon name="People" size={20} />}
              title="No collaborators found"
              description="Organization members will appear here once they are added."
            />
          ) : (
            <div className="divide-y divide-rule">
              {members.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {canManage && invitationsQuery.data && invitationsQuery.data.length > 0 ? (
        <Card className="mt-6">
          <CardContent className="space-y-3 p-4">
            <h2 className="text-base font-semibold">Organization invitations</h2>
            {invitationsQuery.data.map((invitation) => (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-subtle p-3" key={invitation.id}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{invitation.email}</p>
                  <p className="text-xs text-foreground-muted">{invitation.orgRole === "ORG_ADMIN" ? "Admin" : "Member"} · {invitation.status === "PENDING" ? `Expires ${formatViewerDate(invitation.expiresAt, { dateStyle: "medium" }, viewerTime) ?? "Date unavailable"}` : invitation.status.toLowerCase()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={invitation.status === "PENDING" || invitation.status === "EXPIRED" ? "warning" : "secondary"}>{invitation.status === "PENDING" ? invitation.deliveryStatus === "SENT" ? "Email sent" : "Needs sharing" : invitation.status}</Badge>
                  {invitation.status === "PENDING" || invitation.status === "EXPIRED" ? <>
                    {invitation.status === "PENDING" && invitation.deliveryStatus !== "SENT" && invitation.inviteUrl ? (
                      <MainButton size="sm" variant="outline" type="button" onClick={() => navigator.clipboard.writeText(invitation.inviteUrl!).then(() => toast.success("Invitation link copied."), () => toast.error("Could not copy the invitation link."))}>
                        <Icon name="Copy" size={14} className="mr-1.5" />Copy link
                      </MainButton>
                    ) : null}
                    <MainButton size="sm" variant="outline" type="button" isDisabled={resend.isPending} onClick={() => resend.mutate(invitation.id, { onError: () => toast.error("Could not resend this invitation.") })}>{invitation.status === "EXPIRED" ? "Resend invitation" : "Resend"}</MainButton>
                    <MainButton size="sm" variant="ghost" type="button" isDisabled={revoke.isPending} onClick={() => revoke.mutate(invitation.id, { onError: () => toast.error("Could not revoke this invitation.") })}>Revoke</MainButton>
                  </> : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
      {canManage && invitationsQuery.isError ? (
        <Alert className="mt-6" variant="destructive">
          <Icon name="AlertCircle" size={16} />
          <AlertTitle>Could not load invitations</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>Collaborators are still available. Try loading invitations again.</span>
            <MainButton size="sm" variant="outline" type="button" onClick={() => void invitationsQuery.refetch()}>Try again</MainButton>
          </AlertDescription>
        </Alert>
      ) : null}
      {canManage ? <AddOrganizationMemberDialog open={addOpen} onOpenChange={setAddOpen} returnTo={returnTo} /> : null}
    </PageContainer>
  );
}
