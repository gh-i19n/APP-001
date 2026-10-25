"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { cn, formatInitials } from "@eventorch/ui/lib/utils";
import { Avatar, AvatarFallback } from "@eventorch/ui/primitives/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@eventorch/ui/primitives/sidebar";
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
  const { isMobile, setOpenMobile } = useSidebar();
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
    <Sidebar collapsible="icon" variant="inset">
      <SidebarContent className="gap-1 bg-sidebar p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <div className="flex h-10 items-center px-1 group-data-[collapsible=icon]:justify-center">
          <Link
            aria-label="Eventorch supplier portal"
            className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5 text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            href={accountWorkspace ? "/workspace" : "#overview"}
            onClick={() => isMobile && setOpenMobile(false)}
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
              e
            </span>
            <span className="truncate text-sm font-medium tracking-tight group-data-[collapsible=icon]:hidden">
              Event
              <span className="font-normal text-sidebar-foreground/60">
                orch
              </span>
            </span>
          </Link>
        </div>

        <div className="mt-2 flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Avatar className="size-7 rounded-md border border-sidebar-border">
            <AvatarFallback className="rounded-md bg-sidebar-accent text-xs font-medium text-sidebar-foreground">
              {formatInitials(displayName)}
            </AvatarFallback>
          </Avatar>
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

        <SidebarGroup className="mt-3 p-0 group-data-[collapsible=icon]:mt-2">
          <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
            <span className="group-data-[collapsible=icon]:hidden">
              Workspace
            </span>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="group-data-[collapsible=icon]:items-center">
              {navigation.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={activeHref === item.href}
                    tooltip={item.label}
                    className="text-sm group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2!"
                  >
                    <Link
                      aria-current={
                        activeHref === item.href ? "location" : undefined
                      }
                      aria-label={item.label}
                      href={item.href}
                      onClick={() => {
                        setActiveHref(item.href);
                        if (isMobile) setOpenMobile(false);
                      }}
                    >
                      <Icon
                        className={
                          activeHref === item.href
                            ? "text-sidebar-primary"
                            : "text-sidebar-foreground/60"
                        }
                        name={item.icon}
                        size={15}
                      />
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {item.label}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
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
    <SidebarProvider className="h-svh overflow-hidden bg-background text-foreground">
      <Button
        asChild
        className="sr-only fixed left-4 top-4 z-60 focus:not-sr-only"
      >
        <Link href="#supplier-workspace-content">
          Skip to supplier workspace
        </Link>
      </Button>
      <SupplierSidebar
        eventName={eventName}
        supplierName={supplierName}
        navigation={navigation}
        accountWorkspace={accountWorkspace}
      />
      <SidebarInset className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-background">
        <header className="sticky top-0 z-50 shrink-0 border-b border-border bg-surface/95 backdrop-blur-sm">
          <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
            <SidebarTrigger
              aria-label="Toggle navigation"
              className="shrink-0 text-foreground-muted hover:bg-surface-subtle hover:text-foreground"
            />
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label={`Supplier details for ${displayName}`}
                  className="size-8 shrink-0 rounded-full p-0"
                  size="icon"
                  title={displayName}
                  type="button"
                  variant="ghost"
                >
                  <Avatar className="size-8 border border-border">
                    <AvatarFallback className="bg-surface-subtle text-xs font-semibold text-foreground">
                      {formatInitials(displayName)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="min-w-0">
                  <span className="block truncate">{displayName}</span>
                  <span className="block text-xs font-normal text-foreground-muted">
                    {accountWorkspace
                      ? "Registered supplier"
                      : "Invited supplier"}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={accountWorkspace ? "/workspace" : "#overview"}>
                    <Icon name="Home" size={16} />
                    {accountWorkspace ? "All requests" : "View this event"}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div
          className="flex min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
          id="supplier-workspace-content"
        >
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
