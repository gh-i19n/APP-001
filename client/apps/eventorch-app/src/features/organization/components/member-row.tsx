"use client";

import {
  useRemoveOrgMemberMutation,
  useUpdateOrgMemberMutation,
} from "@/features/event-workspace/hooks/use-planner-event";
import { useCan } from "@/infrastructure/session/index";
import type { OrganizationMember } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { cn, formatInitials } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/primitives/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";

const ORG_ROLE_LABELS: Record<string, string> = {
  ORG_ADMIN: "Admin",
  ORG_MEMBER: "Member",
};

const ORG_ROLE_BADGE_CLASS: Record<string, string> = {
  ORG_ADMIN: "bg-primary-subtle border border-transparent text-primary",
  ORG_MEMBER: "bg-surface-subtle border border-border text-foreground-muted",
};

export function MemberRow({
  member,
  currentUserId,
}: {
  readonly member: OrganizationMember;
  readonly currentUserId: string | undefined;
}) {
  const update = useUpdateOrgMemberMutation();
  const remove = useRemoveOrgMemberMutation();
  const { can } = useCan();

  const isAdmin = member.role === "ORG_ADMIN";
  const isSelf = member.id === currentUserId;
  const canManage = can("org.members.manage");

  const initials = formatInitials(`${member.firstName} ${member.lastName}`);

  return (
    <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-surface sm:flex-nowrap sm:px-4">
      <span className="grid place-items-center w-9 h-9 rounded-full bg-primary-subtle border border-border text-primary text-sm font-semibold shrink-0">
        {initials}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate">
          {member.firstName} {member.lastName}
        </div>
        <div className="text-xs text-foreground-muted truncate">
          {member.email}
        </div>
      </div>
      <span
        className={cn(
          "inline-flex items-center h-5 px-2 rounded-full text-xs font-light shrink-0",
          ORG_ROLE_BADGE_CLASS[member.role] ??
            "bg-surface-subtle border border-border text-foreground-muted",
        )}
      >
        {ORG_ROLE_LABELS[member.role] ?? member.role}
      </span>
      {member.membershipStatus === "SUSPENDED" ? (
        <Badge variant="warning">Suspended</Badge>
      ) : null}
      {!isSelf && canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Member actions"
              className="grid h-9 w-9 place-items-center rounded text-foreground-muted transition-colors hover:bg-surface hover:text-foreground sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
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
              className="text-danger focus:text-danger"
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
