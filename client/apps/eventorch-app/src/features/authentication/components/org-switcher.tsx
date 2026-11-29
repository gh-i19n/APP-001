"use client";

import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { useSession } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface OrgSwitcherProps {
  /**
   * Rendering surface. "bar" (default) is the top-bar organization identity; "sidebar"
   * is the full-width dark-panel trigger used in the event sidebar rail.
   */
  readonly variant?: "bar" | "sidebar";
}

function OrganizationIdentity({ name }: { readonly name: string }) {
  return (
    <>
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted">
        <Icon name="Building2" size={15} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
        {name}
      </span>
    </>
  );
}

/**
 * Shows the active organization and allows switching when multiple memberships
 * exist. On switch, the backend re-mints an org-pinned token pair; we
 * refresh the session and clear the react-query cache (queries are keyed on the
 * active org) before returning to the events list.
 */
export function OrgSwitcher({ variant = "bar" }: OrgSwitcherProps = {}) {
  const { data, refresh } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [switching, setSwitching] = useState(false);
  const isSidebar = variant === "sidebar";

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

  const orgInitials = activeName
    .split(" ")
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // A single org still shows its name (context), but isn't a switch target.
  if (memberships.length <= 1) {
    if (isSidebar) {
      return (
        <div
          aria-label={activeName}
          className="flex h-8 w-full items-center gap-2.5 px-2 text-left group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-1"
        >
          <span className="grid size-5 shrink-0 place-items-center rounded-sm bg-sidebar-foreground/10 font-mono text-xs font-bold text-sidebar-foreground">
            {orgInitials}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            {activeName}
          </span>
        </div>
      );
    }
    return (
      <div
        role="group"
        aria-label={`Active organization: ${activeName}`}
        title={`Active organization: ${activeName}`}
        className="flex h-10 max-w-56 min-w-0 items-center gap-2 rounded-md border border-border bg-surface px-2.5"
      >
        <OrganizationIdentity name={activeName} />
      </div>
    );
  }

  /** Changes tenant context, then clears data cached for the previous tenant. */
  async function switchTo(organizationId: string) {
    if (organizationId === activeOrgId || switching) return;
    setSwitching(true);
    try {
      await bffClient.post("auth/switch-org", { organizationId });
      tokenManager.invalidate();
      await refresh();
      queryClient.clear();
      router.push("/events");
    } catch {
      toast.error(
        "Could not switch organization. Check your connection and try again.",
      );
    } finally {
      setSwitching(false);
    }
  }

  return (
    <ActionMenuRoot>
      <ActionMenuTrigger asChild>
        {isSidebar ? (
          <ActionButton
            type="button"
            ariaLabel={`Active organization: ${activeName}. Switch organization`}
            isDisabled={switching}
            className="h-8 w-full justify-start gap-2.5 px-2 text-left text-sidebar-foreground shadow-none hover:bg-sidebar-accent/60 hover:text-sidebar-foreground group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-1"
            size="sm"
            variant="ghost"
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-sm bg-sidebar-foreground/10 font-mono text-xs font-bold text-sidebar-foreground">
              {orgInitials}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden">
              {activeName}
            </span>
            <Icon
              name={switching ? "Loader2" : "ChevronsUpDown"}
              size={12}
              className={cn(
                "shrink-0 text-sidebar-foreground/45 group-data-[collapsible=icon]:hidden",
                switching && "animate-spin",
              )}
            />
          </ActionButton>
        ) : (
          <ActionButton
            type="button"
            ariaLabel={`Active organization: ${activeName}. Switch organization`}
            isDisabled={switching}
            className="h-10 max-w-56 min-w-0 justify-start gap-2 border-border bg-surface px-2.5 text-left text-foreground shadow-none hover:bg-surface-hover"
            size="sm"
            variant="outline"
          >
            <OrganizationIdentity name={activeName} />
            <Icon
              name={switching ? "Loader2" : "ChevronsUpDown"}
              size={14}
              className={cn(
                "shrink-0 text-foreground-muted",
                switching && "animate-spin",
              )}
            />
          </ActionButton>
        )}
      </ActionMenuTrigger>
      <ActionMenuContent
        align="start"
        className={cn(
          "min-w-52",
          isSidebar && "w-(--radix-dropdown-menu-trigger-width)",
        )}
      >
        {memberships.map((membership) => (
          <ActionMenuItem
            key={membership.organizationId}
            disabled={switching}
            onClick={() => switchTo(membership.organizationId)}
          >
            <span className="flex-1 truncate">
              {membership.name ?? membership.organizationId}
            </span>
            {membership.organizationId === activeOrgId ? (
              <Icon name="Check" size={14} className="text-primary" />
            ) : null}
          </ActionMenuItem>
        ))}
      </ActionMenuContent>
    </ActionMenuRoot>
  );
}
