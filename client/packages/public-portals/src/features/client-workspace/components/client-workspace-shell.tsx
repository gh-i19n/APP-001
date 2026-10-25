"use client";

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
  const { isMobile, setOpenMobile } = useSidebar();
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
    <Sidebar collapsible="icon" variant="inset">
      <SidebarContent className="gap-1 bg-sidebar p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <div className="flex h-10 items-center px-1 group-data-[collapsible=icon]:justify-center">
          <Link
            aria-label="Eventorch client portal"
            className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5 text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            href={home}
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

        <div className="flex min-w-0 items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Avatar className="size-7 rounded-md border border-sidebar-border">
            <AvatarFallback className="rounded-md bg-sidebar-accent text-xs font-medium text-sidebar-foreground">
              {formatInitials(stakeholderName)}
            </AvatarFallback>
          </Avatar>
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

        <SidebarGroup className="mt-3 p-0 group-data-[collapsible=icon]:mt-2">
          <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
            <span className="group-data-[collapsible=icon]:hidden">
              Workspace
            </span>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="group-data-[collapsible=icon]:items-center">
              {navigation.map((item) => (
                <SidebarMenuItem key={item.section}>
                  <SidebarMenuButton
                    asChild
                    isActive={activeSection === item.section}
                    tooltip={item.label}
                    className="text-sm group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2!"
                  >
                    <Link
                      aria-current={
                        activeSection === item.section ? "location" : undefined
                      }
                      href={item.href}
                      onClick={() => {
                        if (isMobile) setOpenMobile(false);
                      }}
                    >
                      <Icon name={item.icon} size={15} />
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
    <SidebarProvider className="h-svh overflow-hidden bg-background text-foreground">
      <Button
        asChild
        className="sr-only fixed left-4 top-4 z-60 focus:not-sr-only"
      >
        <Link href="#client-workspace-content">Skip to client workspace</Link>
      </Button>
      <ClientSidebar
        eventName={eventName}
        stakeholderName={stakeholderName}
        token={token}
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label={`Client details for ${stakeholderName}`}
                  className="size-8 shrink-0 rounded-full p-0"
                  size="icon"
                  title={stakeholderName}
                  type="button"
                  variant="ghost"
                >
                  <Avatar className="size-8 border border-border">
                    <AvatarFallback className="bg-surface-subtle text-xs font-semibold text-foreground">
                      {formatInitials(stakeholderName)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="min-w-0">
                  <span className="block truncate">{stakeholderName}</span>
                  <span className="block text-xs font-normal text-foreground-muted">
                    Client stakeholder
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link href={home}>
                    <Icon name="Home" size={16} />
                    View this event
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div
          className="flex min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
          id="client-workspace-content"
          tabIndex={-1}
        >
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
