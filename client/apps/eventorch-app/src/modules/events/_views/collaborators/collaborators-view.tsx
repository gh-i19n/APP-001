"use client";

import { useSession } from "@/lib/session";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { MemberRow } from "./member-row";

export function CollaboratorsView() {
  const { data: session } = useSession();
  const { data: members = [], isLoading } = useOrganizationMembers();
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <div className="p-6 sm:p-8">
      <h1 className="mb-1 font-serif text-2xl font-medium text-ink">
        Collaborators
      </h1>
      <p className="mb-8 max-w-lg text-sm text-ink-4">
        Manage workspace members and their access level.
      </p>

      <div className="bg-eo-card border border-rule rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="py-10 text-center text-ink-4 text-sm">
            Loading members…
          </div>
        ) : members.length === 0 ? (
          <div className="py-10 text-center">
            <div className="text-ink-4 text-sm">No members found.</div>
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
