"use client";

import { useSession } from "@/lib/session";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { MemberRow } from "./member-row";

export function CollaboratorsView() {
  const { data: session } = useSession();
  const { data: members = [], isLoading } = useOrganizationMembers();
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 border-b border-border pb-6">
        <div className="mb-2 text-xs font-medium text-foreground-muted">Organization workspace</div>
        <h1 className="m-0 mb-1 font-serif text-3xl font-normal tracking-tight text-foreground">
        Collaborators
        </h1>
        <p className="m-0 max-w-2xl text-sm text-foreground-muted">
          Manage organization members and their organization-level access. Event roles are managed from each event&rsquo;s People page.
        </p>
      </div>

      <div className="bg-surface border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="py-10 text-center text-foreground-muted text-sm">
            Loading members…
          </div>
        ) : members.length === 0 ? (
          <div className="py-10 text-center">
            <div className="text-foreground-muted text-sm">No members found.</div>
          </div>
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
      </div>
    </div>
  );
}
