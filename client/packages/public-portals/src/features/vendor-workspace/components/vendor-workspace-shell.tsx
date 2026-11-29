"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import {
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuLabel,
  ActionMenuRoot,
  ActionMenuSeparator,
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
import { useEffect, useState, type ReactNode } from "react";

export interface VendorNavigationItem {
  readonly label: string;
  readonly href: string;
  readonly icon: AnyIconName;
}

interface VendorWorkspaceShellProps {
  readonly title: string;
  readonly eventName?: string | null;
  readonly supplierName?: string | null;
  readonly navigation: readonly VendorNavigationItem[];
  readonly accountWorkspace?: boolean;
  readonly children: ReactNode;
}

function SupplierSidebar({
  eventName,
  supplierName,
  navigation,
  accountWorkspace,
}: Pick<
  VendorWorkspaceShellProps,
  "eventName" | "supplierName" | "navigation" | "accountWorkspace"
>) {
  const pathname = usePathname();
  const [activeHref, setActiveHref] = useState<string>(
    navigation[0]?.href ?? "#overview",
  );
  const displayName = supplierName?.trim() || "Invited supplier";

  useEffect(() => {
    const syncActiveItem = () => {
      const currentHash = navigation.some((item) => item.href === pathname)
        ? pathname
        : window.location.hash;
      setActiveHref(
        navigation.some((item) => item.href === currentHash)
          ? currentHash
          : (navigation[0]?.href ?? "#overview"),
      );
    };

    syncActiveItem();
    window.addEventListener("hashchange", syncActiveItem);
    return () => window.removeEventListener("hashchange", syncActiveItem);
  }, [navigation, pathname]);

  return (
    <WorkspaceSidebar
      brand={
        <Link
          aria-label="Eventorch supplier portal"
          className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5 text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          href={accountWorkspace ? "/workspace" : "#overview"}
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
          <div className="mt-2 flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <MemberAvatar
              name={displayName}
              initials={formatInitials(displayName)}
              size="sm"
              className="rounded-md border border-sidebar-border"
              fallbackClassName="rounded-md bg-sidebar-accent text-sidebar-foreground"
            />
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="m-0 truncate text-sm font-medium text-sidebar-foreground">
                {displayName}
              </p>
              <p className="m-0 text-xs text-sidebar-foreground/60">Supplier</p>
            </div>
          </div>
          {!accountWorkspace ? (
            <div className="flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-foreground">
                <Icon name="Calendar" size={15} />
              </span>
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="m-0 text-xs font-medium text-sidebar-foreground">
                  Corporate event
                </p>
                <p className="m-0 truncate text-xs text-sidebar-foreground/60">
                  {eventName || "Event invitation"}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      }
      groups={[
        {
          id: "supplier-workspace",
          heading: "Workspace",
          items: navigation.map((item) => ({
            id: item.href,
            href: item.href,
            icon: item.icon,
            label: item.label,
            isActive: activeHref === item.href,
          })),
        },
      ]}
    />
  );
}

/** Uses the original Eventorch sidebar and header grammar for supplier work. */
export function VendorWorkspaceShell({
  title,
  eventName,
  supplierName,
  navigation,
  accountWorkspace,
  children,
}: VendorWorkspaceShellProps) {
  const displayName = supplierName?.trim() || "Invited supplier";

  return (
    <WorkspaceSidebarLayout
      className="h-svh overflow-hidden bg-background text-foreground"
      contentClassName="flex min-h-0 min-w-0 flex-col overflow-hidden bg-background"
      sidebar={
        <SupplierSidebar
          eventName={eventName}
          supplierName={supplierName}
          navigation={navigation}
          accountWorkspace={accountWorkspace}
        />
      }
    >
      <Button
        asChild
        className="sr-only fixed left-4 top-4 z-60 focus:not-sr-only"
      >
        <Link href="#supplier-workspace-content">
          Skip to supplier workspace
        </Link>
      </Button>
      <header className="sticky top-0 z-50 shrink-0 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
          <WorkspaceSidebarToggle className="shrink-0 text-foreground-muted hover:bg-surface-subtle hover:text-foreground" />
          <div className="min-w-0 flex-1 overflow-hidden">
            <BreadcrumbTrail
              ariaLabel="Supplier workspace"
              className={cn(
                "min-w-0 overflow-hidden",
                "[&_[data-slot=breadcrumb-item]:not(:last-child)]:hidden",
                "**:data-[slot=breadcrumb-separator]:hidden",
                "sm:[&_[data-slot=breadcrumb-item]:not(:last-child)]:inline-flex",
                "sm:**:data-[slot=breadcrumb-separator]:flex",
              )}
              items={[
                {
                  label: "Supplier portal",
                  href: accountWorkspace ? "/workspace" : "#overview",
                },
                { label: eventName || title },
              ]}
            />
          </div>
          <ThemeSwitcher className="size-8 shrink-0" />
          <ActionMenuRoot>
            <ActionMenuTrigger asChild>
              <Button
                aria-label={`Supplier details for ${displayName}`}
                className="size-8 shrink-0 rounded-full p-0"
                size="icon"
                title={displayName}
                type="button"
                variant="ghost"
              >
                <MemberAvatar
                  name={displayName}
                  initials={formatInitials(displayName)}
                  className="border border-border"
                  fallbackClassName="bg-surface-subtle text-foreground"
                />
              </Button>
            </ActionMenuTrigger>
            <ActionMenuContent className="w-64">
              <ActionMenuLabel className="min-w-0">
                <span className="block truncate">{displayName}</span>
                <span className="block text-xs font-normal text-foreground-muted">
                  {accountWorkspace
                    ? "Registered supplier"
                    : "Invited supplier"}
                </span>
              </ActionMenuLabel>
              <ActionMenuSeparator />
              <ActionMenuItem asChild>
                <Link href={accountWorkspace ? "/workspace" : "#overview"}>
                  <Icon name="Home" size={16} />
                  {accountWorkspace ? "All requests" : "View this event"}
                </Link>
              </ActionMenuItem>
            </ActionMenuContent>
          </ActionMenuRoot>
        </div>
      </header>
      <div
        className="flex min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
        id="supplier-workspace-content"
      >
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </WorkspaceSidebarLayout>
  );
}
