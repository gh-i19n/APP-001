"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import {
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuLabel,
  ActionMenuRoot,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import {
  WorkspaceSidebar,
  WorkspaceSidebarLayout,
  WorkspaceSidebarToggle,
} from "@eventorch/ui/components/workspace-sidebar";
import { cn, formatInitials } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useClientPortal } from "../hooks/use-client-portal";

type ClientSection = "overview" | "reviews" | "approvals";

function ClientSidebar({
  token,
  eventName,
  stakeholderName,
}: {
  readonly token: string;
  readonly eventName: string | null;
  readonly stakeholderName: string;
}) {
  const pathname = usePathname();
  const home = `/client/${token}`;
  const activeSection: ClientSection = pathname.includes("/reviews")
    ? "reviews"
    : pathname.includes("/approvals")
      ? "approvals"
      : "overview";

  const navigation = [
    { label: "Overview", href: home, icon: "Home", section: "overview" },
    {
      label: "Reviews",
      href: `${home}/reviews`,
      icon: "DocumentText",
      section: "reviews",
    },
    {
      label: "Approvals",
      href: `${home}/approvals`,
      icon: "ClipboardText",
      section: "approvals",
    },
  ] as const;

  return (
    <WorkspaceSidebar
      brand={
        <Link
          aria-label="Eventorch client portal"
          className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5 text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          href={home}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
            e
          </span>
          <span className="truncate text-sm font-medium tracking-tight group-data-[collapsible=icon]:hidden">
            Event
            <span className="font-normal text-sidebar-foreground/60">orch</span>
          </span>
        </Link>
      }
      contextSwitcher={
        <div className="w-full space-y-1">
          <div className="flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <MemberAvatar
              name={stakeholderName}
              initials={formatInitials(stakeholderName)}
              size="sm"
              className="rounded-md border border-sidebar-border"
              fallbackClassName="rounded-md bg-sidebar-accent text-sidebar-foreground"
            />
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="m-0 truncate text-sm font-medium text-sidebar-foreground">
                {stakeholderName}
              </p>
              <p className="m-0 text-xs text-sidebar-foreground/60">
                Client stakeholder
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-foreground">
              <Icon name="Calendar" size={15} />
            </span>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="m-0 text-xs font-medium text-sidebar-foreground">
                Corporate event
              </p>
              <p className="m-0 truncate text-xs text-sidebar-foreground/60">
                {eventName || "Event workspace"}
              </p>
            </div>
          </div>
        </div>
      }
      groups={[
        {
          id: "client-workspace",
          heading: "Workspace",
          items: navigation.map((item) => ({
            id: item.section,
            href: item.href,
            icon: item.icon,
            label: item.label,
            isActive: activeSection === item.section,
          })),
        },
      ]}
    />
  );
}

export function ClientWorkspaceShell({
  token,
  children,
}: {
  readonly token: string;
  readonly children: ReactNode;
}) {
  const { data: portal } = useClientPortal(token);
  const pathname = usePathname();
  const home = `/client/${token}`;
  const eventName = portal?.eventName ?? null;
  const stakeholderName =
    portal?.stakeholderName?.trim() || "Client stakeholder";
  const detailPage = /\/(reviews|approvals)\/.+/.test(pathname);
  const sectionLabel = pathname.includes("/reviews")
    ? "Reviews"
    : pathname.includes("/approvals")
      ? "Approvals"
      : eventName || "Event workspace";

  return (
    <WorkspaceSidebarLayout
      className="h-svh overflow-hidden bg-background text-foreground"
      contentClassName="flex min-h-0 min-w-0 flex-col overflow-hidden bg-background"
      sidebar={
        <ClientSidebar
          eventName={eventName}
          stakeholderName={stakeholderName}
          token={token}
        />
      }
    >
      <Button
        asChild
        className="sr-only fixed left-4 top-4 z-60 focus:not-sr-only"
      >
        <Link href="#client-workspace-content">Skip to client workspace</Link>
      </Button>
      <header className="sticky top-0 z-50 shrink-0 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
          <WorkspaceSidebarToggle className="shrink-0 text-foreground-muted hover:bg-surface-subtle hover:text-foreground" />
          <div className="min-w-0 flex-1 overflow-hidden">
            <BreadcrumbTrail
              ariaLabel="Client workspace"
              className={cn(
                "min-w-0 overflow-hidden",
                "[&_[data-slot=breadcrumb-item]:not(:last-child)]:hidden",
                "**:data-[slot=breadcrumb-separator]:hidden",
                "sm:[&_[data-slot=breadcrumb-item]:not(:last-child)]:inline-flex",
                "sm:**:data-[slot=breadcrumb-separator]:flex",
              )}
              items={[
                { label: "Client portal", href: home },
                {
                  label: sectionLabel,
                  href: detailPage
                    ? pathname.includes("/reviews")
                      ? `${home}/reviews`
                      : `${home}/approvals`
                    : undefined,
                },
                ...(detailPage
                  ? [
                      {
                        label: pathname.includes("/reviews")
                          ? "Review"
                          : "Decision",
                      },
                    ]
                  : []),
              ]}
            />
          </div>
          <ThemeSwitcher className="size-8 shrink-0" />
          <ActionMenuRoot>
            <ActionMenuTrigger asChild>
              <Button
                aria-label={`Client details for ${stakeholderName}`}
                className="size-8 shrink-0 rounded-full p-0"
                size="icon"
                title={stakeholderName}
                type="button"
                variant="ghost"
              >
                <MemberAvatar
                  name={stakeholderName}
                  initials={formatInitials(stakeholderName)}
                  className="border border-border"
                  fallbackClassName="bg-surface-subtle text-foreground"
                />
              </Button>
            </ActionMenuTrigger>
            <ActionMenuContent className="w-64">
              <ActionMenuLabel className="min-w-0">
                <span className="block truncate">{stakeholderName}</span>
                <span className="block text-xs font-normal text-foreground-muted">
                  Client stakeholder
                </span>
              </ActionMenuLabel>
              <ActionMenuItem asChild>
                <Link href={home}>
                  <Icon name="Home" size={16} />
                  View this event
                </Link>
              </ActionMenuItem>
            </ActionMenuContent>
          </ActionMenuRoot>
        </div>
      </header>
      <div
        className="flex min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
        id="client-workspace-content"
        tabIndex={-1}
      >
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </WorkspaceSidebarLayout>
  );
}
