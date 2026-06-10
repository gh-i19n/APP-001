"use client";

import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { useSession } from "@/lib/session";
import { useLogout } from "@/modules/auth";
import {
  useOrganizationMembers,
  useUpdateOrgMemberMutation,
  useRemoveOrgMemberMutation,
} from "../../hooks/use-planner-event";
import type { OrganizationMember } from "../../types/orchestration";

const ORG_ROLE_LABELS: Record<string, string> = {
  ORG_ADMIN: "Admin",
  ORG_MEMBER: "Member",
};

const ORG_ROLE_BADGE_CLASS: Record<string, string> = {
  ORG_ADMIN: "bg-accent-tint border border-transparent text-accent-ink",
  ORG_MEMBER: "bg-paper-2 border border-rule text-ink-4",
};

function MemberRow({
  member,
  currentUserId,
}: {
  readonly member: OrganizationMember;
  readonly currentUserId: string | undefined;
}) {
  const update = useUpdateOrgMemberMutation();
  const remove = useRemoveOrgMemberMutation();

  const isAdmin = member.role === "ORG_ADMIN";
  const isSelf = member.id === currentUserId;

  const initials = [member.firstName, member.lastName]
    .filter(Boolean)
    .map((n) => n[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-3 py-3 px-4 hover:bg-paper transition-colors group">
      <span className="grid place-items-center w-9 h-9 rounded-full bg-accent-tint border border-rule text-accent-ink text-sm font-semibold shrink-0">
        {initials}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-ink truncate">
          {member.firstName} {member.lastName}
        </div>
        <div className="text-xs text-ink-4 truncate">{member.email}</div>
      </div>
      <span
        className={`inline-flex items-center h-5 px-2 rounded-full text-xs font-medium shrink-0 ${ORG_ROLE_BADGE_CLASS[member.role] ?? "bg-paper-2 border border-rule text-ink-4"}`}
      >
        {ORG_ROLE_LABELS[member.role] ?? member.role}
      </span>
      {!isSelf && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Member actions"
              className="grid place-items-center w-7 h-7 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors opacity-0 group-hover:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {!isAdmin && (
              <DropdownMenuItem
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ memberId: member.id, role: "ORG_ADMIN" })
                }
              >
                Make admin
              </DropdownMenuItem>
            )}
            {isAdmin && (
              <DropdownMenuItem
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ memberId: member.id, role: "ORG_MEMBER" })
                }
              >
                Change to member
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={remove.isPending || isAdmin}
              onClick={() => {
                if (!isAdmin) remove.mutate(member.id);
              }}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

export function CollaboratorsView() {
  const { data: session } = useSession();
  const logout = useLogout();
  const { data: members = [], isLoading } = useOrganizationMembers();
  const userName = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="sticky top-0 z-50 flex items-center justify-between h-16 px-6 border-b border-rule bg-paper/90 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-4">
          <Link className="inline-flex items-center gap-2.5" href="/events">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-lg italic">
              e
            </span>
            <span className="font-serif text-xl italic font-medium tracking-tight text-ink">
              Event
              <span className="text-accent not-italic font-normal">orch</span>
            </span>
          </Link>
          <span className="text-rule text-lg font-light">/</span>
          <span className="text-sm font-medium text-ink">Collaborators</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium text-ink-4 border border-rule bg-paper hover:text-ink hover:border-ink-4 transition-[color,border-color] duration-150"
          >
            <Icon name="ArrowLeft" size={13} />
            Back to events
          </Link>
          <ThemeSwitcher className="size-8 rounded-md" />
          <UserMenu
            email={userEmail}
            name={userName}
            onLogout={logout}
            links={[
              {
                label: "Settings",
                href: "/settings/notifications",
                icon: "Settings",
              },
              {
                label: "Roles & Permissions",
                href: "/settings/roles",
                icon: "Shield",
              },
            ]}
          />
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-lg font-semibold text-ink">Collaborators</h1>
          <p className="mt-1 text-sm text-ink-4 leading-relaxed">
            Manage workspace members and their access level.
          </p>
        </div>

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
      </main>
    </div>
  );
}
