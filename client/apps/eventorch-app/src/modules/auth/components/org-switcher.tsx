"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { bffClient } from "@/lib/http/bff-client";
import { tokenManager } from "@/lib/http/token-manager";

/**
 * Switches the active organization. Hidden unless the identity belongs to more
 * than one org. On switch, the backend re-mints an org-pinned token pair; we
 * refresh the session and clear the react-query cache (queries are keyed on the
 * active org) before returning to the events list.
 */
export function OrgSwitcher() {
  const { data, refresh } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [switching, setSwitching] = useState(false);

  const memberships = data?.user.memberships ?? [];
  const activeOrgId = data?.user.organizationId ?? null;
  const activeName =
    data?.user.organizationName ??
    memberships.find((m) => m.organizationId === activeOrgId)?.name ??
    "Organization";

  // Nothing to show until the session has resolved an org.
  if (!activeOrgId && memberships.length === 0) {
    return null;
  }

  // A single org still shows its name (context), but isn't a switch target.
  if (memberships.length <= 1) {
    return (
      <span className="inline-flex max-w-40 items-center gap-1.5 rounded-md border border-rule bg-eo-card px-2.5 py-1.5 text-xs font-medium text-ink-4">
        <Icon name="Building2" size={14} className="shrink-0" />
        <span className="truncate">{activeName}</span>
      </span>
    );
  }

  async function switchTo(organizationId: string) {
    if (organizationId === activeOrgId || switching) return;
    setSwitching(true);
    try {
      await bffClient.post("auth/switch-org", { organizationId });
      tokenManager.invalidate();
      await refresh();
      queryClient.clear();
      router.push("/events");
    } finally {
      setSwitching(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={switching}
          className="inline-flex max-w-40 items-center gap-1.5 rounded-md border border-rule bg-eo-card px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper"
        >
          <Icon name="Building2" size={14} className="shrink-0 text-ink-4" />
          <span className="truncate">{activeName}</span>
          <Icon name="ChevronsUpDown" size={14} className="shrink-0 text-ink-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        {memberships.map((membership) => (
          <DropdownMenuItem
            key={membership.organizationId}
            disabled={switching}
            onClick={() => switchTo(membership.organizationId)}
          >
            <span className="flex-1 truncate">
              {membership.name ?? membership.organizationId}
            </span>
            {membership.organizationId === activeOrgId ? (
              <Icon name="Check" size={14} className="text-accent" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
