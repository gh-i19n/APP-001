"use client";

import { useSession } from "@/lib/session";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { MemberRow } from "./member-row";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";

export function CollaboratorsView() {
  const { data: session } = useSession();
  const { data: members = [], isLoading } = useOrganizationMembers();
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <PageContainer className="py-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Organization workspace"
        title="Collaborators"
        description="Manage organization members and their organization-level access. Event roles are managed from each event’s People page."
      />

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
          ) : members.length === 0 ? (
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
    </PageContainer>
  );
}
